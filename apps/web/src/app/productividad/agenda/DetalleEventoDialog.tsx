'use client';

import clsx from 'clsx';
import { useState } from 'react';
import type { EstadoEventoAgendaCambiable, EventoAgenda } from '@/shared/lib/api/types';
import { formatFechaHora } from '@/shared/lib/format';
import { Badge, Button, Dialog, DialogBody, DialogContent, DialogFooter } from '@/shared/ui';
import { formatHora, partesArgentina } from './calendario-utils';
import { ETIQUETA_ESTADO, esVigente, VARIANTE_ESTADO } from './estados';
import styles from './agenda.module.css';

interface DetalleEventoDialogProps {
  evento: EventoAgenda | null;
  onClose: () => void;
  onCambiarEstado: (id: string, estado: EstadoEventoAgendaCambiable) => Promise<void>;
  onReprogramar: (id: string, nuevaFechaHora: string) => Promise<void>;
}

/** Detalle de un Evento de Agenda desde el calendario, con las mismas acciones que la vista Lista. */
export function DetalleEventoDialog({ evento, onClose, onCambiarEstado, onReprogramar }: DetalleEventoDialogProps) {
  const [reprogramando, setReprogramando] = useState(false);
  const [nuevaFechaHora, setNuevaFechaHora] = useState('');
  const [enviando, setEnviando] = useState(false);

  const cerrar = () => {
    setReprogramando(false);
    setNuevaFechaHora('');
    onClose();
  };

  async function ejecutar(accion: () => Promise<void>) {
    setEnviando(true);
    try {
      await accion();
      cerrar();
    } finally {
      setEnviando(false);
    }
  }

  if (!evento) return null;
  const inicio = partesArgentina(evento.fechaHora);
  const fin = inicio.minutos + (evento.duracionMinutos ?? 60);
  const vigente = esVigente(evento.estado);

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && cerrar()}>
      <DialogContent title={evento.titulo}>
        <DialogBody>
          <dl className={styles.detalle}>
            <dt>Tipo</dt>
            <dd>
              <span className={clsx(styles.detalleTipo, styles[`tipo_${evento.tipoEvento.codigo}`] ?? styles.tipo_otro)}>
                <span className={styles.leyendaPunto} />
                {evento.tipoEvento.etiqueta}
              </span>
            </dd>
            <dt>Cuándo</dt>
            <dd>
              {formatFechaHora(evento.fechaHora).split(',')[0]} · {formatHora(inicio.minutos)} – {formatHora(Math.min(fin, 24 * 60))}
            </dd>
            <dt>Estado</dt>
            <dd>
              <Badge variant={VARIANTE_ESTADO[evento.estado]}>{ETIQUETA_ESTADO[evento.estado]}</Badge>
            </dd>
            <dt>Responsable</dt>
            <dd>{evento.agenteAsignado.nombreCompleto}</dd>
            {evento.contacto && (
              <>
                <dt>Contacto</dt>
                <dd>{evento.contacto.nombreCompleto}</dd>
              </>
            )}
            {evento.propiedad && (
              <>
                <dt>Propiedad</dt>
                <dd>
                  {evento.propiedad.direccionCalle} {evento.propiedad.direccionAltura}
                </dd>
              </>
            )}
            {evento.descripcion && (
              <>
                <dt>Notas</dt>
                <dd>{evento.descripcion}</dd>
              </>
            )}
            {evento.resultadoNotas && (
              <>
                <dt>Resultado</dt>
                <dd>{evento.resultadoNotas}</dd>
              </>
            )}
            {evento.origenGoogle && (
              <>
                <dt>Origen</dt>
                <dd>Creado en Google Calendar</dd>
              </>
            )}
          </dl>

          {vigente && reprogramando && (
            <div className={styles.reprogramar}>
              <input type="datetime-local" value={nuevaFechaHora} onChange={(e) => setNuevaFechaHora(e.target.value)} />
              <Button
                size="sm"
                variant="primary"
                disabled={!nuevaFechaHora || enviando}
                onClick={() => ejecutar(() => onReprogramar(evento.id, nuevaFechaHora))}
              >
                Confirmar
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setReprogramando(false)}>
                Cancelar
              </Button>
            </div>
          )}
        </DialogBody>
        <DialogFooter>
          {vigente && !reprogramando ? (
            <>
              <Button variant="ghost" disabled={enviando} onClick={() => ejecutar(() => onCambiarEstado(evento.id, 'CANCELADO'))}>
                Cancelar evento
              </Button>
              <Button
                variant="ghost"
                disabled={enviando}
                onClick={() => ejecutar(() => onCambiarEstado(evento.id, evento.estado === 'TENTATIVO' ? 'CONFIRMADO' : 'TENTATIVO'))}
              >
                {evento.estado === 'TENTATIVO' ? 'Confirmar' : 'Marcar tentativo'}
              </Button>
              <Button variant="ghost" disabled={enviando} onClick={() => setReprogramando(true)}>
                Reprogramar
              </Button>
              <Button variant="ghost" disabled={enviando} onClick={() => ejecutar(() => onCambiarEstado(evento.id, 'NO_REALIZADO'))}>
                No realizado
              </Button>
              <Button variant="primary" disabled={enviando} onClick={() => ejecutar(() => onCambiarEstado(evento.id, 'REALIZADO'))}>
                Realizado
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
