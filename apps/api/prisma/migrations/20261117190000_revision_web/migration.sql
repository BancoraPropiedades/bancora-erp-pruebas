-- Revisión de la web contra Bancora (2026-11-17, punto 6.2 del plan de mejoras)
CREATE TABLE "revisiones_web" (
    "id" UUID NOT NULL,
    "revisada_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "automatica" BOOLEAN NOT NULL DEFAULT false,
    "diferencias" INTEGER NOT NULL,
    "resultado" JSONB NOT NULL,

    CONSTRAINT "revisiones_web_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "revisiones_web_revisada_en_idx" ON "revisiones_web"("revisada_en");

CREATE TABLE "diferencias_web_ignoradas" (
    "id" UUID NOT NULL,
    "clave" TEXT NOT NULL,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "diferencias_web_ignoradas_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "diferencias_web_ignoradas_clave_key" ON "diferencias_web_ignoradas"("clave");
