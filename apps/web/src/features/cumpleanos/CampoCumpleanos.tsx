'use client';

import { MESES } from '@/shared/lib/cumpleanos';
import styles from './cumpleanos.module.css';

export interface ValorCumpleanos {
  dia: string;
  mes: string;
  anio: string;
}

export const cumpleanosVacio: ValorCumpleanos = { dia: '', mes: '', anio: '' };

export const cumpleanosDesde = (c: {
  nacimientoDia?: number | null;
  nacimientoMes?: number | null;
  nacimientoAnio?: number | null;
}): ValorCumpleanos => ({
  dia: c.nacimientoDia?.toString() ?? '',
  mes: c.nacimientoMes?.toString() ?? '',
  anio: c.nacimientoAnio?.toString() ?? '',
});

/** Para la API: los tres juntos; vacío = sin cumpleaños (`null`). */
export const cumpleanosParaApi = (v: ValorCumpleanos) => ({
  nacimientoDia: v.dia ? Number(v.dia) : null,
  nacimientoMes: v.mes ? Number(v.mes) : null,
  nacimientoAnio: v.anio ? Number(v.anio) : null,
});

/** Día + mes (+ año opcional) del cumpleaños de un contacto. */
export function CampoCumpleanos({
  value,
  onChange,
}: {
  value: ValorCumpleanos;
  onChange: (v: ValorCumpleanos) => void;
}) {
  return (
    <fieldset className={styles.campo}>
      <legend>Cumpleaños</legend>
      <div className={styles.fila}>
        <select
          aria-label="Día"
          value={value.dia}
          onChange={(e) => onChange({ ...value, dia: e.target.value })}
        >
          <option value="">Día</option>
          {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        <select
          aria-label="Mes"
          value={value.mes}
          onChange={(e) => onChange({ ...value, mes: e.target.value })}
        >
          <option value="">Mes</option>
          {MESES.map((m, i) => (
            <option key={m} value={i + 1}>
              {m}
            </option>
          ))}
        </select>
        <input
          aria-label="Año (opcional)"
          type="number"
          inputMode="numeric"
          min={1900}
          max={new Date().getFullYear()}
          placeholder="Año (opcional)"
          value={value.anio}
          onChange={(e) => onChange({ ...value, anio: e.target.value })}
        />
      </div>
    </fieldset>
  );
}
