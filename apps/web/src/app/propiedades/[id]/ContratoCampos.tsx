'use client';

import clsx from 'clsx';
import { useEffect, useState } from 'react';
import { ContactoSelector } from '@/features/contacto-selector/ContactoSelector';
import { apiGet } from '@/shared/lib/api/client';
import type { CatalogoValor, CobroProgramado } from '@/shared/lib/api/types';
import { formatMonto } from '@/shared/lib/format';
import { Button } from '@/shared/ui';
import styles from './propiedad-detail.module.css';

export type TipoComision = 'PORCENTAJE' | 'FIJA' | 'UNICA' | 'NINGUNA';
export type PagadorComision = 'INQUILINO' | 'PROPIETARIO';

export interface Comision {
  tipo: TipoComision;
  porcentaje: string;
  monto: string;
  moneda: string;
  pagador: PagadorComision;
  /** Quiénes se quedan con la comisión y en qué parte (2026-12-10). */
  beneficiarios: Beneficiario[];
}

export interface Beneficiario {
  contactoId: string;
  porcentaje: string;
}

export const comisionInicial: Comision = {
  tipo: 'PORCENTAJE',
  porcentaje: '8',
  monto: '',
  moneda: 'ARS',
  pagador: 'INQUILINO',
  beneficiarios: [],
};

/** Reparte 100 % en partes iguales (dos decimales; el último absorbe el redondeo). */
function repartirIgual(lista: Beneficiario[]): Beneficiario[] {
  if (!lista.length) return lista;
  const base = Math.floor(10000 / lista.length);
  return lista.map((b, i) => ({
    ...b,
    porcentaje: String((i === lista.length - 1 ? 10000 - base * (lista.length - 1) : base) / 100),
  }));
}

const sumaPartes = (lista: Beneficiario[]) =>
  Math.round(lista.reduce((s, b) => s + (Number(b.porcentaje) || 0), 0) * 100) / 100;

/** Lista completa: todos con persona elegida y sumando 100 (o nadie). */
const beneficiariosCompletos = (lista: Beneficiario[]) =>
  !lista.length || (lista.every((b) => b.contactoId && Number(b.porcentaje) > 0) && sumaPartes(lista) === 100);

const beneficiariosParaApi = (lista: Beneficiario[]) =>
  lista.map((b) => ({ contactoId: b.contactoId, porcentaje: Number(b.porcentaje) }));

/** Para la API (alta o edición de contrato). */
export function comisionParaApi(c: Comision) {
  const comisionBeneficiarios = beneficiariosParaApi(c.beneficiarios);
  if (c.tipo === 'PORCENTAJE')
    return { comisionTipo: c.tipo, comisionPorcentaje: Number(c.porcentaje), comisionBeneficiarios };
  if (c.tipo === 'FIJA')
    return {
      comisionTipo: c.tipo,
      comisionMonto: Number(c.monto),
      comisionMonedaCodigo: c.moneda,
      comisionBeneficiarios,
    };
  if (c.tipo === 'UNICA')
    return {
      comisionTipo: c.tipo,
      comisionMonto: Number(c.monto),
      comisionMonedaCodigo: c.moneda,
      comisionPagador: c.pagador,
      comisionBeneficiarios,
    };
  return { comisionTipo: c.tipo };
}

export const comisionCompleta = (c: Comision) =>
  c.tipo === 'NINGUNA' ||
  (beneficiariosCompletos(c.beneficiarios) &&
    ((c.tipo === 'PORCENTAJE' && Number(c.porcentaje) > 0 && Number(c.porcentaje) <= 100) ||
      ((c.tipo === 'FIJA' || c.tipo === 'UNICA') && Number(c.monto) > 0)));

const MODOS: { tipo: TipoComision; etiqueta: string }[] = [
  { tipo: 'PORCENTAJE', etiqueta: 'Porcentaje' },
  { tipo: 'UNICA', etiqueta: 'Cobro único' },
  { tipo: 'FIJA', etiqueta: 'Suma fija por mes' },
  { tipo: 'NINGUNA', etiqueta: 'Sin comisión' },
];

/**
 * Comisión de Bancora (2026-12-02): porcentaje de lo cobrado, cobro único
 * (lo paga el inquilino o el propietario; va a "Por cobrar" en Tesorería),
 * suma fija por mes (poco común) o sin comisión.
 */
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
      {(value.tipo === 'FIJA' || value.tipo === 'UNICA') && (
        <div className={styles.formGrid}>
          <label>
            {value.tipo === 'UNICA'
              ? 'Monto (se cobra una sola vez, al firmar)'
              : 'Monto por cada mes de alquiler cobrado'}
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
      {value.tipo === 'UNICA' && (
        <label>
          La paga
          <select
            value={value.pagador}
            onChange={(e) => onChange({ ...value, pagador: e.target.value as PagadorComision })}
          >
            <option value="INQUILINO">El inquilino</option>
            <option value="PROPIETARIO">El propietario</option>
          </select>
        </label>
      )}
      {value.tipo !== 'NINGUNA' && (
        <BeneficiariosCampos
          value={value.beneficiarios}
          onChange={(beneficiarios) => onChange({ ...value, beneficiarios })}
        />
      )}
    </div>
  );
}

