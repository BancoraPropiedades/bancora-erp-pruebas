'use client';

import { useEffect, useState } from 'react';
import { apiGet } from '@/shared/lib/api/client';
import { formatFechaHora } from '@/shared/lib/format';
import { Dialog, DialogBody, DialogContent, DialogTrigger } from '@/shared/ui';
import styles from './historial.module.css';

export type EntidadRevisada = 'PROPIEDAD_NOTA' | 'INTERACCION' | 'CONSULTA' | 'NOTA_PERSONAL';

interface Revision {
  id: string;
  campo: string;
  valorAnterior: string | null;
  editadoAt: string;
  editadoPor: { id: string; nombreCompleto: string };
}

const ETIQUETA_CAMPO: Record<string, string> = {
  texto: 'Texto',
  titulo: 'Título',
  contenido: 'Texto',
  items: 'Lista',
  resumen: 'Resumen',
  descripcion: 'Descripción',
  tipo: 'Tipo',
  fecha: 'Fecha',
};

/**
 * Versiones anteriores de un texto editado (2026-11-12, fase 5 del plan de
 * mejoras): cada edición guarda lo que había antes, con quién y cuándo, y
 * cualquiera del equipo lo puede ver. `formatear` traduce valores que no
 * son texto libre (un tipo, una fecha).
 */
export function HistorialVersiones({
  entidadTipo,
  entidadId,
  textoBoton = 'Editado · ver versiones',
  formatear,
  url,
}: {
  entidadTipo: EntidadRevisada;
  entidadId: string;
  textoBoton?: string;
  formatear?: (campo: string, valor: string) => string;
  /** Ruta propia de versiones: las notas personales tienen la suya, que solo responde a su autor. */
  url?: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const [revisiones, setRevisiones] = useState<Revision[] | null>(null);

  useEffect(() => {
    if (!abierto) return;
    setRevisiones(null);
    apiGet<Revision[]>(url ?? `/revisiones?entidadTipo=${entidadTipo}&entidadId=${entidadId}`)
      .then(setRevisiones)
      .catch(() => setRevisiones([]));
  }, [abierto, entidadTipo, entidadId, url]);

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <button type="button" className={styles.enlace}>
          {textoBoton}
        </button>
      </DialogTrigger>
      <DialogContent title="Versiones anteriores" size="sm">
        <DialogBody>
          {revisiones === null ? (
            <p className={styles.vacio}>Cargando…</p>
          ) : revisiones.length === 0 ? (
            <p className={styles.vacio}>Este texto no se editó nunca.</p>
          ) : (
            <ol className={styles.lista}>
              {revisiones.map((r) => (
                <li key={r.id}>
                  <p className={styles.meta}>
                    {ETIQUETA_CAMPO[r.campo] ?? r.campo} antes de la edición de{' '}
                    {r.editadoPor.nombreCompleto} · {formatFechaHora(r.editadoAt)}
                  </p>
                  <p className={styles.valor}>
                    {r.valorAnterior === null ? (
                      <em>(vacío)</em>
                    ) : formatear ? (
                      formatear(r.campo, r.valorAnterior)
                    ) : (
                      r.valorAnterior
                    )}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
