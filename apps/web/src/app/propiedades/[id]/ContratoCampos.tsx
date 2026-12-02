'use client';

import clsx from 'clsx';
import { ContactoSelector } from '@/features/contacto-selector/ContactoSelector';
import { Button } from '@/shared/ui';
import styles from './propiedad-detail.module.css';

export type TipoComision = 'PORCENTAJE' | 'FIJA' | 'NINGUNA';

export interface Comision {
  tipo: TipoComision;
  porcentaje: string;
  monto: string;
  moneda: string;
}

export const comisionInicial: Comision = {
  tipo: 'PORCENTAJE',
  porcentaje: '8',
  monto: '',
  moneda: 'ARS',
};

/** Para la API (alta o edición de contrato). */
export function comisionParaApi(c: Comision) {
  if (c.tipo === 'PORCENTAJE')
    return { comisionTipo: c.tipo, comisionPorcentaje: Number(c.porcentaje) };
  if (c.tipo === 'FIJA')
    return { comisionTipo: c.tipo, comisionMonto: Number(c.monto), comisionMonedaCodigo: c.moneda };
  return { comisionTipo: c.tipo };
}

export const comisionCompleta = (c: Comision) =>
  c.tipo === 'NINGUNA' ||
  (c.tipo === 'PORCENTAJE' && Number(c.porcentaje) > 0 && Number(c.porcentaje) <= 100) ||
  (c.tipo === 'FIJA' && Number(c.monto) > 0);

const MODOS: { tipo: TipoComision; etiqueta: string }[] = [
  { tipo: 'PORCENTAJE', etiqueta: 'Porcentaje' },
  { tipo: 'FIJA', etiqueta: 'Suma fija por mes' },
  { tipo: 'NINGUNA', etiqueta: 'Sin comisión' },
];

/** Comisión de Bancora (2026-12-02): porcentaje, suma fija por mes de alquiler cobrado o sin comisión. */
export function ComisionCampos({
  value,
  onChange,
}: {
  value: Comision;
  onChange: (c: Comision) => void;
}) {
  return (
    <div className={styles.formSection}>
      <span className={styles.formSectionTitle}>Comisión de Bancora</span>
      <div className={styles.segmentos} role="radiogroup" aria-label="Tipo de comisión">
        {MODOS.map((m) => (
          <button
            key={m.tipo}
            type="button"
            role="radio"
            aria-checked={value.tipo === m.tipo}
            className={clsx(styles.segmento, value.tipo === m.tipo && styles.segmentoActivo)}
            onClick={() => onChange({ ...value, tipo: m.tipo })}
          >
            {m.etiqueta}
          </button>
        ))}
      </div>
      {value.tipo === 'PORCENTAJE' && (
        <label>
          Porcentaje sobre lo cobrado
          <input
            type="number"
            min="0.01"
            max="100"
            step="0.01"
            inputMode="decimal"
            value={value.porcentaje}
            onChange={(e) => onChange({ ...value, porcentaje: e.target.value })}
          />
        </label>
      )}
      {value.tipo === 'FIJA' && (
        <div className={styles.formGrid}>
          <label>
            Monto por cada mes de alquiler cobrado
            <input
              type="number"
              min="0.01"
              step="0.01"
              inputMode="decimal"
              value={value.monto}
              onChange={(e) => onChange({ ...value, monto: e.target.value })}
            />
          </label>
          <label>
            Moneda
            <select
              value={value.moneda}
              onChange={(e) => onChange({ ...value, moneda: e.target.value })}
            >
              <option value="ARS">Pesos</option>
              <option value="USD">Dólares</option>
            </select>
          </label>
        </div>
      )}
    </div>
  );
}

/**
 * Varias personas para un mismo rol (inquilinos, garantes, compradores),
 * con "+ Agregar" y ✕ para sacar (2026-12-02: co-locatarios y varios garantes).
 */
export function PartesLista({
  titulo,
  value,
  onChange,
  excluirIds,
  textoAgregar,
  minimo = 0,
}: {
  titulo: string;
  value: string[];
  onChange: (ids: string[]) => void;
  excluirIds: string[];
  textoAgregar: string;
  /** Cuántos tiene que haber como mínimo (los primeros no se pueden sacar). */
  minimo?: number;
}) {
  const filas =
    value.length < Math.max(minimo, 1)
      ? [...value, ...Array<string>(Math.max(minimo, 1) - value.length).fill('')]
      : value;
  return (
    <div className={styles.formSection}>
      <span className={styles.formSectionTitle}>{titulo}</span>
      {filas.map((id, i) => (
        <div key={i} className={styles.parteFila}>
          <ContactoSelector
            value={id}
            onChange={(nuevo) => {
              const lista = [...filas];
              lista[i] = nuevo;
              onChange(lista);
            }}
            excluirIds={[...excluirIds, ...filas.filter((_, j) => j !== i && filas[j])]}
            textoQuitar="Cambiar"
          />
          {i >= minimo && (
            <button
              type="button"
              className={styles.parteQuitar}
              aria-label="Sacar"
              onClick={() => onChange(filas.filter((_, j) => j !== i))}
            >
              ×
            </button>
          )}
        </div>
      ))}
      <div>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => onChange([...filas, ''])}
          disabled={filas.some((x) => !x)}
        >
          + {textoAgregar}
        </Button>
      </div>
    </div>
  );
}
