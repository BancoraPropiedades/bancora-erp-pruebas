'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { apiGet, apiPost } from '@/shared/lib/api/client';
import type { Cartera, CatalogoValor, CobroProgramado } from '@/shared/lib/api/types';
import { formatDia, formatMonto, hoyISOArgentina } from '@/shared/lib/format';
import { CreditCardIcon } from '@/shared/lib/icons';
import {
  Badge,
  Button,
  DataTable,
  dataTable,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  EmptyState,
} from '@/shared/ui';
import styles from '../financiero.module.css';

const VISTAS = [
  { clave: 'vencidos', etiqueta: 'Vencidos' },
  { clave: 'proximos', etiqueta: 'Próximos 30 días' },
  { clave: 'pendientes', etiqueta: 'Todo lo pendiente' },
  { clave: 'cobrados', etiqueta: 'Cobrados' },
] as const;
type Vista = (typeof VISTAS)[number]['clave'];

const direccion = (c: CobroProgramado) =>
  c.contrato.propiedad
    ? `${c.contrato.propiedad.direccionCalle} ${c.contrato.propiedad.direccionAltura}${c.contrato.propiedad.direccionUnidad ? `, ${c.contrato.propiedad.direccionUnidad}` : ''}`
    : 'Contrato';

/**
 * Por cobrar (2026-12-02, pedido del usuario): la agenda de cobros que salen
 * de los contratos — cuotas del depósito en garantía de cada persona y
 * comisiones únicas. "Registrar cobro" crea la cobranza real en la cartera
 * elegida y deja la cuota saldada.
 */
