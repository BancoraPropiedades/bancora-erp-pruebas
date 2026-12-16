'use client';

import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiDelete, apiGet, apiPost } from '@/shared/lib/api/client';
import type { Recibo } from '@/shared/lib/api/types';
import { formatDia, formatFecha, formatMontoExacto } from '@/shared/lib/format';
import { nombrePeriodo } from '@/shared/lib/liquidaciones';
import { archivoRecibo } from '@/shared/lib/recibo-pdf';
import { imagenRecibo, nombreImagenRecibo } from '@/shared/lib/recibo-png';
import { numeroWhatsApp } from '@/shared/lib/cumpleanos';
import {
  conceptoItem,
  direccionRecibo,
  documentoPagador,
  ESTADO_RECIBO,
  numeroRecibo,
  textoRecibo,
} from '@/shared/lib/recibos';
import { Badge, Button, Dialog, DialogBody, DialogContent, DialogFooter } from '@/shared/ui';
import financiero from '../../financiero.module.css';
import hoja from '../../liquidaciones/[id]/imprimir/imprimir.module.css';
import '../../liquidaciones/[id]/imprimir/imprimir-global.css';
import { BotonesPdf } from '../../BotonesPdf';
import { CobrarReciboDialog } from '../CobrarReciboDialog';
import styles from '../recibos.module.css';

