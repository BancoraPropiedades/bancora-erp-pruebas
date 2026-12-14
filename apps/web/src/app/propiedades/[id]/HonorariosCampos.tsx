'use client';

import type { ContratoHonorario } from '@/shared/lib/api/types';
import { formatDia, formatMonto } from '@/shared/lib/format';
import { Button } from '@/shared/ui';
import styles from './propiedad-detail.module.css';

/** Alguien que es parte del contrato, con su rol para saber a quién se le cobra. */
export interface ParteElegida {
  id: string;
  nombre: string;
  rol: string;
}

/** Comisión de la operación a cargo de una parte, tal como se carga en el formulario. */
export interface HonorarioFila {
  id?: string;
  contactoId: string;
  detalle: string;
  modo: 'MONTO' | 'PORCENTAJE';
  importe: string;
  porcentaje: string;
  base: string;
  moneda: string;
  cuotas: string;
  primerVencimiento: string;
  /** Con cuotas ya cobradas no se puede cambiar ni sacar. */
  bloqueado?: boolean;
}

const cuotasDe = (h: HonorarioFila) => Number(h.cuotas);

export const importeDe = (h: HonorarioFila) =>
  h.modo === 'MONTO'
    ? Number(h.importe) || 0
    : Math.round((Number(h.base) || 0) * (Number(h.porcentaje) || 0)) / 100;

export const honorarioCompleto = (h: HonorarioFila) =>
  !!h.contactoId &&
  importeDe(h) > 0 &&
  (h.modo === 'MONTO' || Number(h.porcentaje) <= 100) &&
  Number.isInteger(cuotasDe(h)) &&
  cuotasDe(h) >= 1 &&
  cuotasDe(h) <= 36 &&
  !!h.primerVencimiento;

export const honorariosParaApi = (filas: HonorarioFila[]) =>
  filas.map((h) => ({
    id: h.id,
    contactoId: h.contactoId,
    detalle: h.detalle.trim() || undefined,
    ...(h.modo === 'MONTO'
      ? { importe: Number(h.importe) }
      : { porcentaje: Number(h.porcentaje), base: Number(h.base) }),
    monedaCodigo: h.moneda,
    cuotas: cuotasDe(h),
    primerVencimiento: h.primerVencimiento,
  }));

export const honorariosDesde = (
  lista: ContratoHonorario[],
  cobros: { honorarioId?: string | null; estado: string }[],
): HonorarioFila[] =>
  lista.map((h) => ({
    id: h.id,
    contactoId: h.contactoId,
    detalle: h.detalle ?? '',
    modo: h.porcentaje ? 'PORCENTAJE' : 'MONTO',
    importe: String(Number(h.importe)),
    porcentaje: h.porcentaje ? String(Number(h.porcentaje)) : '',
    base: h.base ? String(Number(h.base)) : '',
    moneda: h.moneda.codigo,
    cuotas: String(h.cuotas),
    primerVencimiento: h.primerVencimiento.slice(0, 10),
    bloqueado: cobros.some((c) => c.honorarioId === h.id && c.estado === 'COBRADO'),
  }));

/** Mismo reparto que hace la API: cuotas mensuales iguales, el resto en la última. */
function agendaDe(h: HonorarioFila) {
  const [anio = 0, mes = 1, dia = 1] = h.primerVencimiento.split('-').map(Number);
  const n = cuotasDe(h);
  const centavos = Math.round(importeDe(h) * 100);
  const base = Math.floor(centavos / n);
  return Array.from({ length: n }, (_, i) => {
    const ultimoDia = new Date(Date.UTC(anio, mes + i, 0)).getUTCDate();
    return {
      vence: new Date(Date.UTC(anio, mes - 1 + i, Math.min(dia, ultimoDia))).toISOString(),
      importe: (i === n - 1 ? centavos - base * (n - 1) : base) / 100,
    };
  });
}

/**
 * Comisión de la operación (2026-12-14, pedido del usuario): a cada parte se
 * le puede cobrar lo suyo, por monto o porcentaje, en un pago o en cuotas.
 * Cada cuota queda en "Por cobrar" de Tesorería. Es aparte de los honorarios
 * de administración, que se descuentan todos los meses en la liquidación.
 */
