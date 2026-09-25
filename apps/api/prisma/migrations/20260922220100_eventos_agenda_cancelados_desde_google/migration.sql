-- Antes de alinear estados, un evento borrado en Google quedaba como
-- NO_REALIZADO con esta nota. Ahora eso es CANCELADO (lo que Google llama `cancelled`).
UPDATE "eventos_agenda"
SET "estado" = 'CANCELADO', "resultado_notas" = 'Cancelado desde Google Calendar'
WHERE "estado" = 'NO_REALIZADO' AND "resultado_notas" = 'Eliminado desde Google Calendar';