/**
 * Quién se queda con la comisión (2026-12-10, pedido del usuario): uno o
 * varios contactos con su parte. Al sumar o sacar a alguien se reparte en
 * partes iguales; después cada parte se puede corregir a mano.
 */
function BeneficiariosCampos({
  value,
  onChange,
}: {
  value: Beneficiario[];
  onChange: (lista: Beneficiario[]) => void;
}) {
  const suma = sumaPartes(value);
  const cambiar = (i: number, cambio: Partial<Beneficiario>) =>
    onChange(value.map((b, j) => (j === i ? { ...b, ...cambio } : b)));
  return (
    <div className={styles.beneficiarios}>
      <span className={styles.formSectionTitle}>Quién se queda con la comisión</span>
      {value.length === 0 && (
        <p className={styles.ayudaSuave}>
          Opcional: las personas (agentes, colegas) que se reparten la comisión, cada una con su parte.
        </p>
      )}
      {value.map((b, i) => (
        <div key={i} className={styles.beneficiarioFila}>
          <ContactoSelector
            value={b.contactoId}
            onChange={(contactoId) => cambiar(i, { contactoId })}
            excluirIds={value.filter((_, j) => j !== i && value[j]!.contactoId).map((x) => x.contactoId)}
            textoQuitar="Cambiar"
          />
          <span className={styles.parteComision}>
            <input
              type="number"
              min="0.01"
              max="100"
              step="0.01"
              inputMode="decimal"
              aria-label="Parte de la comisión (%)"
              value={b.porcentaje}
              onChange={(e) => cambiar(i, { porcentaje: e.target.value })}
            />
            %
          </span>
          <button
            type="button"
            className={styles.parteQuitar}
            aria-label="Sacar"
            onClick={() => onChange(repartirIgual(value.filter((_, j) => j !== i)))}
          >
            ×
          </button>
        </div>
      ))}
      {value.length > 0 && suma !== 100 && (
        <p className={styles.error}>
          Las partes suman {suma.toLocaleString('es-AR')} %: tienen que sumar 100 %.
        </p>
      )}
      <div>
        <Button
          size="sm"
          variant="ghost"
          disabled={value.some((b) => !b.contactoId) || value.length >= 10}
          onClick={() => onChange(repartirIgual([...value, { contactoId: '', porcentaje: '' }]))}
        >
          + Agregar persona
        </Button>
      </div>
    </div>
  );
}

/**
 * Varias personas para un mismo rol (inquilinos, garantes, compradores),
 * con "+ Agregar" y ✕ para sacar (2026-12-02: co-locatarios y varios garantes).
 * `onNombre` avisa el nombre de quien se elige (para el depósito por persona).
 */