export function HonorariosCampos({
  value,
  onChange,
  personas,
  vencimientoSugerido,
  monedaSugerida,
}: {
  value: HonorarioFila[];
  onChange: (filas: HonorarioFila[]) => void;
  personas: ParteElegida[];
  vencimientoSugerido: string;
  monedaSugerida: string;
}) {
  const cambiar = (i: number, cambio: Partial<HonorarioFila>) =>
    onChange(value.map((h, j) => (j === i ? { ...h, ...cambio } : h)));

  return (
    <div className={styles.formSection}>
      <span className={styles.formSectionTitle}>Comisión de la operación (opcional)</span>
      <p className={styles.ayudaSuave}>
        Lo que se cobra por cerrar el contrato, a una o a las dos partes. Cada cuota aparece en Por
        cobrar.
      </p>
      {value.map((h, i) => {
        const persona = personas.find((p) => p.id === h.contactoId);
        const nombre = persona ? `${persona.nombre} (${persona.rol})` : 'Persona elegida';
        return (
          <div key={h.id ?? `nuevo-${i}`} className={styles.depositoFila}>
            <div className={styles.depositoCabecera}>
              <b>Paga {nombre}</b>
              {!h.bloqueado && (
                <button
                  type="button"
                  className={styles.parteQuitar}
                  aria-label={`Sacar la comisión de ${nombre}`}
                  onClick={() => onChange(value.filter((_, j) => j !== i))}
                >
                  ×
                </button>
              )}
            </div>
            {h.bloqueado && (
              <p className={styles.ayudaSuave}>Ya tiene cuotas cobradas: no se puede cambiar.</p>
            )}
            <fieldset className={styles.honorarioCampos} disabled={h.bloqueado}>
              <div className={styles.formGrid}>
                <label>
                  Se calcula como
                  <select
                    value={h.modo}
                    onChange={(e) => cambiar(i, { modo: e.target.value as HonorarioFila['modo'] })}
                  >
                    <option value="MONTO">Monto fijo</option>
                    <option value="PORCENTAJE">Porcentaje</option>
                  </select>
                </label>
                {h.modo === 'PORCENTAJE' && (
                  <label>
                    Porcentaje
                    <input
                      type="number"
                      min="0.01"
                      max="100"
                      step="0.01"
                      inputMode="decimal"
                      value={h.porcentaje}
                      onChange={(e) => cambiar(i, { porcentaje: e.target.value })}
                    />
                  </label>
                )}
                <label>
                  {h.modo === 'MONTO' ? 'Monto total' : 'Sobre (total del contrato o precio)'}
                  <span className={styles.montoMoneda}>
                    <select
                      value={h.moneda}
                      onChange={(e) => cambiar(i, { moneda: e.target.value })}
                      aria-label="Moneda"
                    >
                      <option value="ARS">ARS</option>
                      <option value="USD">USD</option>
                    </select>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      inputMode="decimal"
                      value={h.modo === 'MONTO' ? h.importe : h.base}
                      onChange={(e) =>
                        cambiar(
                          i,
                          h.modo === 'MONTO' ? { importe: e.target.value } : { base: e.target.value },
                        )
                      }
                    />
                  </span>
                </label>
                <label>
                  Cuotas (1 = pago único)
                  <input
                    type="number"
                    min="1"
                    max="36"
                    step="1"
                    inputMode="numeric"
                    value={h.cuotas}
                    onChange={(e) => cambiar(i, { cuotas: e.target.value })}
                  />
                </label>
                <label>
                  {cuotasDe(h) > 1 ? 'Primer vencimiento' : 'Vence'}
                  <input
                    type="date"
                    value={h.primerVencimiento}
                    onChange={(e) => cambiar(i, { primerVencimiento: e.target.value })}
                  />
                </label>
                <label>
                  Detalle (opcional)
                  <input
                    value={h.detalle}
                    maxLength={200}
                    onChange={(e) => cambiar(i, { detalle: e.target.value })}
                  />
                </label>
              </div>
            </fieldset>
            {honorarioCompleto(h) && (
              <p className={styles.ayudaSuave}>
                Total {formatMonto(importeDe(h), h.moneda)}
                {cuotasDe(h) > 1 &&
                  `: ${agendaDe(h)
                    .map((c) => `${formatMonto(c.importe, h.moneda)} el ${formatDia(c.vence)}`)
                    .join(' · ')}`}
              </p>
            )}
          </div>
        );
      })}
      <div className={styles.caracteristicas}>
        {personas.map((p) => (
          <Button
            key={`${p.rol}-${p.id}`}
            size="sm"
            variant="ghost"
            onClick={() =>
              onChange([
                ...value,
                {
                  contactoId: p.id,
                  detalle: '',
                  modo: 'MONTO',
                  importe: '',
                  porcentaje: '',
                  base: '',
                  moneda: monedaSugerida,
                  cuotas: '1',
                  primerVencimiento: vencimientoSugerido,
                },
              ])
            }
          >
            + Cobrarle a {p.nombre} ({p.rol})
          </Button>
        ))}
        {personas.length === 0 && (
          <span className={styles.ayudaSuave}>Primero elegí a alguna de las partes.</span>
        )}
      </div>
    </div>
  );
}

export type Custodia = 'PROPIETARIO' | 'INMOBILIARIA' | 'OTRO';

export const CUSTODIAS: Record<Custodia, string> = {
  PROPIETARIO: 'El propietario',
  INMOBILIARIA: 'La inmobiliaria',
  OTRO: 'Otro',
};

/** Quién guarda el depósito en garantía (2026-12-14). */
export function CustodiaCampos({
  custodia,
  nota,
  onChange,
}: {
  custodia: Custodia | '';
  nota: string;
  onChange: (custodia: Custodia | '', nota: string) => void;
}) {
  return (
    <div className={styles.formGrid}>
      <label>
        Quién guarda el depósito
        <select value={custodia} onChange={(e) => onChange(e.target.value as Custodia | '', nota)}>
          <option value="">Sin definir</option>
          {Object.entries(CUSTODIAS).map(([codigo, etiqueta]) => (
            <option key={codigo} value={codigo}>
              {etiqueta}
            </option>
          ))}
        </select>
      </label>
      <label>
        {custodia === 'OTRO' ? 'Quién y dónde' : 'Nota sobre el depósito (opcional)'}
        <input value={nota} maxLength={300} onChange={(e) => onChange(custodia, e.target.value)} />
      </label>
    </div>
  );
}
