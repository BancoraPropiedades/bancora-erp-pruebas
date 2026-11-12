'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { EstadoTarea, Tarea } from '@/shared/lib/api/types';
import { formatDia } from '@/shared/lib/format';
import { textoRecordatorio } from '../tareas/tarea-utils';
import { Badge, Button, Dialog, DialogBody, DialogContent, DialogFooter } from '@/shared/ui';
import styles from './agenda.module.css';

const ETIQUETA_ESTADO: Record<EstadoTarea, string> = {
  PENDIENTE: 'Pendiente',
  EN_PROGRESO: 'En progreso',
  COMPLETADA: 'Completada',
  CANCELADA: 'Cancelada',
};
const ETIQUETA_PRIORIDAD = { BAJA: 'Baja', MEDIA: 'Media', ALTA: 'Alta' } as const;

interface DetalleTareaDialogProps {
  tarea: Tarea | null;
  /** Administrador o agente asignado — mismo criterio que la API (`domain/tarea-permisos.ts`). */
  puedeAvanzar: boolean;
  onClose: () => void;
  onCambiarEstado: (id: string, estado: EstadoTarea) => Promise<void>;
}

/** Detalle de una Tarea desde el calendario de la Agenda; la edición completa vive en /productividad/tareas. */
export function DetalleTareaDialog({
  tarea,
  puedeAvanzar,
  onClose,
  onCambiarEstado,
}: DetalleTareaDialogProps) {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cerrar = () => {
    setError(null);
    onClose();
  };

  async function cambiar(estado: EstadoTarea) {
    if (!tarea) return;
    setEnviando(true);
    setError(null);
    try {
      await onCambiarEstado(tarea.id, estado);
      cerrar();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cambiar el estado de la Tarea.');
    } finally {
      setEnviando(false);
    }
  }

  if (!tarea) return null;
  const abierta = tarea.estado === 'PENDIENTE' || tarea.estado === 'EN_PROGRESO';

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && cerrar()}>
      <DialogContent title={tarea.titulo}>
        <DialogBody>
          <dl className={styles.detalle}>
            <dt>Tipo</dt>
            <dd>Tarea</dd>
            <dt>Vence</dt>
            <dd>{formatDia(tarea.fechaVencimiento)}</dd>
            {tarea.recordatorioAt && (
              <>
                <dt>Recordatorio</dt>
                <dd>{textoRecordatorio(tarea.recordatorioAt)}</dd>
              </>
            )}
            <dt>Estado</dt>
            <dd>
              <Badge
                variant={
                  tarea.estado === 'COMPLETADA'
                    ? 'success'
                    : tarea.estado === 'EN_PROGRESO'
                      ? 'info'
                      : 'neutral'
                }
              >
                {ETIQUETA_ESTADO[tarea.estado]}
              </Badge>
            </dd>
            <dt>Prioridad</dt>
            <dd>{ETIQUETA_PRIORIDAD[tarea.prioridad]}</dd>
            <dt>Responsable</dt>
            <dd>{tarea.asignadoA.nombreCompleto}</dd>
            {tarea.descripcion && (
              <>
                <dt>Notas</dt>
                <dd>{tarea.descripcion}</dd>
              </>
            )}
          </dl>
          {error && <p className={styles.errorDetalle}>{error}</p>}
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" asChild>
            <Link href="/productividad/tareas">Ir a Tareas</Link>
          </Button>
          {abierta && puedeAvanzar ? (
            <>
              {tarea.estado === 'PENDIENTE' && (
                <Button variant="ghost" disabled={enviando} onClick={() => cambiar('EN_PROGRESO')}>
                  Iniciar
                </Button>
              )}
              <Button variant="primary" disabled={enviando} onClick={() => cambiar('COMPLETADA')}>
                Completar
              </Button>
            </>
          ) : (
            <Button variant="ghost" onClick={cerrar}>
              Cerrar
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
