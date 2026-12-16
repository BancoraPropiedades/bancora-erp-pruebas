'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { PropiedadSelector } from '@/features/propiedad-selector/PropiedadSelector';
import { apiGet, apiPost } from '@/shared/lib/api/client';
import type { Cartera, CatalogoValor, Liquidacion, PagadorGasto } from '@/shared/lib/api/types';
import { formatMonto, hoyISOArgentina } from '@/shared/lib/format';
import { nombrePeriodo } from '@/shared/lib/liquidaciones';
import { Button, Card } from '@/shared/ui';
import financiero from '../financiero.module.css';
import styles from './salida.module.css';

/**
 * "¿Quién lo paga al final?" (rediseño 2026-12, maqueta pantalla 7), en
 * palabras, traducido a lo que guarda la API: quién puso la plata
 * (`pagador`) y qué parte es del propietario (`porcentajeResponsablePropietario`).
 * Solo cuando paga Bancora sale plata de una cuenta.
 */
const A_CARGO = [
  {
    clave: 'propietario',
    titulo: 'El propietario',
    ayuda: 'Lo paga Bancora y se le descuenta en su liquidación.',
    pagador: 'BANCORA',
    porcentaje: 100,
  },
  {
    clave: 'bancora',
    titulo: 'Bancora',
    ayuda: 'Es un gasto de la inmobiliaria.',
    pagador: 'BANCORA',
    porcentaje: 0,
  },
  {
    clave: 'inquilino',
    titulo: 'Lo pagó el inquilino',
    ayuda: 'Lo descuenta del alquiler: se le descuenta al propietario.',
    pagador: 'INQUILINO',
    porcentaje: 100,
  },
  {
    clave: 'propietario-directo',
    titulo: 'Lo pagó el propietario',
    ayuda: 'No pasó por Bancora: solo queda anotado.',
    pagador: 'PROPIETARIO',
    porcentaje: 100,
  },
] as const satisfies readonly { pagador: PagadorGasto; porcentaje: number; clave: string; titulo: string; ayuda: string }[];

type ClaveCargo = (typeof A_CARGO)[number]['clave'];

/** Categorías que no son gastos (son cobros o el pago al propietario): no se ofrecen. */
const NO_SON_GASTOS = new Set(['alquiler', 'comision', 'deposito_garantia', 'liquidacion_propietario']);

const direccion = (p: Liquidacion['propiedad']) =>
  `${p.direccionCalle} ${p.direccionAltura}${p.direccionUnidad ? `, ${p.direccionUnidad}` : ''}`;

export default function SalidaPage() {
  return (
    <Suspense>
      <Salida />
    </Suspense>
  );
}

/**
 * Registrar salida de dinero (rediseño 2026-12, maqueta pantalla 7): un
 * gasto de una propiedad o el pago a un propietario, en una sola pantalla.
 */
function Salida() {
  const params = useSearchParams();
  const pagoInicial = params.get('pago') ?? '';
  const [tipo, setTipo] = useState<'gasto' | 'pago'>(pagoInicial ? 'pago' : 'gasto');
  const [carteras, setCarteras] = useState<Cartera[]>([]);
  const [hecho, setHecho] = useState<{ titulo: string; texto: string; href?: string; enlace?: string } | null>(null);

  useEffect(() => {
    apiGet<Cartera[]>('/financiero/carteras')
      .then((todas) => setCarteras(todas.filter((c) => c.estado === 'ACTIVA' && c.ambito === 'EMPRESARIAL')))
      .catch(() => setCarteras([]));
  }, []);

  if (hecho) {
    return (
      <div className={styles.pantalla}>
        <div className={styles.hecho} role="status">
          <h1>{hecho.titulo}</h1>
          <p>{hecho.texto}</p>
          <div className={styles.acciones}>
            {hecho.href && (
              <Link href={hecho.href} className={styles.enlace}>
                {hecho.enlace}
              </Link>
            )}
            <Button onClick={() => setHecho(null)}>Registrar otro</Button>
            <Link href="/financiero/pagos" className={styles.enlacePrimario}>
              Volver a Tesorería
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.pantalla}>
      <p className={financiero.subtitle}>
        <Link href="/financiero/pagos">← Tesorería</Link>
      </p>
      <h1>Registrar salida de dinero</h1>

      <div className={styles.segmento} role="tablist" aria-label="Qué se registra">
        <button
          type="button"
          role="tab"
          aria-selected={tipo === 'gasto'}
          className={clsx(tipo === 'gasto' && styles.segmentoActivo)}
          onClick={() => setTipo('gasto')}
        >
          Gasto de una propiedad
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tipo === 'pago'}
          className={clsx(tipo === 'pago' && styles.segmentoActivo)}
          onClick={() => setTipo('pago')}
        >
          Pago a propietario
        </button>
      </div>

      {tipo === 'gasto' ? (
        <FormGasto carteras={carteras} onHecho={setHecho} />
      ) : (
        <FormPago carteras={carteras} inicial={pagoInicial} onHecho={setHecho} />
      )}
    </div>
  );
}

type AlTerminar = (h: { titulo: string; texto: string; href?: string; enlace?: string }) => void;

