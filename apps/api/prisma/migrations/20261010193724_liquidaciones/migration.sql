-- CreateEnum
CREATE TYPE "estado_liquidacion" AS ENUM ('BORRADOR', 'CERRADA', 'PAGADA');

-- CreateTable
CREATE TABLE "liquidaciones" (
    "id" UUID NOT NULL,
    "propiedad_id" UUID NOT NULL,
    "contacto_id" UUID NOT NULL,
    "titularidad_id" UUID NOT NULL,
    "porcentaje_titularidad" DECIMAL(5,2) NOT NULL,
    "periodo_desde" DATE NOT NULL,
    "periodo_hasta" DATE NOT NULL,
    "estado" "estado_liquidacion" NOT NULL DEFAULT 'BORRADOR',
    "moneda_id" UUID NOT NULL,
    "tipo_cambio" DECIMAL(14,4),
    "comision_porcentaje_aplicada" DECIMAL(7,4),
    "total_bruto" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "total_gastos" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "comision" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "total_neto" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "falta_tipo_cambio" BOOLEAN NOT NULL DEFAULT false,
    "calculada_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cerrada_at" TIMESTAMPTZ(6),
    "cerrada_por" UUID,
    "movimiento_id" UUID,
    "pagada_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,

    CONSTRAINT "liquidaciones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "liquidacion_cobranzas" (
    "id" UUID NOT NULL,
    "liquidacion_id" UUID NOT NULL,
    "cobranza_id" UUID NOT NULL,
    "fecha_cobro" DATE NOT NULL,
    "concepto" TEXT NOT NULL,
    "importe" DECIMAL(14,2) NOT NULL,
    "moneda_codigo" TEXT NOT NULL,
    "importe_convertido" DECIMAL(14,2),
    "importe_imputado" DECIMAL(14,2),
    "comision_porcentaje" DECIMAL(7,4) NOT NULL DEFAULT 0,
    "comision" DECIMAL(14,2),

    CONSTRAINT "liquidacion_cobranzas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "liquidacion_gastos" (
    "id" UUID NOT NULL,
    "liquidacion_id" UUID NOT NULL,
    "gasto_id" UUID NOT NULL,
    "fecha" DATE NOT NULL,
    "concepto" TEXT NOT NULL,
    "importe" DECIMAL(14,2) NOT NULL,
    "moneda_codigo" TEXT NOT NULL,
    "importe_convertido" DECIMAL(14,2),
    "porcentaje_responsable_propietario" DECIMAL(5,2) NOT NULL,
    "pagador" "pagador_gasto" NOT NULL,
    "se_descuenta" BOOLEAN NOT NULL,
    "importe_imputado" DECIMAL(14,2),

    CONSTRAINT "liquidacion_gastos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "liquidaciones_periodo_desde_estado_idx" ON "liquidaciones"("periodo_desde", "estado");

-- CreateIndex
CREATE UNIQUE INDEX "liquidaciones_propiedad_id_contacto_id_periodo_desde_key" ON "liquidaciones"("propiedad_id", "contacto_id", "periodo_desde");

-- CreateIndex
CREATE INDEX "liquidacion_cobranzas_liquidacion_id_idx" ON "liquidacion_cobranzas"("liquidacion_id");

-- CreateIndex
CREATE INDEX "liquidacion_gastos_liquidacion_id_idx" ON "liquidacion_gastos"("liquidacion_id");

-- AddForeignKey
ALTER TABLE "liquidaciones" ADD CONSTRAINT "liquidaciones_propiedad_id_fkey" FOREIGN KEY ("propiedad_id") REFERENCES "propiedades"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "liquidaciones" ADD CONSTRAINT "liquidaciones_contacto_id_fkey" FOREIGN KEY ("contacto_id") REFERENCES "contactos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "liquidaciones" ADD CONSTRAINT "liquidaciones_titularidad_id_fkey" FOREIGN KEY ("titularidad_id") REFERENCES "titularidades"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "liquidaciones" ADD CONSTRAINT "liquidaciones_moneda_id_fkey" FOREIGN KEY ("moneda_id") REFERENCES "catalogo_valores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "liquidacion_cobranzas" ADD CONSTRAINT "liquidacion_cobranzas_liquidacion_id_fkey" FOREIGN KEY ("liquidacion_id") REFERENCES "liquidaciones"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "liquidacion_cobranzas" ADD CONSTRAINT "liquidacion_cobranzas_cobranza_id_fkey" FOREIGN KEY ("cobranza_id") REFERENCES "cobranzas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "liquidacion_gastos" ADD CONSTRAINT "liquidacion_gastos_liquidacion_id_fkey" FOREIGN KEY ("liquidacion_id") REFERENCES "liquidaciones"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "liquidacion_gastos" ADD CONSTRAINT "liquidacion_gastos_gasto_id_fkey" FOREIGN KEY ("gasto_id") REFERENCES "gastos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

