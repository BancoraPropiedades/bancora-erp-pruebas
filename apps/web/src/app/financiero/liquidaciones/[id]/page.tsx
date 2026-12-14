'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { apiDelete, apiGet, apiPatch, apiPost } from '@/shared/lib/api/client';
import type { LiquidacionDetalle } from '@/shared/lib/api/types';
import { formatDia, formatFechaHora, formatMonto } from '@/shared/lib/format';
import { ChevronLeftIcon } from '@/shared/lib/icons';
import { archivoLiquidacion } from '@/shared/lib/liquidacion-pdf';
import { ESTADO_LIQUIDACION, ETIQUETA_PAGADOR, nombrePeriodo } from '@/shared/lib/liquidaciones';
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
  DialogTrigger,
} from '@/shared/ui';
import styles from '../../financiero.module.css';
import { BotonesPdf } from '../../BotonesPdf';
import { PagarLiquidacion } from './PagarLiquidacion';

/**
 * Detalle de una Liquidación (2026-10-10). En borrador: moneda, tipo de
 * cambio, recalcular, cerrar o descartar. Cerrada: imprimir y registrar el
 * pago al propietario (egreso de Tesorería). Pagada: solo lectura.
 */
export default function LiquidacionPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [liq, setLiq] = useState<LiquidacionDetalle | null>(null);
  const [tipoCambio, setTipoCambio] = useState('');
  const [trabajando, setTrabajando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(() => {
    apiGet<LiquidacionDetalle>(`/financiero/liquidaciones/${id}`)
      .then((l) => {
        setLiq(l);
        setTipoCambio(l.tipoCambio ? String(Number(l.tipoCambio)) : '');
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'No se pudo cargar la liquidación.'));
  }, [id]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  async function accion(fn: () => Promise<unknown>) {
    setTrabajando(true);
    setError(null);
    try {
      await fn();
      cargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo completar la acción.');
    } finally {
      setTrabajando(false);
    }
  }

  if (!liq) return error ? <p className={styles.error}>{error}</p> : null;

  const m = liq.moneda.codigo;
  const borrador = liq.estado === 'BORRADOR';
  const cerrada = liq.estado === 'CERRADA';
  const otraMoneda = m === 'ARS' ? 'USD' : 'ARS';
  const hayOtraMoneda = [...liq.cobranzas, ...liq.gastos].some((l) => l.monedaCodigo !== m);
  const titular = Number(liq.porcentajeTitularidad);

  return (
    <div>
      <Link href="/financiero/liquidaciones" className={`${styles.subtitle} ${styles.volver}`}>
        <ChevronLeftIcon /> Liquidaciones
      </Link>
      <div className={styles.header}>
        <div>
          <h1>
            {liq.propiedad.direccionCalle} {liq.propiedad.direccionAltura}
          </h1>
          <p className={styles.subtitle}>
            {liq.contacto.nombreCompleto}
            {titular !== 100 ? ` (${titular}% de la propiedad)` : ''} · {nombrePeriodo(liq.periodoDesde)} ·{' '}
            <Badge variant={ESTADO_LIQUIDACION[liq.estado].variante}>{ESTADO_LIQUIDACION[liq.estado].etiqueta}</Badge>
          </p>
        </div>
        <div className={styles.headerActions}>
          <Button asChild variant="ghost">
            <Link href={`/financiero/liquidaciones/${liq.id}/imprimir`}>{borrador ? 'Vista previa' : 'Imprimir'}</Link>
          </Button>
          {!borrador && <BotonesPdf generar={() => archivoLiquidacion(liq)} />}
          {cerrada && <PagarLiquidacion liq={liq} onPagada={cargar} />}
        </div>
      </div>

      {error && <p className={styles.error}>{error}</p>}

      <div className={styles.totalesLiquidacion}>
        <Card>
          <span className={styles.totalEtiqueta}>Cobrado (su parte)</span>
          <span className={styles.totalValor}>{formatMonto(liq.totalBruto, m)}</span>
        </Card>
        <Card>
          <span className={styles.totalEtiqueta}>Gastos</span>
          <span className={styles.totalValor}>− {formatMonto(liq.totalGastos, m)}</span>
        </Card>
        <Card>
          <span className={styles.totalEtiqueta}>
            Comisión{liq.comisionPorcentajeAplicada ? ` (${Number(liq.comisionPorcentajeAplicada)}%)` : ''}
          </span>
          <span className={styles.totalValor}>− {formatMonto(liq.comision, m)}</span>
        </Card>
        <Card>
          <span className={styles.totalEtiqueta}>Neto a rendir</span>
          <span className={`${styles.totalValor} ${styles.totalNeto}`}>{formatMonto(liq.totalNeto, m)}</span>
        </Card>
      </div>

      {borrador && (
        <Card className={styles.panelBorrador}>
          <div className={styles.filaBorrador}>
            <label>
              Moneda de la liquidación
              <select
                value={m}
                disabled={trabajando}
                onChange={(e) => accion(() => apiPatch(`/financiero/liquidaciones/${liq.id}`, { monedaCodigo: e.target.value }))}
              >
                <option value="ARS">Pesos (ARS)</option>
                <option value="USD">Dólares (USD)</option>
              </select>
            </label>
            <label>
              Tipo de cambio (pesos por 1 dólar){hayOtraMoneda ? ' — obligatorio' : ''}
              <span className={styles.filaInline}>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={tipoCambio}
                  onChange={(e) => setTipoCambio(e.target.value)}
                  placeholder={hayOtraMoneda ? 'Ej. 1250' : 'No hace falta'}
                />
                <Button
                  size="sm"
                  disabled={trabajando || tipoCambio === (liq.tipoCambio ? String(Number(liq.tipoCambio)) : '')}
                  onClick={() =>
                    accion(() =>
                      apiPatch(`/financiero/liquidaciones/${liq.id}`, { tipoCambio: tipoCambio ? Number(tipoCambio) : null }),
                    )
                  }
                >
                  Aplicar
                </Button>
              </span>
            </label>
          </div>
          {liq.faltaTipoCambio && (
            <p className={styles.avisoTc}>
              Hay importes en {otraMoneda}: cargá el tipo de cambio para incluirlos. Sin él no se puede cerrar.
            </p>
          )}
          <div className={styles.accionesBorrador}>
            <span className={styles.ayuda}>Calculada el {formatFechaHora(liq.calculadaAt)}.</span>
            <Button variant="ghost" size="sm" disabled={trabajando} onClick={() => accion(() => apiPost(`/financiero/liquidaciones/${liq.id}/recalcular`, {}))}>
              Recalcular
            </Button>
            <DescartarBorrador onConfirmar={() => accion(async () => {
              await apiDelete(`/financiero/liquidaciones/${liq.id}`);
              router.push('/financiero/liquidaciones');
            })} />
            <CerrarLiquidacion
              deshabilitado={trabajando || liq.faltaTipoCambio}
              neto={formatMonto(liq.totalNeto, m)}
              onConfirmar={() => accion(() => apiPost(`/financiero/liquidaciones/${liq.id}/cerrar`, {}))}
            />
          </div>
        </Card>
      )}
      {!borrador && liq.cerradaAt && (
        <p className={styles.ayuda}>
          Cerrada el {formatFechaHora(liq.cerradaAt)}
          {liq.tipoCambio ? ` (tipo de cambio ${Number(liq.tipoCambio)})` : ''}: su detalle ya no cambia.
          {liq.pagadaAt &&
            (liq.movimiento ? (
              <>
                {' '}
                Pagada el {formatDia(liq.movimiento.fecha)}: {formatMonto(liq.movimiento.importe, m)} desde{' '}
                {liq.movimiento.carteraOrigen ? (
                  <Link href={`/financiero/${liq.movimiento.carteraOrigen.id}`}>{liq.movimiento.carteraOrigen.nombre}</Link>
                ) : (
                  'Tesorería'
                )}
                .
              </>
            ) : (
              ` Saldada el ${formatFechaHora(liq.pagadaAt)}, sin movimiento de caja (el neto no era positivo).`
            ))}
        </p>
      )}

      <h2 className={styles.seccionTitulo}>Cobranzas del período</h2>
      <DataTable minWidth={760} aria-label="Cobranzas">
        <colgroup>
          <col style={{ width: '8rem' }} />
          <col />
          <col style={{ width: '9rem' }} />
          <col style={{ width: '9rem' }} />
          <col style={{ width: '9rem' }} />
        </colgroup>
        <thead>
          <tr>
            <th>Cobro</th>
            <th>Concepto</th>
            <th className={dataTable.numerico}>Importe</th>
            <th className={dataTable.numerico}>Su parte</th>
            <th className={dataTable.numerico}>Comisión</th>
          </tr>
        </thead>
        <tbody>
          {liq.cobranzas.length === 0 && (
            <tr>
              <td colSpan={5} className={dataTable.vacio}>
                Sin cobranzas en el período.
              </td>
            </tr>
          )}
          {liq.cobranzas.map((c) => (
            <tr key={c.id}>
              <td>{formatDia(c.fechaCobro)}</td>
              <td>{c.concepto}</td>
              <td className={dataTable.numerico}>{formatMonto(c.importe, c.monedaCodigo)}</td>
              <td className={dataTable.numerico}>{c.importeImputado ? formatMonto(c.importeImputado, m) : 'Falta TC'}</td>
              <td className={dataTable.numerico}>
                {c.comision ? formatMonto(c.comision, m) : '—'}
                <span className={dataTable.secundario}>{Number(c.comisionPorcentaje)}%</span>
              </td>
            </tr>
          ))}
        </tbody>
      </DataTable>

      <h2 className={styles.seccionTitulo}>Gastos del período</h2>
      <DataTable minWidth={760} aria-label="Gastos">
        <colgroup>
          <col style={{ width: '8rem' }} />
          <col />
          <col style={{ width: '9rem' }} />
          <col style={{ width: '9rem' }} />
          <col style={{ width: '10rem' }} />
        </colgroup>
        <thead>
          <tr>
            <th>Fecha</th>
            <th>Concepto</th>
            <th>Pagó</th>
            <th className={dataTable.numerico}>Importe</th>
            <th className={dataTable.numerico}>Descuenta</th>
          </tr>
        </thead>
        <tbody>
          {liq.gastos.length === 0 && (
            <tr>
              <td colSpan={5} className={dataTable.vacio}>
                Sin gastos en el período.
              </td>
            </tr>
          )}
          {liq.gastos.map((g) => (
            <tr key={g.id} className={g.seDescuenta ? undefined : dataTable.atenuada}>
              <td>{formatDia(g.fecha)}</td>
              <td>
                {g.concepto}
                {!g.seDescuenta && (
                  <span className={dataTable.secundario}>
                    {g.pagador === 'PROPIETARIO' ? 'Lo pagó el propietario: no se descuenta' : 'A cargo del inquilino: no se descuenta'}
                  </span>
                )}
              </td>
              <td>{ETIQUETA_PAGADOR[g.pagador]}</td>
              <td className={dataTable.numerico}>{formatMonto(g.importe, g.monedaCodigo)}</td>
              <td className={dataTable.numerico}>
                {g.importeImputado === null ? 'Falta TC' : g.seDescuenta ? formatMonto(g.importeImputado, m) : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </DataTable>
    </div>
  );
}

function CerrarLiquidacion({ deshabilitado, neto, onConfirmar }: { deshabilitado: boolean; neto: string; onConfirmar: () => void }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant="primary" size="sm" disabled={deshabilitado}>
          Cerrar liquidación
        </Button>
      </DialogTrigger>
      <DialogContent title="Cerrar liquidación" size="sm">
        <DialogBody>
          <p>
            Neto a rendir: <strong>{neto}</strong>. Al cerrarla, el detalle y los totales quedan fijos: si después se carga
            una cobranza o un gasto de este mes, no la modifica.
          </p>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Volver
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              setAbierto(false);
              onConfirmar();
            }}
          >
            Cerrar liquidación
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DescartarBorrador({ onConfirmar }: { onConfirmar: () => void }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          Descartar
        </Button>
      </DialogTrigger>
      <DialogContent title="Descartar borrador" size="sm">
        <DialogBody>
          <p>Se borra este borrador. Se puede volver a generar cuando quieras desde la lista del mes.</p>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Volver
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              setAbierto(false);
              onConfirmar();
            }}
          >
            Descartar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
