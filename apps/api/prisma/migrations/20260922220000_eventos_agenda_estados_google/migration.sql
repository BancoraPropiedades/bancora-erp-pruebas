-- Estados de Evento de Agenda alineados con Google Calendar (2026-09-22).
-- PLANIFICADO se RENOMBRA (no se recrea el enum) para conservar todas las filas.
ALTER TYPE "estado_evento_agenda" RENAME VALUE 'PLANIFICADO' TO 'CONFIRMADO';
ALTER TYPE "estado_evento_agenda" ADD VALUE 'TENTATIVO' BEFORE 'REALIZADO';
ALTER TYPE "estado_evento_agenda" ADD VALUE 'CANCELADO' BEFORE 'REALIZADO';

ALTER TABLE "eventos_agenda" ALTER COLUMN "estado" SET DEFAULT 'CONFIRMADO';
