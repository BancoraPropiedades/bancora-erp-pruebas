-- Tipos de operación de una Consulta (2026-11-24, pedido del usuario).
-- Antes había "venta" (que en realidad era: busca COMPRAR) y "alquiler".
-- Ahora: compra, alquiler permanente, alquiler temporario, venta (tiene una
-- propiedad para vender) y poner en alquiler (tiene una para alquilar).
-- Se renombran en el lugar para que lo cargado conserve su sentido; el
-- seed de catálogos corre después y solo mantiene etiquetas y orden.
BEGIN;

INSERT INTO "catalogo_tipos" ("id", "codigo")
VALUES (gen_random_uuid(), 'operacion_buscada')
ON CONFLICT ("codigo") DO NOTHING;

UPDATE "catalogo_valores" v SET "codigo" = 'compra', "etiqueta" = 'Compra', "orden" = 0
FROM "catalogo_tipos" t
WHERE v."catalogo_tipo_id" = t."id" AND t."codigo" = 'operacion_buscada' AND v."codigo" = 'venta';

UPDATE "catalogo_valores" v SET "codigo" = 'alquiler_permanente', "etiqueta" = 'Alquiler permanente', "orden" = 1
FROM "catalogo_tipos" t
WHERE v."catalogo_tipo_id" = t."id" AND t."codigo" = 'operacion_buscada' AND v."codigo" = 'alquiler';

INSERT INTO "catalogo_valores" ("id", "catalogo_tipo_id", "codigo", "etiqueta", "orden", "activo")
SELECT gen_random_uuid(), t."id", v.codigo, v.etiqueta, v.orden, true
FROM "catalogo_tipos" t
CROSS JOIN (VALUES
  ('compra', 'Compra', 0),
  ('alquiler_permanente', 'Alquiler permanente', 1),
  ('alquiler_temporario', 'Alquiler temporario', 2),
  ('venta', 'Venta', 3),
  ('poner_alquiler', 'Poner en alquiler', 4)
) AS v(codigo, etiqueta, orden)
WHERE t."codigo" = 'operacion_buscada'
ON CONFLICT ("catalogo_tipo_id", "codigo") DO NOTHING;

COMMIT;