export default function PorCobrarPage() {
  const [vista, setVista] = useState<Vista>('vencidos');
  const [cobros, setCobros] = useState<CobroProgramado[] | null>(null);
  const [cobrando, setCobrando] = useState<CobroProgramado | null>(null);

  const recargar = useCallback(() => {
    setCobros(null);
    apiGet<CobroProgramado[]>(`/financiero/cobros-programados?vista=${vista}`)
      .then(setCobros)
      .catch(() => setCobros([]));
  }, [vista]);

  useEffect(() => {
    recargar();
  }, [recargar]);

  const hoy = hoyISOArgentina();

  return (
    <div>
      <div className={styles.header}>
        <div>
          <h1>Por cobrar</h1>
          <p className={styles.subtitle}>
            Depósitos en garantía y comisiones de la operación, en sus cuotas, que salen de los
            contratos.
          </p>
        </div>
      </div>

      <nav className={styles.vistasCobro} aria-label="Qué mostrar">
        {VISTAS.map((v) => (
          <button
            key={v.clave}
            type="button"
            className={clsx(styles.vistaCobro, vista === v.clave && styles.vistaCobroActiva)}
            onClick={() => setVista(v.clave)}
          >
            {v.etiqueta}
          </button>
        ))}
      </nav>

      {cobros === null ? null : cobros.length === 0 ? (
        <EmptyState
          icon={CreditCardIcon}
          title={vista === 'vencidos' ? 'No hay cobros vencidos' : 'Nada para mostrar'}
          description="Los depósitos y comisiones se programan al cargar un contrato."
        />
      ) : (
        <DataTable minWidth={860}>
          <colgroup>
            <col style={{ width: '12%' }} />
            <col />
            <col style={{ width: '20%' }} />
            <col style={{ width: '18%' }} />
            <col style={{ width: '14%' }} />
            <col style={{ width: '13%' }} />
          </colgroup>
          <thead>
            <tr>
              <th>Vence</th>
              <th>Propiedad · quién paga</th>
              <th>Concepto</th>
              <th>Forma de pago</th>
              <th className={dataTable.numerico}>Importe</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {cobros.map((c) => {
              const vencido = c.estado === 'PENDIENTE' && c.vencimiento.slice(0, 10) < hoy;
              return (
                <tr key={c.id}>
                  <td>
                    {formatDia(c.vencimiento)}
                    {vencido && (
                      <>
                        {' '}
                        <Badge variant="danger">vencido</Badge>
                      </>
                    )}
                  </td>
                  <td>
                    <Link href={`/propiedades/${c.contrato.propiedad?.id}?tab=contratos`}>
                      {direccion(c)}
                    </Link>
                    <span className={dataTable.secundario}>
                      <Link href={`/comercial/contactos/${c.contacto.id}`}>
                        {c.contacto.nombreCompleto}
                      </Link>
                      {c.contacto.telefono ? ` · ${c.contacto.telefono}` : ''}
                    </span>
                  </td>
                  <td>
                    {c.concepto.etiqueta}
                    {c.cuotas > 1 && (
                      <span className={dataTable.secundario}>
                        Cuota {c.cuota} de {c.cuotas}
                      </span>
                    )}
                  </td>
                  <td>{c.metodoPago?.etiqueta ?? '—'}</td>
                  <td className={dataTable.numerico}>{formatMonto(c.importe, c.moneda.codigo)}</td>
                  <td>
                    {c.estado === 'PENDIENTE' ? (
                      <>
                        <Button size="sm" variant="primary" onClick={() => setCobrando(c)}>
                          Registrar cobro
                        </Button>
                        {c.contrato.propiedad && (
                          <Link
                            className={dataTable.secundario}
                            href={`/financiero/recibos/nuevo?propiedad=${c.contrato.propiedad.id}&cobro=${c.id}`}
                          >
                            Hacer recibo
                          </Link>
                        )}
                      </>
                    ) : c.estado === 'COBRADO' ? (
                      <Badge variant="success">
                        Cobrado {c.cobranza ? formatDia(c.cobranza.fechaCobro) : ''}
                      </Badge>
                    ) : (
                      <Badge variant="neutral">Anulado</Badge>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </DataTable>
      )}

      {cobrando && (
        <RegistrarCobroDialog
          cobro={cobrando}
          onCerrar={() => setCobrando(null)}
          onCobrado={() => {
            setCobrando(null);
            recargar();
          }}
        />
      )}
    </div>
  );
}

function RegistrarCobroDialog({
  cobro,
  onCerrar,
  onCobrado,
}: {
  cobro: CobroProgramado;
  onCerrar: () => void;
  onCobrado: () => void;
}) {
  const [carteras, setCarteras] = useState<Cartera[]>([]);
  const [metodos, setMetodos] = useState<CatalogoValor[]>([]);
  const [carteraId, setCarteraId] = useState('');
  const [fecha, setFecha] = useState(hoyISOArgentina());
  const [metodo, setMetodo] = useState(cobro.metodoPago?.codigo ?? '');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiGet<Cartera[]>('/financiero/carteras')
      .then((data) => {
        const deLaMoneda = data.filter(
          (c) =>
            c.estado === 'ACTIVA' &&
            c.ambito === 'EMPRESARIAL' &&
            c.moneda.codigo === cobro.moneda.codigo,
        );
        setCarteras(deLaMoneda);
        if (deLaMoneda.length === 1) setCarteraId(deLaMoneda[0]!.id);
      })
      .catch(() => setCarteras([]));
    apiGet<CatalogoValor[]>('/catalogos/metodo_pago')
      .then(setMetodos)
      .catch(() => setMetodos([]));
  }, [cobro.moneda.codigo]);

  async function cobrar() {
    setEnviando(true);
    setError(null);
    try {
      await apiPost(`/financiero/cobros-programados/${cobro.id}/cobrar`, {
        carteraDestinoId: carteraId,
        fechaCobro: fecha,
        metodoPagoCodigo: metodo || undefined,
      });
      onCobrado();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar el cobro.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent title="Registrar cobro">
        <DialogBody>
          <div className={styles.form}>
            <p className={styles.ayuda}>
              {cobro.concepto.etiqueta}
              {cobro.cuotas > 1 ? ` (cuota ${cobro.cuota} de ${cobro.cuotas})` : ''} de{' '}
              {cobro.contacto.nombreCompleto}:{' '}
              <b>{formatMonto(cobro.importe, cobro.moneda.codigo)}</b>
            </p>
            <label>
              Entra a la cartera
              <select value={carteraId} onChange={(e) => setCarteraId(e.target.value)}>
                <option value="">Elegir…</option>
                {carteras.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </label>
            {carteras.length === 0 && (
              <p className={styles.error}>
                No hay carteras activas en {cobro.moneda.codigo}: creá una en Carteras.
              </p>
            )}
            <div className={styles.formGrid}>
              <label>
                Fecha de cobro
                <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
              </label>
              <label>
                Cómo pagó
                <select value={metodo} onChange={(e) => setMetodo(e.target.value)}>
                  <option value="">Elegir…</option>
                  {metodos.map((m) => (
                    <option key={m.id} value={m.codigo}>
                      {m.etiqueta}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={onCerrar}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            disabled={!carteraId || !metodo || !fecha || enviando}
            onClick={cobrar}
          >
            {enviando ? 'Registrando…' : 'Registrar cobro'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
