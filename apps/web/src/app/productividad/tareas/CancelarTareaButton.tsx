'use client';

import { useState } from 'react';
import { Button, Dialog, DialogBody, DialogContent, DialogFooter, DialogTrigger, IconButton } from '@/shared/ui';
import { XCircleIcon } from '@/shared/lib/icons';

/**
 * Cancelar una Tarea es terminal (no se reabre), así que el ícono de la fila
 * pide confirmación antes (2026-10-07, rediseño de la tabla).
 */
export function CancelarTareaButton({ titulo, onConfirmar }: { titulo: string; onConfirmar: () => void }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <IconButton size="sm" tone="danger" label="Cancelar tarea">
          <XCircleIcon />
        </IconButton>
      </DialogTrigger>
      <DialogContent title="Cancelar tarea" size="sm">
        <DialogBody>
          <p>
            ¿Cancelar <strong>{titulo}</strong>? Queda en el historial, pero no se puede volver a abrir.
          </p>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Volver
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              setAbierto(false);
              onConfirmar();
            }}
          >
            Cancelar tarea
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
