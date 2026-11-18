-- Lead + Consulta → Consulta (2026-11-18, pedido del usuario: "son muy
-- confusas las diferencias"). La Consulta absorbe el seguimiento comercial
-- del Lead (estado del embudo, agente, prioridad, origen, motivo de
-- pérdida) y la tabla leads desaparece. No se pierde ningún dato:
--   * Lead con consultas: su seguimiento pasa a cada una de sus consultas;
--     su descripción, sus interacciones y su historial van a la primera.
--   * Lead sin consultas: se convierte en una consulta nueva con el MISMO id
--     (así los links viejos a /comercial/leads/<id> siguen encontrándola).
--   * Consulta sin Lead: solo se traduce su estado al embudo nuevo.

BEGIN;

-- 1. Estados del embudo de la Consulta (el seed de catálogos corre después
--    de las migraciones, así que se crean acá; el seed solo los mantiene).
INSERT INTO "catalogo_tipos" ("id", "codigo")
VALUES (gen_random_uuid(), 'estado_consulta')
ON CONFLICT ("codigo") DO NOTHING;

INSERT INTO "catalogo_valores" ("id", "catalogo_tipo_id", "codigo", "etiqueta", "orden", "activo")
SELECT gen_random_uuid(), t."id", v.codigo, v.etiqueta, v.orden, true
FROM "catalogo_tipos" t
CROSS JOIN (VALUES
  ('nueva', 'Nueva', 0),
  ('contactada', 'Contactada', 1),
  ('activa', 'Buscando opciones', 2),
  ('propuesta', 'Propuesta', 3),
  ('negociacion', 'Negociación', 4),
  ('ganada', 'Concretada', 5),
  ('perdida', 'Perdida', 6),
  ('pausada', 'Pausada', 7)
) AS v(codigo, etiqueta, orden)
WHERE t."codigo" = 'estado_consulta'
ON CONFLICT ("catalogo_tipo_id", "codigo")
DO UPDATE SET "etiqueta" = EXCLUDED."etiqueta", "orden" = EXCLUDED."orden", "activo" = true;

-- Traducción de estados viejos (de Lead y de Consulta) al embudo nuevo.
CREATE TEMP TABLE "mapa_estado" ("tipo" text, "viejo" text, "nuevo" text);
INSERT INTO "mapa_estado" VALUES
  ('estado_lead', 'nuevo', 'nueva'),
  ('estado_lead', 'contactado', 'contactada'),
  ('estado_lead', 'calificando', 'activa'),
  ('estado_lead', 'activo', 'activa'),
  ('estado_lead', 'propuesta', 'propuesta'),
  ('estado_lead', 'negociacion', 'negociacion'),
  ('estado_lead', 'convertido', 'ganada'),
  ('estado_lead', 'perdido', 'perdida'),
  ('estado_lead', 'pausado', 'pausada'),
  ('estado_consulta', 'nueva', 'nueva'),
  ('estado_consulta', 'en_analisis', 'contactada'),
  ('estado_consulta', 'activa', 'activa'),
  ('estado_consulta', 'satisfecha', 'ganada'),
  ('estado_consulta', 'cancelada', 'perdida'),
  ('estado_consulta', 'archivada', 'perdida');

-- id de catálogo viejo → id del estado nuevo.
CREATE TEMP TABLE "mapa_estado_id" AS
SELECT viejo_v."id" AS "viejo_id", nuevo_v."id" AS "nuevo_id"
FROM "mapa_estado" m
JOIN "catalogo_tipos" tv ON tv."codigo" = m."tipo"
JOIN "catalogo_valores" viejo_v ON viejo_v."catalogo_tipo_id" = tv."id" AND viejo_v."codigo" = m."viejo"
JOIN "catalogo_tipos" tn ON tn."codigo" = 'estado_consulta'
JOIN "catalogo_valores" nuevo_v ON nuevo_v."catalogo_tipo_id" = tn."id" AND nuevo_v."codigo" = m."nuevo";

-- 2. Columnas nuevas de la Consulta y de la Interacción.
ALTER TABLE "consultas"
  ADD COLUMN "origen_id" UUID,
  ADD COLUMN "prioridad_id" UUID,
  ADD COLUMN "agente_asignado_id" UUID,
  ADD COLUMN "motivo_perdida_id" UUID,
  ADD COLUMN "cerrado_at" TIMESTAMPTZ(6);
ALTER TABLE "interacciones" ADD COLUMN "consulta_id" UUID;

-- 3. Consultas sin Lead: estado traducido.
UPDATE "consultas" c SET "estado_id" = m."nuevo_id"
FROM "mapa_estado_id" m
WHERE c."lead_id" IS NULL AND c."estado_id" = m."viejo_id";

-- 4. Consultas con Lead: toman el seguimiento del Lead.
UPDATE "consultas" c SET
  "estado_id" = COALESCE(m."nuevo_id", c."estado_id"),
  "origen_id" = l."origen_id",
  "prioridad_id" = l."prioridad_id",
  "agente_asignado_id" = l."agente_asignado_id",
  "motivo_perdida_id" = l."motivo_perdida_id",
  "cerrado_at" = l."cerrado_at"
FROM "leads" l
LEFT JOIN "mapa_estado_id" m ON m."viejo_id" = l."estado_id"
WHERE c."lead_id" = l."id";

-- La primera consulta de cada Lead (la más vieja) recibe lo que era del Lead.
CREATE TEMP TABLE "consulta_principal" AS
SELECT DISTINCT ON (c."lead_id") c."lead_id", c."id" AS "consulta_id"
FROM "consultas" c
WHERE c."lead_id" IS NOT NULL
ORDER BY c."lead_id", c."fecha", c."created_at", c."id";

UPDATE "consultas" c SET "observaciones" =
  CASE WHEN c."observaciones" IS NULL OR btrim(c."observaciones") = '' THEN l."descripcion"
       ELSE l."descripcion" || E'\n\n' || c."observaciones" END
FROM "consulta_principal" p
JOIN "leads" l ON l."id" = p."lead_id"
WHERE c."id" = p."consulta_id" AND l."descripcion" IS NOT NULL AND btrim(l."descripcion") <> '';

-- 5. Leads sin consultas: consulta nueva con el mismo id.
INSERT INTO "consultas" (
  "id", "contacto_id", "fecha", "estado_id", "origen_id", "prioridad_id", "agente_asignado_id",
  "motivo_perdida_id", "cerrado_at", "observaciones", "created_at", "created_by", "updated_at", "updated_by"
)
SELECT
  l."id", l."contacto_id", (l."created_at" AT TIME ZONE 'America/Argentina/Buenos_Aires')::date,
  COALESCE(m."nuevo_id", (SELECT v."id" FROM "catalogo_valores" v JOIN "catalogo_tipos" t ON t."id" = v."catalogo_tipo_id" WHERE t."codigo" = 'estado_consulta' AND v."codigo" = 'nueva')),
  l."origen_id", l."prioridad_id", l."agente_asignado_id",
  l."motivo_perdida_id", l."cerrado_at", l."descripcion", l."created_at", l."created_by", l."updated_at", l."updated_by"
FROM "leads" l
LEFT JOIN "mapa_estado_id" m ON m."viejo_id" = l."estado_id"
WHERE NOT EXISTS (SELECT 1 FROM "consulta_principal" p WHERE p."lead_id" = l."id");

-- Lead → consulta que lo reemplaza (la principal, o la nueva con el mismo id).
CREATE TEMP TABLE "lead_a_consulta" AS
SELECT l."id" AS "lead_id", COALESCE(p."consulta_id", l."id") AS "consulta_id"
FROM "leads" l
LEFT JOIN "consulta_principal" p ON p."lead_id" = l."id";

-- 6. Interacciones e historial de textos pasan a la consulta.
UPDATE "interacciones" i SET "consulta_id" = x."consulta_id"
FROM "lead_a_consulta" x
WHERE i."lead_id" = x."lead_id";

ALTER TYPE "tipo_entidad_revisada" RENAME VALUE 'LEAD' TO 'CONSULTA';
UPDATE "revisiones_texto" r SET "entidad_id" = x."consulta_id", "campo" = 'observaciones'
FROM "lead_a_consulta" x
WHERE r."entidad_tipo" = 'CONSULTA' AND r."entidad_id" = x."lead_id";

-- 7. Los estados viejos dejan de ofrecerse (no se borran: la auditoría los nombra).
UPDATE "catalogo_valores" v SET "activo" = false
FROM "catalogo_tipos" t
WHERE v."catalogo_tipo_id" = t."id"
  AND ((t."codigo" = 'estado_consulta' AND v."codigo" IN ('en_analisis', 'satisfecha', 'cancelada', 'archivada'))
       OR t."codigo" = 'estado_lead');

-- 8. Fuera Lead.
ALTER TABLE "interacciones" DROP CONSTRAINT "interacciones_lead_id_fkey";
DROP INDEX "interacciones_lead_id_idx";
ALTER TABLE "interacciones" DROP COLUMN "lead_id";

ALTER TABLE "consultas" DROP CONSTRAINT "consultas_lead_id_fkey";
DROP INDEX "consultas_lead_id_idx";
ALTER TABLE "consultas" DROP COLUMN "lead_id";

DROP TABLE "leads";

-- 9. Índices y claves de las columnas nuevas.
CREATE INDEX "consultas_agente_asignado_id_estado_id_idx" ON "consultas"("agente_asignado_id", "estado_id");
CREATE INDEX "interacciones_consulta_id_idx" ON "interacciones"("consulta_id");

ALTER TABLE "consultas" ADD CONSTRAINT "consultas_origen_id_fkey" FOREIGN KEY ("origen_id") REFERENCES "catalogo_valores"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "consultas" ADD CONSTRAINT "consultas_prioridad_id_fkey" FOREIGN KEY ("prioridad_id") REFERENCES "catalogo_valores"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "consultas" ADD CONSTRAINT "consultas_motivo_perdida_id_fkey" FOREIGN KEY ("motivo_perdida_id") REFERENCES "catalogo_valores"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "interacciones" ADD CONSTRAINT "interacciones_consulta_id_fkey" FOREIGN KEY ("consulta_id") REFERENCES "consultas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

DROP TABLE "mapa_estado", "mapa_estado_id", "consulta_principal", "lead_a_consulta";

COMMIT;