function SelectorCuenta({
  carteras,
  moneda,
  value,
  onChange,
}: {
  carteras: Cartera[];
  moneda: string;
  value: string;
  onChange: (id: string) => void;
}) {
  const sirven = carteras.filter((c) => c.moneda.codigo === moneda);
  useEffect(() => {
    if (!sirven.some((c) => c.id === value)) onChange(sirven.length === 1 ? sirven[0]!.id : '');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo cuando cambian las cuentas o la moneda
  }, [carteras, moneda]);
  return (
    <label>
      Sale de
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Elegir cuenta…</option>
        {sirven.map((c) => (
          <option key={c.id} value={c.id}>
            {c.nombre} ({formatMonto(c.saldo, c.moneda.codigo)})
          </option>
        ))}
      </select>
      {carteras.length > 0 && sirven.length === 0 && (
        <span className={financiero.error}>No hay cuentas en {moneda}: creala en Tesorería → Cuentas.</span>
      )}
    </label>
  );
}

function FormGasto({ carteras, onHecho }: { carteras: Cartera[]; onHecho: AlTerminar }) {
  const [categorias, setCategorias] = useState<CatalogoValor[]>([]);
  const [propiedadId, setPropiedadId] = useState('');
  const [categoria, setCategoria] = useState('');
  const [moneda, setMoneda] = useState('ARS');
  const [importe, setImporte] = useState('');
  const [fecha, setFecha] = useState(hoyISOArgentina());
  const [cargo, setCargo] = useState<ClaveCargo>('propietario');
  const [carteraId, setCarteraId] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiGet<CatalogoValor[]>('/catalogos/categoria_movimiento_financiero')
      .then((todas) => setCategorias(todas.filter((c) => !NO_SON_GASTOS.has(c.codigo))))
      .catch(() => setCategorias([]));
  }, []);

  const opcion = A_CARGO.find((a) => a.clave === cargo)!;
  const saleDeBancora = opcion.pagador === 'BANCORA';
  const falta = !propiedadId
    ? 'Elegí la propiedad.'
    : !(Number(importe) > 0)
      ? 'Poné el importe.'
      : !fecha
        ? 'Falta la fecha.'
        : saleDeBancora && !carteraId
          ? 'Elegí de qué cuenta sale.'
          : null;

  async function guardar() {
    setEnviando(true);
    setError(null);
    try {
      await apiPost('/financiero/gastos', {
        propiedadId,
        fecha,
        categoriaCodigo: categoria || undefined,
        importe: Number(importe),
        monedaCodigo: moneda,
        porcentajeResponsablePropietario: opcion.porcentaje,
        pagador: opcion.pagador,
        carteraOrigenId: saleDeBancora ? carteraId : undefined,
      });
      onHecho({
        titulo: 'Gasto registrado',
        texto: `${formatMonto(importe, moneda)}. ${opcion.ayuda}`,
        href: '/financiero/gastos',
        enlace: 'Ver los gastos',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar el gasto.');
      setEnviando(false);
    }
  }

  return (
    <Card>
      <div className={financiero.form}>
        <label>
          Propiedad
          <PropiedadSelector value={propiedadId} onChange={setPropiedadId} />
        </label>

        <fieldset className={styles.grupo}>
          <legend>Concepto</legend>
          <div className={styles.pastillas}>
            {categorias.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={categoria === c.codigo}
                className={clsx(styles.pastilla, categoria === c.codigo && styles.pastillaActiva)}
                onClick={() => setCategoria(categoria === c.codigo ? '' : c.codigo)}
              >
                {c.etiqueta}
              </button>
            ))}
          </div>
        </fieldset>

        <div className={styles.fila}>
          <label>
            Moneda
            <select value={moneda} onChange={(e) => setMoneda(e.target.value)}>
              <option value="ARS">Pesos</option>
              <option value="USD">Dólares</option>
            </select>
          </label>
          <label>
            Importe
            <input
              type="number"
              inputMode="decimal"
              min="0.01"
              step="0.01"
              value={importe}
              onChange={(e) => setImporte(e.target.value)}
            />
          </label>
          <label>
            Fecha
            <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </label>
        </div>

        <fieldset className={styles.grupo}>
          <legend>¿Quién lo paga al final?</legend>
          <div className={styles.opciones} role="radiogroup">
            {A_CARGO.map((a) => (
              <button
                key={a.clave}
                type="button"
                role="radio"
                aria-checked={cargo === a.clave}
                className={clsx(styles.opcion, cargo === a.clave && styles.opcionActiva)}
                onClick={() => setCargo(a.clave)}
              >
                <b>{a.titulo}</b>
                <span>{a.ayuda}</span>
              </button>
            ))}
          </div>
        </fieldset>

        {saleDeBancora && <SelectorCuenta carteras={carteras} moneda={moneda} value={carteraId} onChange={setCarteraId} />}

        {error && (
          <p className={financiero.error} role="alert">
            {error}
          </p>
        )}
        <div className={styles.acciones}>
          {falta && <span className={financiero.ayuda}>{falta}</span>}
          <Link href="/financiero/pagos" className={styles.enlace}>
            Cancelar
          </Link>
          <Button variant="primary" disabled={!!falta || enviando} onClick={() => void guardar()}>
            {enviando ? 'Guardando…' : 'Guardar gasto'}
          </Button>
        </div>
      </div>
    </Card>
  );
}