/** El recibo tal como se entrega (2026-12-14): se imprime o se guarda como PDF desde el navegador. */
export default function ReciboPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [recibo, setRecibo] = useState<Recibo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [cobrando, setCobrando] = useState(false);
  const [anulando, setAnulando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [copiado, setCopiado] = useState(false);
  const [textoManual, setTextoManual] = useState<string | null>(null);
  // Llegando de "Cobrar y emitir recibo" (rediseño 2026-12): aviso arriba con lo que pasó.
  const recienCobrado = useSearchParams().get('cobrado') === '1';

  useEffect(() => {
    apiGet<Recibo>(`/financiero/recibos/${id}`)
      .then(setRecibo)
      .catch((err) => setError(err instanceof Error ? err.message : 'No se pudo cargar el recibo.'));
  }, [id]);

  async function hacer(accion: () => Promise<void>) {
    setOcupado(true);
    setError(null);
    try {
      await accion();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo completar.');
    } finally {
      setOcupado(false);
    }
  }

  if (!recibo) return error ? <p role="alert">{error}</p> : null;

  const m = recibo.moneda.codigo;
  const direccion = direccionRecibo(recibo.propiedad);
  const documento = documentoPagador(recibo);
  const { etiqueta, variante } = ESTADO_RECIBO[recibo.estado];

  async function copiar() {
    const texto = textoRecibo(recibo!);
    try {
      await navigator.clipboard.writeText(texto);
      setTextoManual(null);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      setTextoManual(texto);
    }
  }

  async function descargarImagen() {
    const blob = await imagenRecibo(recibo!);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nombreImagenRecibo(recibo!);
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const whatsapp = numeroWhatsApp(recibo.contacto?.telefono);

  return (
    <div>
      {recienCobrado && recibo.estado === 'COBRADO' && (
        <div className={`${styles.cobrado} ${styles.ancho}`} role="status">
          <b>Cobro registrado y recibo emitido</b>
          <span>
            {formatMontoExacto(recibo.total, m)} entraron a {recibo.cartera?.nombre ?? 'la cuenta elegida'}. Mandale el
            recibo a {recibo.pagadorNombre}:
          </span>
          <span className={styles.grupo}>
            {whatsapp && (
              <a
                className={styles.botonWhatsapp}
                href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(textoRecibo(recibo))}`}
                target="_blank"
                rel="noreferrer"
              >
                Enviar por WhatsApp
              </a>
            )}
            <Button size="sm" onClick={() => void hacer(descargarImagen)}>
              Descargar imagen (PNG)
            </Button>
            <Link href="/financiero">Listo, volver a Tesorería</Link>
          </span>
        </div>
      )}
      <div className={`${hoja.barra} ${styles.barra}`}>
        <span className={styles.grupo}>
          <Link href="/financiero">← Tesorería</Link>
          <Badge variant={variante}>{etiqueta}</Badge>
        </span>
        <span className={styles.grupo}>
          {recibo.estado === 'BORRADOR' && (
            <>
              <Button
                variant="ghost"
                size="sm"
                disabled={ocupado}
                onClick={() => {
                  if (!window.confirm('¿Descartar este borrador? No se puede recuperar.')) return;
                  void hacer(async () => {
                    await apiDelete(`/financiero/recibos/${id}`);
                    router.push('/financiero/recibos');
                  });
                }}
              >
                Descartar
              </Button>
              <Button variant="ghost" size="sm" onClick={() => router.push(`/financiero/recibos/${id}/editar`)}>
                Editar
              </Button>
              <Button
                size="sm"
                disabled={ocupado}
                onClick={() =>
                  void hacer(async () => setRecibo(await apiPost<Recibo>(`/financiero/recibos/${id}/emitir`, {})))
                }
              >
                Emitir
              </Button>
            </>
          )}
          {(recibo.estado === 'EMITIDO' || recibo.estado === 'COBRADO') && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setError(null);
                setMotivo('');
                setAnulando(true);
              }}
            >
              Anular
            </Button>
          )}
          {recibo.estado !== 'BORRADOR' && (
            <>
              {whatsapp && !recienCobrado && (
                <a
                  className={styles.botonWhatsapp}
                  href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(textoRecibo(recibo))}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Enviar por WhatsApp
                </a>
              )}
              <Button size="sm" onClick={() => void copiar()}>
                {copiado ? 'Copiado ✓' : 'Copiar para WhatsApp'}
              </Button>
              <Button size="sm" onClick={() => void hacer(descargarImagen)}>
                Imagen (PNG)
              </Button>
              <Button size="sm" onClick={() => window.print()}>
                Imprimir
              </Button>
              <BotonesPdf size="sm" generar={() => archivoRecibo(recibo)} />
            </>
          )}
          {(recibo.estado === 'BORRADOR' || recibo.estado === 'EMITIDO') && (
            <Button variant="primary" size="sm" disabled={ocupado} onClick={() => setCobrando(true)}>
              {recibo.estado === 'BORRADOR' ? 'Emitir y cobrar' : 'Registrar cobro'}
            </Button>
          )}
        </span>
      </div>
      {error && !anulando && (
        <p className={`${financiero.error} ${styles.ancho}`} role="alert">
          {error}
        </p>
      )}
      {textoManual && (
        <label className={`${financiero.form} ${styles.ancho}`}>
          El navegador no dejó copiar. Seleccioná el texto y copialo:
          <textarea readOnly autoFocus rows={10} value={textoManual} onFocus={(e) => e.target.select()} />
        </label>
      )}

      <article className={`${hoja.hoja} hoja-liquidacion`}>
        {(recibo.estado === 'BORRADOR' || recibo.estado === 'ANULADO') && (
          <div className={hoja.marcaAgua}>{recibo.estado}</div>
        )}
        <header className={hoja.encabezado}>
          {/* eslint-disable-next-line @next/next/no-img-element -- logo estático de la marca */}
          <img src="/brand/logo-ink.svg" alt="Bancora Propiedades" className={hoja.logo} />
          <div className={hoja.titulo}>
            <h1>Recibo</h1>
            <p>{recibo.numero === null ? 'Sin número todavía' : numeroRecibo(recibo.numero)}</p>
            <p>{formatDia(recibo.fecha)}</p>
          </div>
        </header>
        <section className={hoja.datos}>
          <div>
            <span>{recibo.estado === 'COBRADO' ? 'Recibimos de' : 'Paga'}</span>
            <strong>{recibo.pagadorNombre}</strong>
            {documento && <em>{documento}</em>}
          </div>
          {direccion && (
            <div>
              <span>Propiedad</span>
              <strong>{direccion}</strong>
            </div>
          )}
          <div>
            <span>Pago</span>
            <strong>
              {recibo.estado === 'COBRADO'
                ? `${recibo.metodoPago?.etiqueta}, ${formatDia(recibo.fechaCobro)}`
                : 'Pendiente'}
            </strong>
          </div>
        </section>
        <table>
          <thead>
            <tr>
              <th>Concepto</th>
              <th>Mes</th>
              <th className={hoja.num}>Importe</th>
            </tr>
          </thead>
          <tbody>
            {recibo.items.map((i) => (
              <tr key={i.id}>
                <td>
                  {conceptoItem(i)}
                </td>
                <td>{nombrePeriodo(i.periodo)}</td>
                <td className={hoja.num}>{formatMontoExacto(i.importe, m)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <section className={hoja.totales}>
          <div className={hoja.neto}>
            <span>Total</span>
            <span>{formatMontoExacto(recibo.total, m)}</span>
          </div>
        </section>
        {recibo.observaciones && <p className={styles.observaciones}>{recibo.observaciones}</p>}
        <footer className={hoja.pie}>
          {recibo.estado === 'ANULADO' && (
            <p>
              Anulado el {formatFecha(recibo.anuladoAt)}: {recibo.motivoAnulacion}
            </p>
          )}
          <p>Bancora Propiedades · San Carlos de Bariloche · Documento no válido como factura</p>
        </footer>
      </article>

      {cobrando && (
        <CobrarReciboDialog
          recibo={recibo}
          onCerrar={() => setCobrando(false)}
          onCobrado={(r) => {
            setCobrando(false);
            setRecibo(r);
          }}
        />
      )}
      {anulando && (
        <Dialog open onOpenChange={(abierto) => !abierto && setAnulando(false)}>
          <DialogContent title={`Anular el recibo ${numeroRecibo(recibo.numero)}`}>
            <DialogBody>
              <div className={financiero.form}>
                <p className={financiero.ayuda}>
                  {recibo.estado === 'COBRADO'
                    ? `Salen ${formatMontoExacto(recibo.total, m)} de ${recibo.cartera?.nombre} y las cuotas vuelven a quedar pendientes.`
                    : 'El número queda usado y el recibo figura como anulado.'}{' '}
                  No se puede deshacer.
                </p>
                <label>
                  Motivo
                  <input autoFocus value={motivo} maxLength={300} onChange={(e) => setMotivo(e.target.value)} />
                </label>
                {error && (
                  <p className={financiero.error} role="alert">
                    {error}
                  </p>
                )}
              </div>
            </DialogBody>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setAnulando(false)}>
                Volver
              </Button>
              <Button
                variant="primary"
                disabled={!motivo.trim() || ocupado}
                onClick={() =>
                  void hacer(async () => {
                    setRecibo(await apiPost<Recibo>(`/financiero/recibos/${id}/anular`, { motivo }));
                    setAnulando(false);
                  })
                }
              >
                {ocupado ? 'Anulando…' : 'Anular recibo'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
