-- CreateEnum
CREATE TYPE "tipo_contrato" AS ENUM ('VENTA', 'LOCACION');

-- CreateTable
CREATE TABLE "asignaciones_rol" (
    "id" UUID NOT NULL,
    "contacto_id" UUID NOT NULL,
    "rol_id" UUID NOT NULL,
    "vigente_desde" DATE NOT NULL,
    "vigente_hasta" DATE,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,

    CONSTRAINT "asignaciones_rol_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "titularidades" (
    "id" UUID NOT NULL,
    "propiedad_id" UUID NOT NULL,
    "contacto_id" UUID NOT NULL,
    "porcentaje" DECIMAL(5,2) NOT NULL,
    "vigente_desde" DATE NOT NULL,
    "vigente_hasta" DATE,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,

    CONSTRAINT "titularidades_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contratos" (
    "id" UUID NOT NULL,
    "tipo_contrato" "tipo_contrato" NOT NULL,
    "propiedad_id" UUID NOT NULL,
    "fecha_firma" DATE NOT NULL,
    "fecha_inicio" DATE,
    "fecha_fin" DATE,
    "deposito_importe" DECIMAL(14,2),
    "deposito_moneda_id" UUID,
    "comision_porcentaje" DECIMAL(7,4),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,

    CONSTRAINT "contratos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contrato_partes" (
    "id" UUID NOT NULL,
    "contrato_id" UUID NOT NULL,
    "contacto_id" UUID NOT NULL,
    "rol_en_contrato_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,

    CONSTRAINT "contrato_partes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contrato_eventos" (
    "id" UUID NOT NULL,
    "contrato_id" UUID NOT NULL,
    "tipo_evento_id" UUID NOT NULL,
    "fecha" DATE NOT NULL,
    "detalle" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,

    CONSTRAINT "contrato_eventos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alquileres" (
    "id" UUID NOT NULL,
    "contrato_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,

    CONSTRAINT "alquileres_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alquiler_condiciones_economicas" (
    "id" UUID NOT NULL,
    "alquiler_id" UUID NOT NULL,
    "monto" DECIMAL(14,2) NOT NULL,
    "moneda_id" UUID NOT NULL,
    "indice_actualizacion_id" UUID,
    "dia_vencimiento" INTEGER NOT NULL,
    "vigente_desde" DATE NOT NULL,
    "vigente_hasta" DATE,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,

    CONSTRAINT "alquiler_condiciones_economicas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "asignaciones_rol_contacto_id_idx" ON "asignaciones_rol"("contacto_id");

-- CreateIndex
CREATE INDEX "asignaciones_rol_rol_id_idx" ON "asignaciones_rol"("rol_id");

-- CreateIndex
CREATE INDEX "titularidades_propiedad_id_idx" ON "titularidades"("propiedad_id");

-- CreateIndex
CREATE INDEX "titularidades_contacto_id_idx" ON "titularidades"("contacto_id");

-- CreateIndex
CREATE INDEX "contratos_propiedad_id_idx" ON "contratos"("propiedad_id");

-- CreateIndex
CREATE INDEX "contratos_tipo_contrato_fecha_inicio_fecha_fin_idx" ON "contratos"("tipo_contrato", "fecha_inicio", "fecha_fin");

-- CreateIndex
CREATE UNIQUE INDEX "contrato_partes_contrato_id_contacto_id_rol_en_contrato_id_key" ON "contrato_partes"("contrato_id", "contacto_id", "rol_en_contrato_id");

-- CreateIndex
CREATE UNIQUE INDEX "alquileres_contrato_id_key" ON "alquileres"("contrato_id");

-- CreateIndex
CREATE INDEX "alquiler_condiciones_economicas_alquiler_id_idx" ON "alquiler_condiciones_economicas"("alquiler_id");

-- AddForeignKey
ALTER TABLE "asignaciones_rol" ADD CONSTRAINT "asignaciones_rol_contacto_id_fkey" FOREIGN KEY ("contacto_id") REFERENCES "contactos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asignaciones_rol" ADD CONSTRAINT "asignaciones_rol_rol_id_fkey" FOREIGN KEY ("rol_id") REFERENCES "catalogo_valores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "titularidades" ADD CONSTRAINT "titularidades_propiedad_id_fkey" FOREIGN KEY ("propiedad_id") REFERENCES "propiedades"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "titularidades" ADD CONSTRAINT "titularidades_contacto_id_fkey" FOREIGN KEY ("contacto_id") REFERENCES "contactos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_propiedad_id_fkey" FOREIGN KEY ("propiedad_id") REFERENCES "propiedades"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_deposito_moneda_id_fkey" FOREIGN KEY ("deposito_moneda_id") REFERENCES "catalogo_valores"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contrato_partes" ADD CONSTRAINT "contrato_partes_contrato_id_fkey" FOREIGN KEY ("contrato_id") REFERENCES "contratos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contrato_partes" ADD CONSTRAINT "contrato_partes_contacto_id_fkey" FOREIGN KEY ("contacto_id") REFERENCES "contactos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contrato_partes" ADD CONSTRAINT "contrato_partes_rol_en_contrato_id_fkey" FOREIGN KEY ("rol_en_contrato_id") REFERENCES "catalogo_valores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contrato_eventos" ADD CONSTRAINT "contrato_eventos_contrato_id_fkey" FOREIGN KEY ("contrato_id") REFERENCES "contratos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contrato_eventos" ADD CONSTRAINT "contrato_eventos_tipo_evento_id_fkey" FOREIGN KEY ("tipo_evento_id") REFERENCES "catalogo_valores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alquileres" ADD CONSTRAINT "alquileres_contrato_id_fkey" FOREIGN KEY ("contrato_id") REFERENCES "contratos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alquiler_condiciones_economicas" ADD CONSTRAINT "alquiler_condiciones_economicas_alquiler_id_fkey" FOREIGN KEY ("alquiler_id") REFERENCES "alquileres"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alquiler_condiciones_economicas" ADD CONSTRAINT "alquiler_condiciones_economicas_moneda_id_fkey" FOREIGN KEY ("moneda_id") REFERENCES "catalogo_valores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alquiler_condiciones_economicas" ADD CONSTRAINT "alquiler_condiciones_economicas_indice_actualizacion_id_fkey" FOREIGN KEY ("indice_actualizacion_id") REFERENCES "catalogo_valores"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CHECKs y refuerzos de defensa en profundidad (docs/02_DATABASE_DESIGN.md
-- §24, §27 punto 3) — la validación primaria de estas mismas reglas vive
-- en la capa de Aplicación (TitularidadesService/ContratosService/
-- AlquileresService); estos constraints son un refuerzo a nivel de motor,
-- no un mecanismo paralelo.

-- Titularidad: VO Porcentaje de titularidad (0-100%] (docs §6 "titularidades").
ALTER TABLE "titularidades" ADD CONSTRAINT "titularidades_porcentaje_check" CHECK ("porcentaje" > 0 AND "porcentaje" <= 100);

-- Contrato: comisión obligatoria solo en locación (docs §6 "contratos", v1.3).
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_comision_locacion_check" CHECK ("tipo_contrato" <> 'LOCACION' OR "comision_porcentaje" IS NOT NULL);

-- Contrato: depósito es un VO Monto — importe y moneda van juntos o ninguno (docs §10).
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_deposito_moneda_check" CHECK (("deposito_importe" IS NULL) = ("deposito_moneda_id" IS NULL));

-- AlquilerCondicionEconomica: día de vencimiento válido de un mes (docs §6 "alquiler_condiciones_economicas").
ALTER TABLE "alquiler_condiciones_economicas" ADD CONSTRAINT "alquiler_condiciones_economicas_dia_vencimiento_check" CHECK ("dia_vencimiento" BETWEEN 1 AND 31);

-- AlquilerCondicionEconomica: solo una fila vigente (vigente_hasta IS NULL) por Alquiler (docs §6, Patrón B).
CREATE UNIQUE INDEX "alquiler_condiciones_economicas_alquiler_id_vigente_key" ON "alquiler_condiciones_economicas"("alquiler_id") WHERE "vigente_hasta" IS NULL;