function FormPago({ carteras, inicial, onHecho }: { carteras: Cartera[]; inicial: string; onHecho: AlTerminar }) {
  const [liquidaciones, setLiquidaciones] = useState<Liquidacion[] | null>(null);
  const [liquidacionId, setLiquidacionId] = useState(inicial);
  const [carteraId, setCarteraId] = useState('');
  const [fecha, setFecha] = useState(hoyISOArgentina());
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiGet<Liquidacion[]>('/financiero/liquidaciones?estado=CERRADA')
      .then((lista) => {
        setLiquidaciones(lista);
        setLiquidacionId((actual) => (lista.some((l) => l.id === actual) ? actual : lista.length === 1 ? lista[0]!.id : ''));
      })
      .catch(() => setLiquidaciones([]));
  }, []);

  const liq = liquidaciones?.find((l) => l.id === liquidacionId);
  const m = liq?.moneda.codigo ?? 'ARS';
  const neto = Number(liq?.totalNeto ?? 0);
  const hayQuePagar = neto > 0;
  const cuenta = carteras.find((c) => c.id === carteraId);
  const falta = !liq
    ? 'Elegí qué liquidación se paga.'
    : hayQuePagar && !carteraId
      ? 'Elegí de qué cuenta sale.'
      : hayQuePagar && cuenta && Number(cuenta.saldo) < neto
        ? `En ${cuenta.nombre} no alcanza la plata.`
        : null;

  async function pagar() {
    if (!liq) return;
    setEnviando(true);
    setError(null);
    try {
      await apiPost(`/financiero/liquidaciones/${liq.id}/pagar`, {
        fecha,
        carteraOrigenId: hayQuePagar ? carteraId : undefined,
      });
      onHecho({
        titulo: 'Pago registrado',
        texto: hayQuePagar
          ? `Salieron ${formatMonto(neto, m)} de ${cuenta?.nombre ?? 'la cuenta'} para ${liq.contacto.nombreCompleto}.`
          : `La liquidación de ${liq.contacto.nombreCompleto} quedó saldada.`,
        href: `/financiero/liquidaciones/${liq.id}`,
        enlace: 'Ver la liquidación (PDF para mandarle)',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar el pago.');
      setEnviando(false);
    }
  }

  if (liquidaciones && liquidaciones.length === 0) {
    return (
      <Card>
        <p className={styles.vacio}>
          No hay liquidaciones cerradas esperando el pago. Se arman y se cierran en{' '}
          <Link href="/financiero/liquidaciones">Liquidaciones</Link>.
        </p>
      </Card>
    );
  }

  return (
    <Card>
      <div className={financiero.form}>
        <label>
          Propietario
          <select value={liquidacionId} onChange={(e) => setLiquidacionId(e.target.value)}>
            <option value="">Elegir…</option>
            {liquidaciones?.map((l) => (
              <option key={l.id} value={l.id}>
                {l.contacto.nombreCompleto} · {direccion(l.propiedad)} · {nombrePeriodo(l.periodoDesde)}
              </option>
            ))}
          </select>
        </label>

        {liq && (
          <dl className={styles.detalle}>
            <div>
              <dt>Cobrado · {nombrePeriodo(liq.periodoDesde).toLowerCase()}</dt>
              <dd>{formatMonto(liq.totalBruto, m)}</dd>
            </div>
            {Number(liq.totalGastos) > 0 && (
              <div>
                <dt>Gastos</dt>
                <dd>− {formatMonto(liq.totalGastos, m)}</dd>
              </div>
            )}
            {Number(liq.comision) > 0 && (
              <div>
                <dt>
                  Comisión de administración
                  {liq.comisionPorcentajeAplicada ? ` ${Number(liq.comisionPorcentajeAplicada)}%` : ''}
                </dt>
                <dd>− {formatMonto(liq.comision, m)}</dd>
              </div>
            )}
            <div className={styles.detalleTotal}>
              <dt>A rendir</dt>
              <dd>{formatMonto(liq.totalNeto, m)}</dd>
            </div>
          </dl>
        )}

        <div className={styles.fila}>
          {hayQuePagar && <SelectorCuenta carteras={carteras} moneda={m} value={carteraId} onChange={setCarteraId} />}
          <label>
            Fecha
            <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </label>
        </div>

        {error && (
          <p className={financiero.error} role="alert">
            {error}
          </p>
        )}
        <div className={styles.acciones}>
          {falta && <span className={financiero.ayuda}>{falta}</span>}
          <Link href="/financiero/pagos" className={styles.enlace}>
            Cancelar
          </Link>
          <Button variant="primary" disabled={!!falta || enviando} onClick={() => void pagar()}>
            {enviando ? 'Guardando…' : hayQuePagar ? `Pagar ${formatMonto(neto, m)}` : 'Marcar como saldada'}
          </Button>
        </div>
      </div>
    </Card>
  );
}
