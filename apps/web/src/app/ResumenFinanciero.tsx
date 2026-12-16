'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ROLES_TESORERIA } from '@/features/nuevo/nuevo';
import { apiGet } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import type { CobroProgramado, MovimientoFinanciero, ReciboResumen } from '@/shared/lib/api/types';
import { formatMonto, hoyISOArgentina } from '@/shared/lib/format';
import styles from './ResumenFinanciero.module.css';

type Moneda = 'ARS' | 'USD';
type Periodo = 'mes' | 'mes-anterior' | 'anio';

const PERIODOS: { clave: Periodo; etiqueta: string }[] = [
  { clave: 'mes', etiqueta: 'Este mes' },
  { clave: 'mes-anterior', etiqueta: 'Mes anterior' },
  { clave: 'anio', etiqueta: 'Este año' },
];

const MESES_CORTOS = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

/** `YYYY-MM` de un mes corrido `delta` meses desde `base` (`YYYY-MM-DD`). */
function mesDesde(base: string, delta: number): string {
  const total = Number(base.slice(0, 4)) * 12 + Number(base.slice(5, 7)) - 1 + delta;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

const direccion = (c: CobroProgramado) =>
  c.contrato.propiedad
    ? `${c.contrato.propiedad.direccionCalle} ${c.contrato.propiedad.direccionAltura}`
    : 'Contrato';

function diasDesde(fechaISO: string, hoy: string): number {
  return Math.round((Date.parse(hoy) - Date.parse(fechaISO.slice(0, 10))) / 86_400_000);
}

/**
 * Resumen de plata del Inicio (rediseño 2026-12, maqueta "Rediseño Bancora
 * ERP", pantalla 1): cobrado, por cobrar, pagado y resultado del período,
 * barras de los últimos 6 meses y los cobros vencidos con su botón para
 * cobrar. Todo sale de Tesorería (requiere sesión con rol de finanzas), así
 * que es un Client Component y no se muestra a quien no ve Tesorería.
 *
 * - Cobrado / Pagado: Movimientos de ingreso / egreso del período
 *   (las transferencias entre cuentas y los ajustes no cuentan).
 * - Por cobrar: cuotas pendientes de la agenda de cobros más los recibos
 *   emitidos y todavía sin cobrar.
 */
export function ResumenFinanciero() {
  const { roles } = useSession();
  const puedeVer = roles.some((r) => ROLES_TESORERIA.includes(r));

  const [moneda, setMoneda] = useState<Moneda>('ARS');
  const [periodo, setPeriodo] = useState<Periodo>('mes');
  const [movimientos, setMovimientos] = useState<MovimientoFinanciero[] | null>(null);
  const [pendientes, setPendientes] = useState<CobroProgramado[]>([]);
  const [recibosSinCobrar, setRecibosSinCobrar] = useState<ReciboResumen[]>([]);
  const [error, setError] = useState(false);

  const hoy = hoyISOArgentina();
  const mesActual = hoy.slice(0, 7);
  // Desde lo más viejo que se necesita: 6 meses para las barras, o el 1 de enero para "Este año".
  const desde = useMemo(() => {
    const seisMeses = `${mesDesde(hoy, -5)}-01`;
    const enero = `${hoy.slice(0, 4)}-01-01`;
    return seisMeses < enero ? seisMeses : enero;
  }, [hoy]);

  useEffect(() => {
    if (!puedeVer) return;
    Promise.all([
      apiGet<MovimientoFinanciero[]>(`/financiero/movimientos?desde=${desde}`),
      apiGet<CobroProgramado[]>('/financiero/cobros-programados?vista=pendientes'),
      apiGet<ReciboResumen[]>('/financiero/recibos?estado=EMITIDO'),
    ])
      .then(([movs, cobros, recibos]) => {
        setMovimientos(movs);
        setPendientes(cobros);
        setRecibosSinCobrar(recibos);
      })
      .catch(() => setError(true));
  }, [puedeVer, desde]);

  const datos = useMemo(() => {
    if (!movimientos) return null;
    const enMoneda = movimientos.filter((m) => m.moneda.codigo === moneda);
    const mesDe = (m: MovimientoFinanciero) => m.fecha.slice(0, 7);

    const enPeriodo = (m: MovimientoFinanciero) => {
      if (periodo === 'mes') return mesDe(m) === mesActual;
      if (periodo === 'mes-anterior') return mesDe(m) === mesDesde(hoy, -1);
      return m.fecha.slice(0, 4) === hoy.slice(0, 4);
    };
    const ingresos = enMoneda.filter((m) => m.tipo === 'INGRESO' && enPeriodo(m));
    const egresos = enMoneda.filter((m) => m.tipo === 'EGRESO' && enPeriodo(m));
    const suma = (lista: { importe: string }[]) =>
      lista.reduce((acc, x) => acc + Number(x.importe), 0);

    const cobrado = suma(ingresos);
    const pagado = suma(egresos);

    const cuotas = pendientes.filter((c) => c.moneda.codigo === moneda);
    const recibos = recibosSinCobrar.filter((r) => r.moneda.codigo === moneda);
    const vencidas = cuotas.filter((c) => c.vencimiento.slice(0, 10) < hoy);
    const porCobrar = suma(cuotas) + recibos.reduce((acc, r) => acc + Number(r.total), 0);

    const meses = Array.from({ length: 6 }, (_, i) => {
      const mes = mesDesde(hoy, i - 5);
      const delMes = enMoneda.filter((m) => mesDe(m) === mes);
      return {
        mes,
        nombre: MESES_CORTOS[Number(mes.slice(5)) - 1],
        cobros: suma(delMes.filter((m) => m.tipo === 'INGRESO')),
        pagos: suma(delMes.filter((m) => m.tipo === 'EGRESO')),
      };
    });
    const maximo = Math.max(1, ...meses.flatMap((m) => [m.cobros, m.pagos]));

    return {
      cobrado,
      cobradoNota: plural(ingresos.length, 'cobro', 'cobros'),
      pagado,
      pagadoNota: plural(egresos.length, 'pago', 'pagos'),
      porCobrar,
      porCobrarNota:
        vencidas.length > 0
          ? `${plural(vencidas.length, 'vencido', 'vencidos')} · ${formatMonto(suma(vencidas), moneda)}`
          : 'Nada vencido',
      neto: cobrado - pagado,
      meses,
      maximo,
    };
  }, [movimientos, pendientes, recibosSinCobrar, moneda, periodo, hoy, mesActual]);

  const vencidos = useMemo(
    () =>
      pendientes
        .filter((c) => c.vencimiento.slice(0, 10) <= hoy)
        .sort((a, b) => a.vencimiento.localeCompare(b.vencimiento))
        .slice(0, 4),
    [pendientes, hoy],
  );

  if (!puedeVer) return null;

  if (error) {
    return (
      <p className={styles.aviso}>
        No se pudo cargar el resumen de Tesorería. Probá recargar la página.
      </p>
    );
  }

  const etiquetaPeriodo = PERIODOS.find((p) => p.clave === periodo)?.etiqueta.toLowerCase();

  return (
    <section className={styles.resumen} aria-label="Resumen de plata">
      <div className={styles.controles}>
        <label className={styles.periodo}>
          <span className={styles.oculto}>Período</span>
          <select value={periodo} onChange={(e) => setPeriodo(e.target.value as Periodo)}>
            {PERIODOS.map((p) => (
              <option key={p.clave} value={p.clave}>
                {p.etiqueta}
              </option>
            ))}
          </select>
        </label>
        <div className={styles.segmento} role="group" aria-label="Moneda">
          {(['ARS', 'USD'] as const).map((m) => (
            <button
              key={m}
              type="button"
              className={clsx(moneda === m && styles.segmentoActivo)}
              aria-pressed={moneda === m}
              onClick={() => setMoneda(m)}
            >
              {m === 'ARS' ? 'Pesos' : 'Dólares'}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.kpis}>
        <Kpi
          titulo="Cobrado"
          valor={datos && formatMonto(datos.cobrado, moneda)}
          nota={datos && `${datos.cobradoNota} · ${etiquetaPeriodo}`}
        />
        <Kpi
          titulo="Por cobrar"
          valor={datos && formatMonto(datos.porCobrar, moneda)}
          nota={datos?.porCobrarNota}
        />
        <Kpi
          titulo="Pagado (gastos y propietarios)"
          valor={datos && formatMonto(datos.pagado, moneda)}
          nota={datos && `${datos.pagadoNota} · ${etiquetaPeriodo}`}
        />
        <Kpi
          titulo="Resultado"
          valor={datos && formatMonto(datos.neto, moneda)}
          nota="Cobrado menos pagado"
          destacado
        />
      </div>

      <div className={styles.fila}>
        <section className={styles.tarjeta}>
          <div className={styles.tarjetaHeader}>
            <h2>Cobros y pagos · últimos 6 meses</h2>
            <div className={styles.leyenda}>
              <span>
                <i className={styles.marcaCobros} />
                Cobros
              </span>
              <span>
                <i className={styles.marcaPagos} />
                Pagos
              </span>
            </div>
          </div>
          {datos ? (
            <div
              className={styles.grafico}
              role="img"
              aria-label={`Cobros y pagos en ${moneda} de los últimos 6 meses`}
            >
              {datos.meses.map((m) => (
                <div key={m.mes} className={styles.columna}>
                  <div className={styles.barras}>
                    <div
                      className={styles.barraCobros}
                      style={{ height: `${(m.cobros / datos.maximo) * 100}%` }}
                      title={`Cobros ${m.nombre}: ${formatMonto(m.cobros, moneda)}`}
                    />
                    <div
                      className={styles.barraPagos}
                      style={{ height: `${(m.pagos / datos.maximo) * 100}%` }}
                      title={`Pagos ${m.nombre}: ${formatMonto(m.pagos, moneda)}`}
                    />
                  </div>
                  <div className={styles.mes}>{m.nombre}</div>
                </div>
              ))}
            </div>
          ) : (
            <div className={styles.cargando}>Cargando…</div>
          )}
        </section>

        <section className={styles.tarjeta}>
          <div className={styles.tarjetaHeader}>
            <h2>Cobros vencidos</h2>
            <Link href="/financiero/por-cobrar">Ver todos</Link>
          </div>
          {movimientos && vencidos.length === 0 && (
            <p className={styles.vacio}>No hay cobros vencidos. ¡Todo al día!</p>
          )}
          <ul className={styles.vencidos}>
            {vencidos.map((c) => {
              const dias = diasDesde(c.vencimiento, hoy);
              return (
                <li key={c.id}>
                  <div className={styles.quien}>
                    <b>{c.contacto.nombreCompleto}</b>
                    <span>
                      {c.concepto.etiqueta}
                      {c.cuotas > 1 ? `, cuota ${c.cuota} de ${c.cuotas}` : ''} · {direccion(c)}
                    </span>
                  </div>
                  <div className={styles.importe}>
                    <b>{formatMonto(c.importe, c.moneda.codigo)}</b>
                    <span className={dias > 0 ? styles.atrasado : undefined}>
                      {dias <= 0 ? 'vence hoy' : `hace ${plural(dias, 'día', 'días')}`}
                    </span>
                  </div>
                  <Link href="/financiero/por-cobrar" className={styles.cobrar}>
                    Cobrar
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </section>
  );
}

function Kpi({
  titulo,
  valor,
  nota,
  destacado,
}: {
  titulo: string;
  valor: string | null | undefined;
  nota: string | null | undefined;
  destacado?: boolean;
}) {
  return (
    <div className={clsx(styles.kpi, destacado && styles.kpiDestacado)}>
      <div className={styles.kpiTitulo}>{titulo}</div>
      <div className={styles.kpiValor}>{valor ?? '…'}</div>
      <div className={styles.kpiNota}>{nota ?? ' '}</div>
    </div>
  );
}
