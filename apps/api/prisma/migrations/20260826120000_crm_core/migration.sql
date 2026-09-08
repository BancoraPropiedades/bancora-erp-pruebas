-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "tipo_persona" AS ENUM ('FISICA', 'JURIDICA');

-- CreateEnum
CREATE TYPE "direccion_mensaje" AS ENUM ('ENTRANTE', 'SALIENTE');

-- CreateEnum
CREATE TYPE "estado_importacion" AS ENUM ('PENDIENTE', 'PROCESANDO', 'COMPLETADA', 'COMPLETADA_CON_ERRORES', 'FALLIDA');

-- CreateEnum
CREATE TYPE "tipo_item_importacion" AS ENUM ('CONTACTO', 'CONVERSACION', 'MENSAJE', 'GRUPO');

-- CreateEnum
CREATE TYPE "resultado_importacion_item" AS ENUM ('CREADO', 'ASOCIADO_EXISTENTE', 'OMITIDO', 'ERROR');

-- CreateEnum
CREATE TYPE "accion_auditoria" AS ENUM ('CREATE', 'UPDATE', 'DELETE', 'READ');

-- CreateTable
CREATE TABLE "usuarios" (
    "id" UUID NOT NULL,
    "nombre_completo" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "rol_acceso" TEXT NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "catalogo_tipos" (
    "id" UUID NOT NULL,
    "codigo" TEXT NOT NULL,
    "descripcion" TEXT,

    CONSTRAINT "catalogo_tipos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "catalogo_valores" (
    "id" UUID NOT NULL,
    "catalogo_tipo_id" UUID NOT NULL,
    "codigo" TEXT NOT NULL,
    "etiqueta" TEXT NOT NULL,
    "orden" INTEGER,
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "catalogo_valores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contactos" (
    "id" UUID NOT NULL,
    "tipo_persona" "tipo_persona" NOT NULL,
    "tipo_documento_id" UUID NOT NULL,
    "numero_documento" TEXT NOT NULL,
    "nombre_completo" TEXT NOT NULL,
    "email" TEXT,
    "telefono" TEXT,
    "direccion_calle" TEXT,
    "direccion_altura" TEXT,
    "direccion_barrio" TEXT,
    "direccion_zona" TEXT,
    "notas" TEXT,
    "deleted_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "contactos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leads" (
    "id" UUID NOT NULL,
    "contacto_id" UUID NOT NULL,
    "origen_id" UUID NOT NULL,
    "estado_id" UUID NOT NULL,
    "prioridad_id" UUID,
    "agente_asignado_id" UUID,
    "motivo_perdida_id" UUID,
    "cerrado_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,

    CONSTRAINT "leads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "consultas" (
    "id" UUID NOT NULL,
    "contacto_id" UUID NOT NULL,
    "lead_id" UUID,
    "mensaje_origen_id" UUID,
    "oferta_id" UUID,
    "fecha" DATE NOT NULL,
    "canal_origen_id" UUID,
    "operacion_buscada_id" UUID,
    "presupuesto_monto" DECIMAL(14,2),
    "presupuesto_moneda_id" UUID,
    "ubicacion_buscada" TEXT,
    "ambientes" INTEGER,
    "dormitorios" INTEGER,
    "banos" INTEGER,
    "superficie_m2" DECIMAL(8,2),
    "cochera" BOOLEAN,
    "observaciones" TEXT,
    "estado_id" UUID NOT NULL,
    "proxima_accion" TEXT,
    "proxima_accion_fecha" DATE,
    "proveniencia_campos" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,

    CONSTRAINT "consultas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "consulta_caracteristicas" (
    "consulta_id" UUID NOT NULL,
    "caracteristica_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,

    CONSTRAINT "consulta_caracteristicas_pkey" PRIMARY KEY ("consulta_id","caracteristica_id")
);

-- CreateTable
CREATE TABLE "conversaciones" (
    "id" UUID NOT NULL,
    "contacto_id" UUID NOT NULL,
    "canal_id" UUID NOT NULL,
    "referencia_externa" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,

    CONSTRAINT "conversaciones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mensajes" (
    "id" UUID NOT NULL,
    "conversacion_id" UUID NOT NULL,
    "fecha_hora" TIMESTAMPTZ(6) NOT NULL,
    "direccion" "direccion_mensaje" NOT NULL,
    "contenido" TEXT,
    "remitente_usuario_id" UUID,
    "tipo_adjunto_id" UUID,
    "identificador_externo" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,

    CONSTRAINT "mensajes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "propiedades" (
    "id" UUID NOT NULL,
    "tipo_propiedad_id" UUID NOT NULL,
    "direccion_calle" TEXT NOT NULL,
    "direccion_altura" TEXT NOT NULL,
    "direccion_barrio" TEXT,
    "direccion_zona" TEXT,
    "m2_cubiertos" DECIMAL(8,2),
    "m2_totales" DECIMAL(8,2),
    "dormitorios" INTEGER,
    "banos" INTEGER,
    "ambientes" INTEGER,
    "cocheras" INTEGER,
    "descripcion" TEXT,
    "deleted_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "propiedades_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ofertas" (
    "id" UUID NOT NULL,
    "propiedad_id" UUID NOT NULL,
    "operacion_id" UUID NOT NULL,
    "precio" DECIMAL(14,2) NOT NULL,
    "moneda_id" UUID NOT NULL,
    "estado_publicacion_id" UUID NOT NULL,
    "codigo_referencia" TEXT,
    "condiciones_comerciales" TEXT,
    "vigente_desde" DATE NOT NULL,
    "vigente_hasta" DATE,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,

    CONSTRAINT "ofertas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "oferta_caracteristicas" (
    "oferta_id" UUID NOT NULL,
    "caracteristica_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,

    CONSTRAINT "oferta_caracteristicas_pkey" PRIMARY KEY ("oferta_id","caracteristica_id")
);

-- CreateTable
CREATE TABLE "importaciones" (
    "id" UUID NOT NULL,
    "tipo_fuente_id" UUID NOT NULL,
    "estado" "estado_importacion" NOT NULL DEFAULT 'PENDIENTE',
    "iniciado_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finalizado_at" TIMESTAMPTZ(6),
    "iniciado_por" UUID NOT NULL,
    "metadata_fuente" JSONB,
    "resumen" JSONB,

    CONSTRAINT "importaciones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "importacion_items" (
    "id" UUID NOT NULL,
    "importacion_id" UUID NOT NULL,
    "tipo_item" "tipo_item_importacion" NOT NULL,
    "origen_hash" TEXT NOT NULL,
    "clasificacion_id" UUID,
    "resultado" "resultado_importacion_item" NOT NULL,
    "contacto_id" UUID,
    "conversacion_id" UUID,
    "mensaje_id" UUID,
    "error_detalle" TEXT,
    "datos_origen" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,

    CONSTRAINT "importacion_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auditoria" (
    "id" UUID NOT NULL,
    "entidad_tipo" TEXT NOT NULL,
    "entidad_id" UUID NOT NULL,
    "dominio" TEXT NOT NULL,
    "accion" "accion_auditoria" NOT NULL,
    "valor_anterior" JSONB,
    "valor_nuevo" JSONB,
    "usuario_id" UUID NOT NULL,
    "ocurrido_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auditoria_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_email_key" ON "usuarios"("email");

-- CreateIndex
CREATE UNIQUE INDEX "catalogo_tipos_codigo_key" ON "catalogo_tipos"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "catalogo_valores_catalogo_tipo_id_codigo_key" ON "catalogo_valores"("catalogo_tipo_id", "codigo");

-- CreateIndex
CREATE INDEX "contactos_nombre_completo_idx" ON "contactos"("nombre_completo");

-- CreateIndex
CREATE INDEX "contactos_telefono_idx" ON "contactos"("telefono");

-- CreateIndex
CREATE UNIQUE INDEX "contactos_tipo_documento_id_numero_documento_key" ON "contactos"("tipo_documento_id", "numero_documento");

-- CreateIndex
CREATE INDEX "leads_contacto_id_idx" ON "leads"("contacto_id");

-- CreateIndex
CREATE INDEX "leads_agente_asignado_id_estado_id_idx" ON "leads"("agente_asignado_id", "estado_id");

-- CreateIndex
CREATE INDEX "consultas_contacto_id_idx" ON "consultas"("contacto_id");

-- CreateIndex
CREATE INDEX "consultas_lead_id_idx" ON "consultas"("lead_id");

-- CreateIndex
CREATE INDEX "consultas_operacion_buscada_id_presupuesto_moneda_id_idx" ON "consultas"("operacion_buscada_id", "presupuesto_moneda_id");

-- CreateIndex
CREATE INDEX "conversaciones_contacto_id_canal_id_idx" ON "conversaciones"("contacto_id", "canal_id");

-- CreateIndex
CREATE INDEX "mensajes_conversacion_id_fecha_hora_idx" ON "mensajes"("conversacion_id", "fecha_hora");

-- CreateIndex
CREATE INDEX "mensajes_remitente_usuario_id_idx" ON "mensajes"("remitente_usuario_id");

-- CreateIndex
CREATE INDEX "propiedades_direccion_barrio_direccion_zona_idx" ON "propiedades"("direccion_barrio", "direccion_zona");

-- CreateIndex
CREATE INDEX "ofertas_propiedad_id_idx" ON "ofertas"("propiedad_id");

-- CreateIndex
CREATE INDEX "ofertas_operacion_id_estado_publicacion_id_idx" ON "ofertas"("operacion_id", "estado_publicacion_id");

-- CreateIndex
CREATE INDEX "importaciones_tipo_fuente_id_iniciado_at_idx" ON "importaciones"("tipo_fuente_id", "iniciado_at");

-- CreateIndex
CREATE INDEX "importacion_items_clasificacion_id_idx" ON "importacion_items"("clasificacion_id");

-- CreateIndex
CREATE INDEX "importacion_items_contacto_id_idx" ON "importacion_items"("contacto_id");

-- CreateIndex
CREATE UNIQUE INDEX "importacion_items_importacion_id_origen_hash_key" ON "importacion_items"("importacion_id", "origen_hash");

-- CreateIndex
CREATE INDEX "auditoria_entidad_tipo_entidad_id_ocurrido_en_idx" ON "auditoria"("entidad_tipo", "entidad_id", "ocurrido_en");

-- CreateIndex
CREATE INDEX "auditoria_usuario_id_ocurrido_en_idx" ON "auditoria"("usuario_id", "ocurrido_en");

-- AddForeignKey
ALTER TABLE "catalogo_valores" ADD CONSTRAINT "catalogo_valores_catalogo_tipo_id_fkey" FOREIGN KEY ("catalogo_tipo_id") REFERENCES "catalogo_tipos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contactos" ADD CONSTRAINT "contactos_tipo_documento_id_fkey" FOREIGN KEY ("tipo_documento_id") REFERENCES "catalogo_valores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_contacto_id_fkey" FOREIGN KEY ("contacto_id") REFERENCES "contactos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_origen_id_fkey" FOREIGN KEY ("origen_id") REFERENCES "catalogo_valores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_estado_id_fkey" FOREIGN KEY ("estado_id") REFERENCES "catalogo_valores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_prioridad_id_fkey" FOREIGN KEY ("prioridad_id") REFERENCES "catalogo_valores"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_motivo_perdida_id_fkey" FOREIGN KEY ("motivo_perdida_id") REFERENCES "catalogo_valores"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consultas" ADD CONSTRAINT "consultas_contacto_id_fkey" FOREIGN KEY ("contacto_id") REFERENCES "contactos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consultas" ADD CONSTRAINT "consultas_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consultas" ADD CONSTRAINT "consultas_mensaje_origen_id_fkey" FOREIGN KEY ("mensaje_origen_id") REFERENCES "mensajes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consultas" ADD CONSTRAINT "consultas_oferta_id_fkey" FOREIGN KEY ("oferta_id") REFERENCES "ofertas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consultas" ADD CONSTRAINT "consultas_canal_origen_id_fkey" FOREIGN KEY ("canal_origen_id") REFERENCES "catalogo_valores"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consultas" ADD CONSTRAINT "consultas_operacion_buscada_id_fkey" FOREIGN KEY ("operacion_buscada_id") REFERENCES "catalogo_valores"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consultas" ADD CONSTRAINT "consultas_presupuesto_moneda_id_fkey" FOREIGN KEY ("presupuesto_moneda_id") REFERENCES "catalogo_valores"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consultas" ADD CONSTRAINT "consultas_estado_id_fkey" FOREIGN KEY ("estado_id") REFERENCES "catalogo_valores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consulta_caracteristicas" ADD CONSTRAINT "consulta_caracteristicas_consulta_id_fkey" FOREIGN KEY ("consulta_id") REFERENCES "consultas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consulta_caracteristicas" ADD CONSTRAINT "consulta_caracteristicas_caracteristica_id_fkey" FOREIGN KEY ("caracteristica_id") REFERENCES "catalogo_valores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversaciones" ADD CONSTRAINT "conversaciones_contacto_id_fkey" FOREIGN KEY ("contacto_id") REFERENCES "contactos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversaciones" ADD CONSTRAINT "conversaciones_canal_id_fkey" FOREIGN KEY ("canal_id") REFERENCES "catalogo_valores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mensajes" ADD CONSTRAINT "mensajes_conversacion_id_fkey" FOREIGN KEY ("conversacion_id") REFERENCES "conversaciones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mensajes" ADD CONSTRAINT "mensajes_tipo_adjunto_id_fkey" FOREIGN KEY ("tipo_adjunto_id") REFERENCES "catalogo_valores"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "propiedades" ADD CONSTRAINT "propiedades_tipo_propiedad_id_fkey" FOREIGN KEY ("tipo_propiedad_id") REFERENCES "catalogo_valores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ofertas" ADD CONSTRAINT "ofertas_propiedad_id_fkey" FOREIGN KEY ("propiedad_id") REFERENCES "propiedades"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ofertas" ADD CONSTRAINT "ofertas_operacion_id_fkey" FOREIGN KEY ("operacion_id") REFERENCES "catalogo_valores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ofertas" ADD CONSTRAINT "ofertas_moneda_id_fkey" FOREIGN KEY ("moneda_id") REFERENCES "catalogo_valores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ofertas" ADD CONSTRAINT "ofertas_estado_publicacion_id_fkey" FOREIGN KEY ("estado_publicacion_id") REFERENCES "catalogo_valores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "oferta_caracteristicas" ADD CONSTRAINT "oferta_caracteristicas_oferta_id_fkey" FOREIGN KEY ("oferta_id") REFERENCES "ofertas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "oferta_caracteristicas" ADD CONSTRAINT "oferta_caracteristicas_caracteristica_id_fkey" FOREIGN KEY ("caracteristica_id") REFERENCES "catalogo_valores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "importaciones" ADD CONSTRAINT "importaciones_tipo_fuente_id_fkey" FOREIGN KEY ("tipo_fuente_id") REFERENCES "catalogo_valores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "importacion_items" ADD CONSTRAINT "importacion_items_importacion_id_fkey" FOREIGN KEY ("importacion_id") REFERENCES "importaciones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "importacion_items" ADD CONSTRAINT "importacion_items_clasificacion_id_fkey" FOREIGN KEY ("clasificacion_id") REFERENCES "catalogo_valores"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "importacion_items" ADD CONSTRAINT "importacion_items_mensaje_id_fkey" FOREIGN KEY ("mensaje_id") REFERENCES "mensajes"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- =========================================================================
-- Constraints que el DSL de Prisma no puede expresar directamente
-- (docs/02_DATABASE_DESIGN.md §25.3-25.4 ya anticipaba esta limitación
-- para índices únicos parciales y CHECK — se agregan acá a mano, sobre la
-- migración generada por `prisma migrate diff`).
-- =========================================================================

-- Invariante 24 (docs/01_5_DOMAIN_MODEL.md v1.4): una Propiedad no puede
-- tener dos Ofertas vigentes simultáneas para la misma operación.
-- (docs/02_DATABASE_DESIGN.md §29.6)
CREATE UNIQUE INDEX "ofertas_propiedad_id_operacion_id_vigente_key"
  ON "ofertas" ("propiedad_id", "operacion_id")
  WHERE "vigente_hasta" IS NULL;

-- Un Mensaje entrante nunca tiene un remitente interno asignado — nunca
-- se infiere automáticamente el agente de un mensaje saliente histórico
-- sin autor conocido (docs/02_DATABASE_DESIGN.md §29.4).
ALTER TABLE "mensajes"
  ADD CONSTRAINT "mensajes_remitente_solo_saliente_check"
  CHECK ("direccion" = 'SALIENTE' OR "remitente_usuario_id" IS NULL);

-- Auditoría de lectura acotada exclusivamente a Conversación/Mensaje
-- (docs/02_DATABASE_DESIGN.md §29.5) — no una capacidad general de
-- auditar lecturas de cualquier entidad.
ALTER TABLE "auditoria"
  ADD CONSTRAINT "auditoria_read_solo_conversacion_mensaje_check"
  CHECK ("accion" <> 'READ' OR "entidad_tipo" IN ('conversacion', 'mensaje'));
