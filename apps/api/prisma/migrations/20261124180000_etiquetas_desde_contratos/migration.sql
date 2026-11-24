-- Etiquetas de las partes de los contratos que ya existían (2026-11-24,
-- pedido del usuario). Desde el PR #48 cada parte de un contrato nuevo
-- adquiere la etiqueta de su rol (Inquilino, Garante, Propietario,
-- Comprador, Vendedor); esto hace lo mismo con los contratos cargados antes.
--   * Contrato en curso: la etiqueta queda vigente (si ya la tenía, no se duplica).
--   * Contrato terminado (venció o se rescindió): queda en el historial, cerrada
--     en la fecha en que terminó — un ex inquilino no aparece como inquilino hoy.
-- Desde: fecha de inicio del contrato (o de firma, si no tiene).
BEGIN;

CREATE TEMP TABLE "partes_etiqueta" AS
SELECT
  p."contacto_id",
  rc."id" AS "rol_id",
  COALESCE(c."fecha_inicio", c."fecha_firma") AS "desde",
  CASE
    WHEN r."fecha_rescision" IS NOT NULL THEN r."fecha_rescision"
    WHEN c."fecha_fin" IS NOT NULL AND c."fecha_fin" < CURRENT_DATE THEN c."fecha_fin"
    ELSE NULL
  END AS "hasta"
FROM "contrato_partes" p
JOIN "contratos" c ON c."id" = p."contrato_id"
JOIN "catalogo_valores" re ON re."id" = p."rol_en_contrato_id"
JOIN "catalogo_tipos" tc ON tc."codigo" = 'rol_contacto'
JOIN "catalogo_valores" rc ON rc."catalogo_tipo_id" = tc."id" AND rc."codigo" = re."codigo"
LEFT JOIN (
  SELECT e."contrato_id", MIN(e."fecha") AS "fecha_rescision"
  FROM "contrato_eventos" e
  JOIN "catalogo_valores" te ON te."id" = e."tipo_evento_id"
  WHERE te."codigo" = 'rescision'
  GROUP BY e."contrato_id"
) r ON r."contrato_id" = c."id";

-- Vigentes: una sola por contacto y etiqueta, si no la tenía vigente.
INSERT INTO "asignaciones_rol" ("id", "contacto_id", "rol_id", "vigente_desde", "vigente_hasta", "created_at", "updated_at")
SELECT gen_random_uuid(), v."contacto_id", v."rol_id", v."desde", NULL, now(), now()
FROM (
  SELECT "contacto_id", "rol_id", MIN("desde") AS "desde"
  FROM "partes_etiqueta"
  WHERE "hasta" IS NULL
  GROUP BY "contacto_id", "rol_id"
) v
WHERE NOT EXISTS (
  SELECT 1 FROM "asignaciones_rol" a
  WHERE a."contacto_id" = v."contacto_id" AND a."rol_id" = v."rol_id" AND a."vigente_hasta" IS NULL
);

-- Terminados: al historial, cerrados en la fecha de fin — salvo que la persona
-- ya tuviera esa etiqueta durante todo ese período (no se repite).
INSERT INTO "asignaciones_rol" ("id", "contacto_id", "rol_id", "vigente_desde", "vigente_hasta", "created_at", "updated_at")
SELECT gen_random_uuid(), h."contacto_id", h."rol_id", LEAST(h."desde", h."hasta"), h."hasta", now(), now()
FROM (
  SELECT DISTINCT "contacto_id", "rol_id", "desde", "hasta"
  FROM "partes_etiqueta"
  WHERE "hasta" IS NOT NULL
) h
WHERE NOT EXISTS (
  SELECT 1 FROM "asignaciones_rol" a
  WHERE a."contacto_id" = h."contacto_id" AND a."rol_id" = h."rol_id"
    AND a."vigente_desde" <= LEAST(h."desde", h."hasta")
    AND (a."vigente_hasta" IS NULL OR a."vigente_hasta" >= h."hasta")
);

DROP TABLE "partes_etiqueta";

COMMIT;
