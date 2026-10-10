-- CreateEnum
CREATE TYPE "tipo_nota_propiedad" AS ENUM ('NOTA', 'CAMBIO_ESTADO');

-- CreateTable
CREATE TABLE "propiedad_notas" (
    "id" UUID NOT NULL,
    "propiedad_id" UUID NOT NULL,
    "tipo" "tipo_nota_propiedad" NOT NULL DEFAULT 'NOTA',
    "texto" TEXT NOT NULL,
    "estado_anterior" "estado_propiedad",
    "estado_nuevo" "estado_propiedad",
    "autor_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "propiedad_notas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "propiedad_notas_propiedad_id_created_at_idx" ON "propiedad_notas"("propiedad_id", "created_at");

-- AddForeignKey
ALTER TABLE "propiedad_notas" ADD CONSTRAINT "propiedad_notas_propiedad_id_fkey" FOREIGN KEY ("propiedad_id") REFERENCES "propiedades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "propiedad_notas" ADD CONSTRAINT "propiedad_notas_autor_id_fkey" FOREIGN KEY ("autor_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Bitácora: los cambios de estado anteriores a esta migración solo están en
-- la auditoría y no tienen motivo. Se pasan a la bitácora tal cual ocurrieron,
-- diciendo explícitamente que el motivo no se registró (no se inventa nada).
INSERT INTO "propiedad_notas" ("id", "propiedad_id", "tipo", "texto", "estado_anterior", "estado_nuevo", "autor_id", "created_at")
SELECT gen_random_uuid(),
       a."entidad_id",
       'CAMBIO_ESTADO',
       'Cambio de estado registrado antes de la bitácora: no se cargó el motivo.',
       (a."valor_anterior" ->> 'estado')::"estado_propiedad",
       (a."valor_nuevo" ->> 'estado')::"estado_propiedad",
       a."usuario_id",
       a."ocurrido_en"
FROM "auditoria" a
JOIN "propiedades" p ON p."id" = a."entidad_id"
JOIN "usuarios" u ON u."id" = a."usuario_id"
WHERE a."entidad_tipo" = 'Propiedad'
  AND a."valor_anterior" ? 'estado'
  AND a."valor_nuevo" ? 'estado';
