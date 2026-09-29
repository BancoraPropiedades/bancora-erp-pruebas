-- CreateEnum
CREATE TYPE "origen_google_calendar_evento" AS ENUM ('TAREA', 'EVENTO_AGENDA');

-- CreateTable
CREATE TABLE "google_calendar_conexiones" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "google_email" TEXT NOT NULL,
    "refresh_token_cifrado" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "google_calendar_conexiones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "google_calendar_eventos" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "google_event_id" TEXT NOT NULL,
    "origen_tipo" "origen_google_calendar_evento" NOT NULL,
    "origen_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "google_calendar_eventos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "google_calendar_conexiones_usuario_id_key" ON "google_calendar_conexiones"("usuario_id");

-- CreateIndex
CREATE INDEX "google_calendar_eventos_usuario_id_idx" ON "google_calendar_eventos"("usuario_id");

-- CreateIndex
CREATE UNIQUE INDEX "google_calendar_eventos_origen_tipo_origen_id_key" ON "google_calendar_eventos"("origen_tipo", "origen_id");

-- AddForeignKey
ALTER TABLE "google_calendar_conexiones" ADD CONSTRAINT "google_calendar_conexiones_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "google_calendar_eventos" ADD CONSTRAINT "google_calendar_eventos_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
