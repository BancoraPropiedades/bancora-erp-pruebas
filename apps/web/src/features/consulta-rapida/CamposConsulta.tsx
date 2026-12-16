'use client';

import clsx from 'clsx';
import { useEffect, useMemo, useState } from 'react';
import { apiGet, apiPost } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import { useUsuarios } from '@/shared/lib/api/useUsuarios';
import type { CatalogoValor, ConsultaExtraida, Oferta } from '@/shared/lib/api/types';
import { formatMonto, hoyISOArgentina } from '@/shared/lib/format';
import { Button } from '@/shared/ui';
import { infoTipoOperacion, TIPOS_OPERACION, type TipoOperacion } from '@/shared/lib/consultas';
import styles from './ConsultaRapida.module.css';

export type Operacion = TipoOperacion;

/** Lo que busca, tal como se va cargando (todo texto: se guarda como borrador). */
export interface BorradorConsulta {
  operacion: Operacion | null;
  ofertaId: string;
  presupuesto: string;
  moneda: string;
  zona: string;
  origenCodigo: string;
  agenteId: string;
  detalle: string;
  crearTarea: boolean;
}

export const consultaVacia = (agenteId = ''): BorradorConsulta => ({
  operacion: null,
  ofertaId: '',
  presupuesto: '',
  moneda: 'USD',
  zona: '',
  origenCodigo: '',
  agenteId,
  detalle: '',
  // Rediseño 2026-12: por defecto queda la tarea "Responder" para hoy.
  crearTarea: true,
});

/** Todavía no se cargó nada de la consulta (el agente y la moneda no cuentan). */
export const esConsultaVacia = (b: BorradorConsulta) =>
  !b.operacion &&
  !b.ofertaId &&
  !b.presupuesto &&
  !b.zona.trim() &&
  !b.origenCodigo &&
  !b.detalle.trim();

/** Cuerpo para `POST /consultas` (o `/consultas/rapida`), sin el contacto. */
export function consultaParaApi(b: BorradorConsulta) {
  return {
    operacionBuscadaCodigo: b.operacion ?? undefined,
    ofertaId: infoTipoOperacion(b.operacion)?.captacion ? undefined : b.ofertaId || undefined,
    presupuestoMonto: b.presupuesto ? Number(b.presupuesto) : undefined,
    presupuestoMonedaCodigo: b.presupuesto ? b.moneda : undefined,
    ubicacionBuscada: b.zona.trim() || undefined,
    origenCodigo: b.origenCodigo || undefined,
    agenteAsignadoId: b.agenteId || undefined,
    observaciones: b.detalle.trim() || undefined,
  };
}

/** La tarea "Responder a X" para hoy, si se pidió. No frena el alta si falla. */
export async function crearTareaResponder(
  b: BorradorConsulta,
  contactoId: string,
  nombre: string,
  usuarioId?: string,
) {
  if (!b.crearTarea) return;
  await apiPost('/tareas', {
    titulo: `Responder a ${nombre}`,
    descripcion: b.detalle.trim() || undefined,
    prioridad: 'ALTA',
    asignadoAId: b.agenteId || usuarioId,
    fechaVencimiento: hoyISOArgentina(),
    contactoId,
  }).catch(() => undefined);
}

const direccionDeOferta = (o: Oferta) =>
  o.propiedad
    ? `${o.propiedad.direccionCalle} ${o.propiedad.direccionAltura}${o.propiedad.direccionUnidad ? `, ${o.propiedad.direccionUnidad}` : ''}`
    : (o.codigoReferencia ?? 'Propiedad');

/**
 * Qué busca la persona (2026-11-18): se usa en la consulta en caliente y en
 * el alta de un contacto nuevo. Ordenado como suele ir la charla: comprar o
 * alquilar, por qué propiedad pregunta, presupuesto y zona, lo que cuenta.
 */
