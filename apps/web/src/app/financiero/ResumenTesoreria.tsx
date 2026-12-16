'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { apiGet } from '@/shared/lib/api/client';
import type { Cartera, CobroProgramado, Liquidacion, ReciboResumen } from '@/shared/lib/api/types';
import { formatMonto, hoyISOArgentina } from '@/shared/lib/format';
import styles from './tesoreria.module.css';

export type VistaTesoreria = 'cobros' | 'pagos' | 'cuentas' | 'movimientos';

export interface DatosTesoreria {
  carteras: Cartera[];
  /** Cuotas pendientes de la agenda de cobros (depósitos y comisiones). */
  cuotas: CobroProgramado[];
  /** Recibos emitidos y todavía sin cobrar. */
  recibosSinCobrar: ReciboResumen[];
  /** Liquidaciones a propietarios sin pagar (borradores y cerradas). */
  liquidaciones: Liquidacion[];
}

/** Lo que alimenta las tres tarjetas de arriba de Tesorería. `recargar` después de cobrar o pagar. */
export function useDatosTesoreria() {
  const [datos, setDatos] = useState<DatosTesoreria | null>(null);
  const [error, setError] = useState(false);

  const recargar = useCallback(() => {
    Promise.all([
      apiGet<Cartera[]>('/financiero/carteras'),
      apiGet<CobroProgramado[]>('/financiero/cobros-programados?vista=pendientes'),
      apiGet<ReciboResumen[]>('/financiero/recibos?estado=EMITIDO'),
      apiGet<Liquidacion[]>('/financiero/liquidaciones?estado=CERRADA'),
      apiGet<Liquidacion[]>('/financiero/liquidaciones?estado=BORRADOR'),
    ])
      .then(([carteras, cuotas, recibosSinCobrar, cerradas, borradores]) =>
        setDatos({ carteras, cuotas, recibosSinCobrar, liquidaciones: [...cerradas, ...borradores] }),
      )
      .catch(() => setError(true));
  }, []);

  useEffect(() => {
    recargar();
  }, [recargar]);

  return { datos, error, recargar };
}

type Totales = Record<string, number>;

function sumarPorMoneda<T>(lista: T[], moneda: (x: T) => string, importe: (x: T) => string | number): Totales {
  const totales: Totales = {};
  for (const x of lista) totales[moneda(x)] = (totales[moneda(x)] ?? 0) + Number(importe(x));
  return totales;
}

/** Siempre pesos y dólares, en ese orden, y cualquier otra moneda que aparezca. */
function renglones(totales: Totales): string[] {
  const monedas = ['ARS', 'USD', ...Object.keys(totales).filter((m) => m !== 'ARS' && m !== 'USD')];
  return monedas.map((m) => formatMonto(totales[m] ?? 0, m));
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/**
 * Encabezado de Tesorería (rediseño 2026-12, maqueta pantalla 2): los dos
 * botones de siempre y tres tarjetas —Disponible, Me deben, Debo pagar— que
 * además llevan a su pestaña. Cada pantalla de Tesorería lo pone arriba.
 */
export function ResumenTesoreria({ activa, datos }: { activa: VistaTesoreria; datos: DatosTesoreria | null }) {
  const hoy = hoyISOArgentina();

  const empresariales = datos?.carteras.filter((c) => c.ambito === 'EMPRESARIAL' && c.estado === 'ACTIVA') ?? [];
  const disponible = sumarPorMoneda(empresariales, (c) => c.moneda.codigo, (c) => c.saldo);
  const detalleCuentas = empresariales
    .filter((c) => c.moneda.codigo === 'ARS')
    .slice(0, 3)
    .map((c) => `${c.nombre} ${formatMonto(c.saldo, 'ARS')}`)
    .join(' · ');

  const cuotas = datos?.cuotas ?? [];
  const recibos = datos?.recibosSinCobrar ?? [];
  const meDeben = sumarPorMoneda(
    [
      ...cuotas.map((c) => ({ m: c.moneda.codigo, i: c.importe })),
      ...recibos.map((r) => ({ m: r.moneda.codigo, i: r.total })),
    ],
    (x) => x.m,
    (x) => x.i,
  );
  const vencidas = cuotas.filter((c) => c.vencimiento.slice(0, 10) < hoy);
  const totalVencido = renglones(sumarPorMoneda(vencidas, (c) => c.moneda.codigo, (c) => c.importe))
    .filter((r) => !/ 0$/.test(r))
    .join(' + ');

  const liquidaciones = datos?.liquidaciones ?? [];
  const debo = sumarPorMoneda(liquidaciones, (l) => l.moneda.codigo, (l) => l.totalNeto);
  const borradores = liquidaciones.filter((l) => l.estado === 'BORRADOR').length;

  return (
    <>
      <div className={styles.encabezado}>
        <h1>Tesorería</h1>
        <div className={styles.botones}>
          <Link href="/financiero/salida" className={styles.botonSecundario}>
            Registrar gasto o pago
          </Link>
          <Link href="/financiero/recibos/nuevo" className={styles.botonPrimario}>
            + Registrar cobro
          </Link>
        </div>
      </div>

      <nav className={styles.tarjetas} aria-label="Resumen de Tesorería">
        <Tarjeta
          href="/financiero/cuentas"
          activa={activa === 'cuentas'}
          titulo="Disponible"
          cantidad={datos && plural(empresariales.length, 'cuenta', 'cuentas')}
          montos={datos && renglones(disponible)}
          nota={datos && (detalleCuentas || 'Sin cuentas en pesos')}
        />
        <Tarjeta
          href="/financiero"
          activa={activa === 'cobros'}
          titulo="Me deben"
          cantidad={datos && plural(cuotas.length + recibos.length, 'cobro', 'cobros')}
          montos={datos && renglones(meDeben)}
          nota={
            datos && (vencidas.length > 0 ? `${plural(vencidas.length, 'vencido', 'vencidos')} · ${totalVencido}` : 'Nada vencido')
          }
        />
        <Tarjeta
          href="/financiero/pagos"
          activa={activa === 'pagos'}
          titulo="Debo pagar"
          cantidad={datos && plural(liquidaciones.length, 'pago', 'pagos')}
          montos={datos && renglones(debo)}
          nota={
            datos &&
            (liquidaciones.length === 0
              ? 'Nada pendiente'
              : `${plural(liquidaciones.length, 'liquidación', 'liquidaciones')} a propietarios${
                  borradores > 0 ? ` · ${plural(borradores, 'sin cerrar', 'sin cerrar')}` : ''
                }`)
          }
        />
      </nav>
    </>
  );
}

function Tarjeta({
  href,
  activa,
  titulo,
  cantidad,
  montos,
  nota,
}: {
  href: string;
  activa: boolean;
  titulo: string;
  cantidad: string | null;
  montos: string[] | null;
  nota: string | null;
}) {
  return (
    <Link href={href} className={clsx(styles.tarjeta, activa && styles.tarjetaActiva)} aria-current={activa ? 'page' : undefined}>
      <div className={styles.tarjetaTitulo}>
        <span>{titulo}</span>
        <span>{cantidad ?? ''}</span>
      </div>
      {(montos ?? ['…']).map((m) => (
        <div key={m} className={styles.tarjetaMonto}>
          {m}
        </div>
      ))}
      <div className={styles.tarjetaNota}>{nota ?? ' '}</div>
    </Link>
  );
}
