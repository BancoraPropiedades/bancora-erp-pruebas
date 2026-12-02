'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { apiGet, apiPost } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import type { AumentoProximo, ResumenIndices } from '@/shared/lib/api/types';
import { formatDia, formatFechaHora, formatMonto } from '@/shared/lib/format';
import { BarChartIcon } from '@/shared/lib/icons';
import {
  Badge,
  Button,
  Card,
  DataTable,
  dataTable,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  EmptyState,
} from '@/shared/ui';
import { ConfirmarAumentoDialog, textoFrecuencia } from '../[id]/AumentosAlquiler';
import styles from './aumentos.module.css';

const VENTANAS = [
  { dias: 45, etiqueta: 'Próximos 45 días' },
  { dias: 120, etiqueta: 'Próximos 4 meses' },
  { dias: 400, etiqueta: 'Todo el año' },
] as const;

const direccion = (a: AumentoProximo) =>
  `${a.propiedad.direccionCalle} ${a.propiedad.direccionAltura}${a.propiedad.direccionUnidad ? `, ${a.propiedad.direccionUnidad}` : ''}`;

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const mes = (iso: string) => `${MESES[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
const numero = (v: string | number, dec = 2) =>
  Number(v).toLocaleString('es-AR', { minimumFractionDigits: dec, maximumFractionDigits: dec });

/**
 * Aumentos de alquiler (2026-12-02, pedido del usuario): qué alquileres
 * aumentan pronto, cuánto da cada uno con el índice pactado y el botón para
 * confirmarlo. Abajo, los últimos valores del IPC y del ICL, que se traen
 * solos de INDEC y BCRA (administración puede forzarlo o cargar uno a mano).
 */
export default function AumentosPage() {
  const [dias, setDias] = useState<number>(45);
  const [aumentos, setAumentos] = useState<AumentoProximo[] | null>(null);
  const [confirmando, setConfirmando] = useState<AumentoProximo | null>(null);
  const [indices, setIndices] = useState<ResumenIndices | null>(null);

  const recargar = useCallback(() => {
    setAumentos(null);
    apiGet<AumentoProximo[]>(`/alquileres/aumentos?dias=${dias}`)
      .then(setAumentos)
      .catch(() => setAumentos([]));
  }, [dias]);
  const recargarIndices = useCallback(() => {
    apiGet<ResumenIndices>('/indices')
      .then(setIndices)
      .catch(() => setIndices(null));
  }, []);

  useEffect(() => {
    recargar();
  }, [recargar]);
  // Los índices después de la lista: la lista es la que dispara la consulta a las fuentes si hace falta.
  useEffect(() => {
    if (aumentos !== null) recargarIndices();
  }, [aumentos, recargarIndices]);

  return (
    <div>
      <div className={styles.header}>
        <div>
          <h1>Aumentos de alquiler</h1>
          <p className={styles.subtitle}>
            Calculados con el índice pactado en cada contrato. Revisá el monto y confirmalo: el
            anterior queda en el historial.
          </p>
        </div>
      </div>

      <nav className={styles.vistas} aria-label="Hasta cuándo">
        {VENTANAS.map((v) => (
          <button
            key={v.dias}
            type="button"
            className={clsx(styles.vista, dias === v.dias && styles.vistaActiva)}
            onClick={() => setDias(v.dias)}
          >
            {v.etiqueta}
          </button>
        ))}
      </nav>

      {aumentos === null ? null : aumentos.length === 0 ? (
        <EmptyState
          icon={BarChartIcon}
          title="No hay aumentos en este período"
          description="Los aumentos se programan al activar el alquiler o desde la pestaña Alquiler de la propiedad."
        />
      ) : (
        <DataTable minWidth={860}>
          <colgroup>
            <col style={{ width: '13%' }} />
            <col />
            <col style={{ width: '18%' }} />
            <col style={{ width: '14%' }} />
            <col style={{ width: '17%' }} />
            <col style={{ width: '12%' }} />
          </colgroup>
          <thead>
            <tr>
              <th>Aumenta</th>
              <th>Propiedad · inquilino</th>
              <th>Índice</th>
              <th className={dataTable.numerico}>Monto actual</th>
              <th className={dataTable.numerico}>Monto nuevo</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {aumentos.map((a) => {
              const p = a.propuesta;
              const moneda = a.condicion.moneda.codigo;
              return (
                <tr key={a.contratoId}>
                  <td>
                    {formatDia(a.fechaAjuste)}
                    {a.vencido && (
                      <>
                        {' '}
                        <Badge variant="warning">para confirmar</Badge>
                      </>
                    )}
                  </td>
                  <td>
                    <Link href={`/propiedades/${a.propiedad.id}?tab=alquiler`}>{direccion(a)}</Link>
                    <span className={dataTable.secundario}>{a.inquilinos.join(', ') || '—'}</span>
                  </td>
                  <td>
                    {a.condicion.indice?.codigo === 'porcentaje_fijo'
                      ? `+${numero(a.condicion.porcentaje ?? 0)} %`
                      : (a.condicion.indice?.etiqueta ?? '—')}
                    <span className={dataTable.secundario}>
                      {textoFrecuencia(a.condicion.frecuenciaMeses)}
                    </span>
                  </td>
                  <td className={dataTable.numerico}>{formatMonto(a.condicion.monto, moneda)}</td>
                  <td className={dataTable.numerico}>
                    {p.ok ? (
                      <>
                        <b>{formatMonto(p.montoNuevo, moneda)}</b>
                        <span className={dataTable.secundario}>
                          {p.variacionPct >= 0 ? '+' : ''}
                          {numero(p.variacionPct)} %
                        </span>
                      </>
                    ) : (
                      <span className={dataTable.secundario}>{p.motivo}</span>
                    )}
                  </td>
                  <td>
                    <Button
                      size="sm"
                      variant={a.vencido ? 'primary' : 'ghost'}
                      onClick={() => setConfirmando(a)}
                    >
                      Confirmar
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </DataTable>
      )}

      {indices && <PanelIndices indices={indices} onCambio={setIndices} />}

      {confirmando && (
        <ConfirmarAumentoDialog
          aumento={confirmando}
          onCerrar={() => setConfirmando(null)}
          onConfirmado={() => {
            setConfirmando(null);
            recargar();
          }}
        />
      )}
    </div>
  );
}

const FUENTE: Record<string, string> = {
  datos_gob_ar: 'INDEC',
  bcra: 'BCRA',
  manual: 'cargado a mano',
};

function PanelIndices({
  indices,
  onCambio,
}: {
  indices: ResumenIndices;
  onCambio: (r: ResumenIndices) => void;
}) {
  const { usuario } = useSession();
  const esAdministracion =
    usuario?.rolAcceso === 'administrador' || usuario?.rolAcceso === 'administracion_contable';
  const [actualizando, setActualizando] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const act = indices.actualizacion;

  async function actualizar() {
    setActualizando(true);
    setError(null);
    try {
      onCambio(await apiPost<ResumenIndices>('/indices/actualizar', {}));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar.');
    } finally {
      setActualizando(false);
    }
  }

  return (
    <section className={styles.indices}>
      <div className={styles.indicesCabecera}>
        <h2>Índices</h2>
        {esAdministracion && (
          <div className={styles.indicesAcciones}>
            <Button size="sm" variant="ghost" disabled={actualizando} onClick={actualizar}>
              {actualizando ? 'Consultando…' : 'Actualizar ahora'}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setCargando(true)}>
              Cargar a mano
            </Button>
          </div>
        )}
      </div>
      <p className={styles.subtitle}>
        Se traen solos todos los días de INDEC (IPC) y del BCRA (ICL).
        {act ? ` Última consulta: ${formatFechaHora(act.en)}.` : ''}
        {act?.ipc.error ? ` IPC: no respondió (${act.ipc.error}).` : ''}
        {act?.icl.error ? ` ICL: no respondió (${act.icl.error}).` : ''}
      </p>
      {error && <p className={styles.error}>{error}</p>}
      <div className={styles.indicesGrid}>
        <Card>
          <h3 className={styles.indiceTitulo}>IPC nacional (INDEC)</h3>
          {indices.ipc.ultimo ? (
            <>
              <p className={styles.indiceUltimo}>
                {mes(indices.ipc.ultimo.fecha)}: <b>{numero(indices.ipc.ultimo.valor, 2)}</b>
              </p>
              <ul className={styles.indiceLista}>
                {indices.ipc.valores.slice(0, 12).map((v, i, lista) => {
                  const previo = lista[i + 1];
                  const variacion = previo
                    ? (Number(v.valor) / Number(previo.valor) - 1) * 100
                    : null;
                  return (
                    <li key={v.id}>
                      <span>{mes(v.fecha)}</span>
                      <span>{variacion !== null ? `${numero(variacion, 1)} %` : ''}</span>
                      <span className={styles.fuente}>{FUENTE[v.fuente]}</span>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <p className={styles.subtitle}>Todavía sin valores.</p>
          )}
        </Card>
        <Card>
          <h3 className={styles.indiceTitulo}>ICL (BCRA)</h3>
          {indices.icl.ultimo ? (
            <>
              <p className={styles.indiceUltimo}>
                {formatDia(indices.icl.ultimo.fecha)}: <b>{numero(indices.icl.ultimo.valor, 2)}</b>
              </p>
              <ul className={styles.indiceLista}>
                {indices.icl.valores.map((v) => (
                  <li key={v.id}>
                    <span>{formatDia(v.fecha)}</span>
                    <span>{numero(v.valor, 2)}</span>
                    <span className={styles.fuente}>{FUENTE[v.fuente]}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className={styles.subtitle}>Todavía sin valores.</p>
          )}
        </Card>
      </div>
      {cargando && (
        <CargarIndiceDialog
          onCerrar={() => setCargando(false)}
          onCargado={() => {
            setCargando(false);
            apiGet<ResumenIndices>('/indices')
              .then(onCambio)
              .catch(() => undefined);
          }}
        />
      )}
    </section>
  );
}

function CargarIndiceDialog({
  onCerrar,
  onCargado,
}: {
  onCerrar: () => void;
  onCargado: () => void;
}) {
  const [indice, setIndice] = useState<'ipc' | 'icl'>('ipc');
  const [fecha, setFecha] = useState('');
  const [valor, setValor] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cargar() {
    setEnviando(true);
    setError(null);
    try {
      await apiPost('/indices', {
        indice,
        fecha: indice === 'ipc' ? `${fecha}-01` : fecha,
        valor: Number(valor),
      });
      onCargado();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent title="Cargar valor de un índice" size="sm">
        <DialogBody>
          <div className={styles.form}>
            <label>
              Índice
              <select
                value={indice}
                onChange={(e) => {
                  setIndice(e.target.value as 'ipc' | 'icl');
                  setFecha('');
                }}
              >
                <option value="ipc">IPC nacional (INDEC), nivel general base dic-2016</option>
                <option value="icl">ICL (BCRA)</option>
              </select>
            </label>
            <div className={styles.formGrid}>
              <label>
                {indice === 'ipc' ? 'Mes' : 'Día'}
                <input
                  type={indice === 'ipc' ? 'month' : 'date'}
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                />
              </label>
              <label>
                Valor
                <input
                  type="number"
                  min="0"
                  step="0.0001"
                  inputMode="decimal"
                  value={valor}
                  onChange={(e) => setValor(e.target.value)}
                />
              </label>
            </div>
            <p className={styles.subtitle}>Si ya había un valor para esa fecha, lo reemplaza.</p>
            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={onCerrar}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            disabled={!fecha || !(Number(valor) > 0) || enviando}
            onClick={cargar}
          >
            {enviando ? 'Cargando…' : 'Cargar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
