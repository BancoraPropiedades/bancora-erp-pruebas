-- Cumpleaños de los contactos y saludo propio de cada usuario (2026-11-18).
ALTER TABLE "contactos"
  ADD COLUMN "nacimiento_dia" SMALLINT,
  ADD COLUMN "nacimiento_mes" SMALLINT,
  ADD COLUMN "nacimiento_anio" SMALLINT;

ALTER TABLE "usuarios" ADD COLUMN "saludo_cumpleanos" TEXT;
