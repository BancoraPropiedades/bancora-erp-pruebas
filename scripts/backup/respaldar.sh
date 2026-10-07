#!/usr/bin/env bash
# Backup de producción (2026-10-05): base de datos y, opcionalmente, fotos.
#
# Genera en $SALIDA archivos cifrados con GPG (AES-256, frase en
# $BACKUP_PASSPHRASE) más un .sha256 de cada uno. Antes de cifrar, el
# dump se restaura en una base vacía ($VERIFICACION_DATABASE_URL) y se
# cuentan filas: si el backup no se puede restaurar, el script falla.
#
# Lo usa .github/workflows/backup.yml; se puede correr a mano en Linux con
# Docker y aws-cli. Restauración: docs/DEPLOYMENT.md §9.
#
# Variables:
#   ORIGEN_DATABASE_URL        base a respaldar (Supabase: "Session pooler", puerto 5432)
#   VERIFICACION_DATABASE_URL  base vacía y descartable para probar la restauración
#   BACKUP_PASSPHRASE          frase de cifrado
#   SALIDA                     carpeta de salida (se crea)
#   ETIQUETA                   sufijo de los nombres, p. ej. 2026-10-05
#   INCLUIR_FOTOS              "true" para copiar también el bucket
#   S3_ENDPOINT S3_BUCKET S3_REGION AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY  (solo con fotos)
set -euo pipefail

: "${ORIGEN_DATABASE_URL:?falta ORIGEN_DATABASE_URL}"
: "${VERIFICACION_DATABASE_URL:?falta VERIFICACION_DATABASE_URL}"
: "${BACKUP_PASSPHRASE:?falta BACKUP_PASSPHRASE}"
: "${SALIDA:?falta SALIDA}"
: "${ETIQUETA:?falta ETIQUETA}"
INCLUIR_FOTOS="${INCLUIR_FOTOS:-false}"
IMAGEN_PG="${IMAGEN_PG:-postgres:17-alpine}"
# La URL de Render lleva `?connection_limit=5`, que es de Prisma: pg_dump no la acepta.
ORIGEN_DATABASE_URL="${ORIGEN_DATABASE_URL%%\?*}"

mkdir -p "$SALIDA"
SALIDA="$(cd "$SALIDA" && pwd)"
trabajo="$(mktemp -d)"
trap 'rm -rf "$trabajo"' EXIT

# Herramientas de Postgres 17 vía Docker: pg_dump debe ser igual o más nuevo que el servidor.
pg() { docker run --rm --network host -v "$trabajo:/trabajo" "$IMAGEN_PG" "$@"; }

cifrar() {
  local archivo="$1" destino="$2"
  gpg --batch --yes --quiet --pinentry-mode loopback --passphrase-fd 3 \
    --symmetric --cipher-algo AES256 --output "$destino" "$archivo" 3<<<"$BACKUP_PASSPHRASE"
  (cd "$(dirname "$destino")" && sha256sum "$(basename "$destino")" > "$(basename "$destino").sha256")
}

contar() {
  local url="$1" tabla="$2"
  pg psql "$url" -At -v ON_ERROR_STOP=1 -c "SELECT count(*) FROM public.\"$tabla\""
}

echo "== Base de datos"
# Solo el esquema public (donde vive todo lo de Prisma); sin dueños ni permisos,
# que en Supabase son roles propios de la plataforma.
pg pg_dump "$ORIGEN_DATABASE_URL" --schema=public --no-owner --no-privileges \
  --format=custom --compress=9 --file=/trabajo/db.dump
echo "dump: $(du -h "$trabajo/db.dump" | cut -f1)"

echo "== Verificación: restaurar en una base vacía"
# El dump trae su propio CREATE SCHEMA public: la base destino no debe tenerlo.
pg psql "$VERIFICACION_DATABASE_URL" -q -v ON_ERROR_STOP=1 -c 'DROP SCHEMA IF EXISTS public CASCADE'
pg pg_restore --dbname="$VERIFICACION_DATABASE_URL" --no-owner --no-privileges --exit-on-error /trabajo/db.dump

resumen="$SALIDA/resumen-$ETIQUETA.txt"
{
  echo "Backup Bancora $ETIQUETA"
  for tabla in usuarios contactos propiedades propiedad_imagenes ofertas _prisma_migrations; do
    origen="$(contar "$ORIGEN_DATABASE_URL" "$tabla")"
    restaurada="$(contar "$VERIFICACION_DATABASE_URL" "$tabla")"
    echo "$tabla: origen=$origen restaurada=$restaurada"
    if [ "$origen" != "$restaurada" ]; then
      echo "ERROR: $tabla no coincide tras restaurar" >&2
      exit 1
    fi
  done
} | tee "$resumen"

cifrar "$trabajo/db.dump" "$SALIDA/db-$ETIQUETA.dump.gpg"

if [ "$INCLUIR_FOTOS" = "true" ]; then
  : "${S3_ENDPOINT:?falta S3_ENDPOINT}" "${S3_BUCKET:?falta S3_BUCKET}" "${S3_REGION:?falta S3_REGION}"
  echo "== Fotos y archivos (bucket $S3_BUCKET)"
  # Supabase Storage y MinIO: direcciones path-style y sin los checksums nuevos de aws-cli.
  export AWS_CONFIG_FILE="$trabajo/aws-config"
  printf '[default]\ns3 =\n  addressing_style = path\n' > "$AWS_CONFIG_FILE"
  export AWS_DEFAULT_REGION="$S3_REGION"
  export AWS_REQUEST_CHECKSUM_CALCULATION=when_required
  export AWS_RESPONSE_CHECKSUM_VALIDATION=when_required

  mkdir -p "$trabajo/archivos"
  aws s3 sync "s3://$S3_BUCKET" "$trabajo/archivos" --endpoint-url "$S3_ENDPOINT" --only-show-errors
  remotos="$(aws s3 ls "s3://$S3_BUCKET" --recursive --endpoint-url "$S3_ENDPOINT" | wc -l)"
  locales="$(find "$trabajo/archivos" -type f | wc -l)"
  echo "archivos: bucket=$remotos copiados=$locales" | tee -a "$resumen"
  if [ "$remotos" != "$locales" ]; then
    echo "ERROR: no se copiaron todos los archivos" >&2
    exit 1
  fi
  # Las fotos ya están comprimidas (WebP/JPEG): tar sin comprimir.
  tar -cf "$trabajo/archivos.tar" -C "$trabajo/archivos" .
  cifrar "$trabajo/archivos.tar" "$SALIDA/archivos-$ETIQUETA.tar.gpg"
fi

echo "== Listo"
ls -lh "$SALIDA"
