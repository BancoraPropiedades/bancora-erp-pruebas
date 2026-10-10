-- CreateTable
CREATE TABLE "propiedad_caracteristicas" (
    "propiedad_id" UUID NOT NULL,
    "caracteristica_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,

    CONSTRAINT "propiedad_caracteristicas_pkey" PRIMARY KEY ("propiedad_id","caracteristica_id")
);

-- AddForeignKey
ALTER TABLE "propiedad_caracteristicas" ADD CONSTRAINT "propiedad_caracteristicas_propiedad_id_fkey" FOREIGN KEY ("propiedad_id") REFERENCES "propiedades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "propiedad_caracteristicas" ADD CONSTRAINT "propiedad_caracteristicas_caracteristica_id_fkey" FOREIGN KEY ("caracteristica_id") REFERENCES "catalogo_valores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Mover las características FÍSICAS de las Ofertas a su Propiedad (decisión del
-- usuario, 2026-10-10). Las comerciales (amoblado, acepta_mascotas,
-- apto_credito) quedan en la Oferta. Si una Propiedad tiene varias Ofertas con
-- la misma característica, queda una sola vez.
INSERT INTO "propiedad_caracteristicas" ("propiedad_id", "caracteristica_id", "created_at", "created_by")
SELECT o."propiedad_id", oc."caracteristica_id", MIN(oc."created_at"), NULL
FROM "oferta_caracteristicas" oc
JOIN "ofertas" o ON o."id" = oc."oferta_id"
JOIN "catalogo_valores" cv ON cv."id" = oc."caracteristica_id"
WHERE cv."codigo" NOT IN ('amoblado', 'acepta_mascotas', 'apto_credito')
GROUP BY o."propiedad_id", oc."caracteristica_id"
ON CONFLICT DO NOTHING;

DELETE FROM "oferta_caracteristicas" oc
USING "catalogo_valores" cv
WHERE cv."id" = oc."caracteristica_id"
  AND cv."codigo" NOT IN ('amoblado', 'acepta_mascotas', 'apto_credito');