export function PartesLista({
  titulo,
  value,
  onChange,
  excluirIds,
  textoAgregar,
  minimo = 0,
  onNombre,
}: {
  titulo: string;
  value: string[];
  onChange: (ids: string[]) => void;
  excluirIds: string[];
  textoAgregar: string;
  /** Cuántos tiene que haber como mínimo (los primeros no se pueden sacar). */
  minimo?: number;
  onNombre?: (id: string, nombre: string) => void;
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
            onChange={(nuevo, contacto) => {
              const lista = [...filas];
              lista[i] = nuevo;
              onChange(lista);
              if (nuevo && contacto) onNombre?.(nuevo, contacto.nombreCompleto);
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

/** Depósito en garantía de una persona, tal como se carga en el formulario. */
export interface DepositoFila {
  contactoId: string;
  importe: string;
  moneda: string;
  metodoPago: string;
  cuotas: string;
  primerVencimiento: string;
}

export const depositoVacio = (contactoId: string, primerVencimiento: string): DepositoFila => ({
  contactoId,
  importe: '',
  moneda: 'ARS',
  metodoPago: '',
  cuotas: '1',
  primerVencimiento,
});

export const depositosParaApi = (filas: DepositoFila[]) =>
  filas
    .filter((d) => d.contactoId && Number(d.importe) > 0)
    .map((d) => ({
      contactoId: d.contactoId,
      importe: Number(d.importe),
      monedaCodigo: d.moneda,
      metodoPagoCodigo: d.metodoPago || undefined,
      cuotas: Number(d.cuotas) || 1,
      primerVencimiento: d.primerVencimiento,
    }));

/** Lo programado de cada persona, para editar un contrato ya cargado (agrupa las cuotas que siguen vigentes). */
export function depositosDesde(cobros: CobroProgramado[]): DepositoFila[] {
  const porPersona = new Map<string, CobroProgramado[]>();
  for (const c of cobros) {
    if (c.concepto.codigo !== 'deposito_garantia' || c.estado === 'ANULADO') continue;
    porPersona.set(c.contacto.id, [...(porPersona.get(c.contacto.id) ?? []), c]);
  }
  return [...porPersona.entries()].map(([contactoId, cuotas]) => ({
    contactoId,
    importe: String(Math.round(cuotas.reduce((s, c) => s + Number(c.importe), 0) * 100) / 100),
    moneda: cuotas[0]!.moneda.codigo,
    metodoPago: cuotas[0]!.metodoPago?.codigo ?? '',
    cuotas: String(cuotas.length),
    primerVencimiento: cuotas.map((c) => c.vencimiento.slice(0, 10)).sort()[0]!,
  }));
}

/**
 * Depósito en garantía por persona (2026-12-02, pedido del usuario): cuánto
 * pone cada uno, cómo paga y en cuántas cuotas mensuales. Cada cuota queda en
 * "Por cobrar" de Tesorería con su vencimiento.
 */
export function DepositosCampos({
  value,
  onChange,
  personas,
  vencimientoSugerido,
}: {
  value: DepositoFila[];
  onChange: (filas: DepositoFila[]) => void;
  /** Quiénes pueden poner depósito: inquilinos y garantes elegidos. */
  personas: { id: string; nombre: string }[];
  vencimientoSugerido: string;
}) {
  const [metodos, setMetodos] = useState<CatalogoValor[]>([]);
  useEffect(() => {
    apiGet<CatalogoValor[]>('/catalogos/metodo_pago')
      .then(setMetodos)
      .catch(() => setMetodos([]));
  }, []);
  const cambiar = (i: number, cambio: Partial<DepositoFila>) =>
    onChange(value.map((d, j) => (j === i ? { ...d, ...cambio } : d)));
  const libres = personas.filter((p) => !value.some((d) => d.contactoId === p.id));

  return (
    <div className={styles.formSection}>
      <span className={styles.formSectionTitle}>Depósito en garantía (opcional)</span>
      {value.map((d, i) => {
        const cuotas = Number(d.cuotas) || 1;
        const porCuota = Number(d.importe) > 0 ? Number(d.importe) / cuotas : 0;
        return (
          <div key={i} className={styles.depositoFila}>
            <div className={styles.depositoCabecera}>
              <select
                value={d.contactoId}
                onChange={(e) => cambiar(i, { contactoId: e.target.value })}
                aria-label="Quién pone el depósito"
              >
                <option value="">¿Quién lo pone?</option>
                {personas
                  .filter((p) => p.id === d.contactoId || libres.some((l) => l.id === p.id))
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nombre}
                    </option>
                  ))}
              </select>
              <button
                type="button"
                className={styles.parteQuitar}
                aria-label="Sacar depósito"
                onClick={() => onChange(value.filter((_, j) => j !== i))}
              >
                ×
              </button>
            </div>
            <div className={styles.formGrid}>
              <label>
                Monto
                <span className={styles.montoMoneda}>
                  <select
                    value={d.moneda}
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
                    value={d.importe}
                    onChange={(e) => cambiar(i, { importe: e.target.value })}
                  />
                </span>
              </label>
              <label>
                Cómo lo paga
                <select
                  value={d.metodoPago}
                  onChange={(e) => cambiar(i, { metodoPago: e.target.value })}
                >
                  <option value="">Sin definir</option>
                  {metodos.map((m) => (
                    <option key={m.id} value={m.codigo}>
                      {m.etiqueta}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                En cuotas
                <select value={d.cuotas} onChange={(e) => cambiar(i, { cuotas: e.target.value })}>
                  {[1, 2, 3, 4, 5, 6, 9, 12].map((n) => (
                    <option key={n} value={n}>
                      {n === 1 ? 'Un solo pago' : `${n} cuotas mensuales`}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {cuotas > 1 ? 'Primer vencimiento' : 'Vence'}
                <input
                  type="date"
                  value={d.primerVencimiento}
                  onChange={(e) => cambiar(i, { primerVencimiento: e.target.value })}
                />
              </label>
            </div>
            {cuotas > 1 && porCuota > 0 && (
              <p className={styles.ayudaSuave}>
                {cuotas} cuotas de {formatMonto(Math.round(porCuota * 100) / 100, d.moneda)}
              </p>
            )}
          </div>
        );
      })}
      <div>
        <Button
          size="sm"
          variant="ghost"
          disabled={personas.length === 0 || libres.length === 0}
          onClick={() =>
            onChange([
              ...value,
              depositoVacio(libres.length === 1 ? libres[0]!.id : '', vencimientoSugerido),
            ])
          }
        >
          + Agregar depósito{value.length ? ' de otra persona' : ''}
        </Button>
        {personas.length === 0 && (
          <span className={styles.ayudaSuave}> Primero elegí a los inquilinos o garantes.</span>
        )}
      </div>
    </div>
  );
}
