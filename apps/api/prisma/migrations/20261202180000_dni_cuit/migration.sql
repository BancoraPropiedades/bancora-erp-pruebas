-- DNI y CUIT independientes en el contacto (2026-12-02, pedido del usuario:
-- "DNI, CUIT o ambos, sin exclusión mutua"). Se llenan con lo que ya estaba
-- cargado como documento principal, solo con dígitos:
--   * DNI de 7 u 8 dígitos → dni; CUIT de 11 dígitos → cuit.
--   * Lo que no tenga ese largo, o que al sacarle puntos/guiones quede igual
--     al de otro contacto, NO se copia (sigue en el documento principal, que
--     no cambia): así el índice único no puede fallar con datos viejos.
BEGIN;

ALTER TABLE "contactos" ADD COLUMN "dni" TEXT, ADD COLUMN "cuit" TEXT;

WITH candidatos AS (
  SELECT c."id", t."codigo" AS "tipo", regexp_replace(c."numero_documento", '\D', '', 'g') AS "digitos"
  FROM "contactos" c
  JOIN "catalogo_valores" t ON t."id" = c."tipo_documento_id"
  WHERE t."codigo" IN ('DNI', 'CUIT')
), validos AS (
  SELECT "id", "tipo", "digitos", COUNT(*) OVER (PARTITION BY "tipo", "digitos") AS "repetidos"
  FROM candidatos
  WHERE ("tipo" = 'DNI' AND length("digitos") BETWEEN 7 AND 8)
     OR ("tipo" = 'CUIT' AND length("digitos") = 11)
)
UPDATE "contactos" c SET
  "dni" = CASE WHEN v."tipo" = 'DNI' THEN v."digitos" END,
  "cuit" = CASE WHEN v."tipo" = 'CUIT' THEN v."digitos" END
FROM validos v
WHERE c."id" = v."id" AND v."repetidos" = 1;

CREATE UNIQUE INDEX "contactos_dni_key" ON "contactos"("dni");
CREATE UNIQUE INDEX "contactos_cuit_key" ON "contactos"("cuit");

COMMIT;