export function CamposConsulta({
  value,
  onChange,
  nombre,
}: {
  value: BorradorConsulta;
  onChange: (v: BorradorConsulta) => void;
  /** Para el texto de la tarea "Responder a…". */
  nombre: string;
}) {
  const { usuario } = useSession();
  const { usuarios } = useUsuarios();
  const [ofertas, setOfertas] = useState<Oferta[]>([]);
  const [origenes, setOrigenes] = useState<CatalogoValor[]>([]);
  const [extrayendo, setExtrayendo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof BorradorConsulta>(campo: K, v: BorradorConsulta[K]) =>
    onChange({ ...value, [campo]: v });

  useEffect(() => {
    apiGet<Oferta[]>('/ofertas?soloVigentes=true')
      .then(setOfertas)
      .catch(() => setOfertas([]));
    apiGet<CatalogoValor[]>('/catalogos/origen_lead')
      .then(setOrigenes)
      .catch(() => setOrigenes([]));
  }, []);

  const tipo = infoTipoOperacion(value.operacion);
  const captacion = tipo?.captacion ?? false;

  // Alquileres suelen ser en pesos; compra y venta, en dólares.
  const elegirOperacion = (op: Operacion) =>
    onChange({
      ...value,
      operacion: op,
      moneda: infoTipoOperacion(op)?.moneda ?? value.moneda,
      ofertaId:
        infoTipoOperacion(op)?.ofertaOperacion === tipo?.ofertaOperacion ? value.ofertaId : '',
    });

  const ofertasDeLaOperacion = useMemo(
    () =>
      ofertas.filter((o) => !tipo?.ofertaOperacion || o.operacion.codigo === tipo.ofertaOperacion),
    [ofertas, tipo?.ofertaOperacion],
  );

  async function completarConIA() {
    if (!value.detalle.trim()) return;
    setExtrayendo(true);
    setError(null);
    try {
      const s = await apiPost<ConsultaExtraida>('/consultas/extraer', { detalle: value.detalle });
      const operacion = infoTipoOperacion(s.operacionBuscadaCodigo)?.codigo ?? value.operacion;
      onChange({
        ...value,
        operacion,
        moneda: s.presupuestoMonedaCodigo ?? infoTipoOperacion(operacion)?.moneda ?? value.moneda,
        zona: s.ubicacionBuscada ?? value.zona,
        presupuesto: s.presupuestoMonto !== null ? String(s.presupuestoMonto) : value.presupuesto,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo completar con IA.');
    } finally {
      setExtrayendo(false);
    }
  }

  return (
    <>
      <fieldset className={styles.grupo}>
        <legend>¿Qué quiere hacer?</legend>
        <div className={styles.tipos} role="radiogroup" aria-label="Tipo de operación">
          {TIPOS_OPERACION.map((t) => (
            <button
              key={t.codigo}
              type="button"
              role="radio"
              aria-checked={value.operacion === t.codigo}
              className={clsx(
                styles.segmento,
                t.captacion && styles.segmentoCaptacion,
                value.operacion === t.codigo && styles.segmentoActivo,
              )}
              onClick={() => elegirOperacion(t.codigo)}
            >
              {t.boton}
            </button>
          ))}
        </div>
        {!captacion && (
          <label>
            Propiedad por la que preguntó (opcional)
            <select value={value.ofertaId} onChange={(e) => set('ofertaId', e.target.value)}>
              <option value="">Ninguna en particular</option>
              {ofertasDeLaOperacion.map((o) => (
                <option key={o.id} value={o.id}>
                  {direccionDeOferta(o)} · {o.operacion.etiqueta} ·{' '}
                  {formatMonto(o.precio, o.moneda.codigo)}
                  {o.codigoReferencia ? ` · ${o.codigoReferencia}` : ''}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className={styles.fila}>
          <label>
            {captacion ? 'Precio que pretende' : 'Presupuesto'}
            <span className={styles.monto}>
              <select
                value={value.moneda}
                onChange={(e) => set('moneda', e.target.value)}
                aria-label="Moneda"
              >
                <option value="USD">USD</option>
                <option value="ARS">ARS</option>
              </select>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={value.presupuesto}
                onChange={(e) => set('presupuesto', e.target.value)}
              />
            </span>
          </label>
          <label>
            {captacion ? 'Dirección o zona de su propiedad' : 'Zona'}
            <input
              value={value.zona}
              onChange={(e) => set('zona', e.target.value)}
              placeholder={captacion ? 'Mitre 450, Centro' : 'Centro, Melipal, Km 8…'}
            />
          </label>
        </div>
        <label>
          Qué va contando
          <textarea
            rows={4}
            value={value.detalle}
            onChange={(e) => set('detalle', e.target.value)}
            placeholder="Anotá mientras hablan: plazos, ambientes, mascotas, cómo prefiere que lo contacten…"
          />
        </label>
        <div>
          <Button
            variant="ghost"
            size="sm"
            disabled={!value.detalle.trim() || extrayendo}
            onClick={completarConIA}
          >
            {extrayendo ? 'Completando…' : 'Completar los datos con IA'}
          </Button>
        </div>
        <div className={styles.fila}>
          <label>
            De dónde vino
            <select
              value={value.origenCodigo}
              onChange={(e) => set('origenCodigo', e.target.value)}
            >
              <option value="">Sin indicar</option>
              {origenes.map((o) => (
                <option key={o.id} value={o.codigo}>
                  {o.etiqueta}
                </option>
              ))}
            </select>
          </label>
          <label>
            La sigue
            <select
              value={value.agenteId || usuario?.id || ''}
              onChange={(e) => set('agenteId', e.target.value)}
            >
              {usuarios.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.id === usuario?.id ? `${u.nombreCompleto} (yo)` : u.nombreCompleto}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={value.crearTarea}
            onChange={(e) => set('crearTarea', e.target.checked)}
          />
          Crear la tarea &quot;Responder a {nombre.trim() || 'esta persona'}&quot; para hoy
        </label>
        {error && <p className={styles.error}>{error}</p>}
      </fieldset>
    </>
  );
}
