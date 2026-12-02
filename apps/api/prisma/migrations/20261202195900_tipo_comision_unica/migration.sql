-- Comisión de cobro único (2026-12-02). Va sola en su migración: Postgres no
-- deja usar un valor nuevo de enum en la misma transacción en que se agrega,
-- y la siguiente migración (cobros_programados) ya lo usa en un CHECK.
ALTER TYPE "tipo_comision" ADD VALUE IF NOT EXISTS 'UNICA' BEFORE 'NINGUNA';
