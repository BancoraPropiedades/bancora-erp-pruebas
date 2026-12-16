import Link from 'next/link';
import { apiGetServidor } from '@/shared/lib/api/server';
import type { Consulta, Oferta } from '@/shared/lib/api/types';
import { formatDia, formatFecha, formatFechaLarga, hoyISOArgentina } from '@/shared/lib/format';
import { Card, EmptyState } from '@/shared/ui';
import { ESTADOS_CONSULTA_CERRADOS } from '@/shared/lib/consultas';
import { CheckIcon } from '@/shared/lib/icons';
import { AvisoGoogleCalendar } from './AvisoGoogleCalendar';
import { MisPendientes } from './MisPendientes';
import { ResumenFinanciero } from './ResumenFinanciero';
import { CumpleanosProximos, type CumpleanosItem } from '@/features/cumpleanos/CumpleanosProximos';
import styles from './page.module.css';

const ESTADOS_CONSULTA_SIN_ATENDER = new Set(['nueva']);

interface AtencionItem {
  id: string;
  titulo: string;
  meta: string;
  href: string;
}

interface AtencionBucket {
  id: string;
  etiqueta: string;
  items: AtencionItem[];
  verTodosHref?: string;
}

/**
 * Inicio (rediseño 2026-12, maqueta "Rediseño Bancora ERP", pantalla 1):
 * arriba el resumen de plata del mes (solo para quien ve Tesorería, ver
 * `ResumenFinanciero`), abajo las tareas propias y lo que hay que tener en
 * cuenta. Antes era "Hoy en Bancora", un organizador operativo sin plata.
 *
 * Server Component: Consultas y Ofertas son lecturas `@Public()`. Lo que
 * depende de la sesión (tareas propias, Tesorería) se resuelve en los
 * Client Components `MisPendientes` y `ResumenFinanciero`, porque un Server
 * Component no tiene la cookie `HttpOnly`. Si un dato no existe, esa parte
 * no se muestra: no se inventa nada (docs/00_6_DATA_PHILOSOPHY.md).
 */
export default async function InicioPage() {
  const [consultas, ofertas, cumpleanos] = await Promise.all([
    apiGetServidor<Consulta[]>('/consultas'),
    apiGetServidor<Oferta[]>('/ofertas'),
    // Cumpleaños de hoy y de la semana (2026-11-18), con el saludo de quien entra.
    apiGetServidor<CumpleanosItem[]>('/cumpleanos?dias=7').catch(() => [] as CumpleanosItem[]),
  ]);

  const hoyISO = hoyISOArgentina();
  const fechaLarga = formatFechaLarga(new Date());

  // ---------------------------------------------------------------------
  // Requiere atención
  // ---------------------------------------------------------------------
  const consultasSinAtender = consultas
    .filter((c) => ESTADOS_CONSULTA_SIN_ATENDER.has(c.estado.codigo))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));

  const seguimientosVencidos = consultas
    .filter(
      (c) =>
        c.proximaAccionFecha &&
        c.proximaAccionFecha.slice(0, 10) < hoyISO &&
        !ESTADOS_CONSULTA_CERRADOS.has(c.estado.codigo),
    )
    .sort((a, b) => (a.proximaAccionFecha ?? '').localeCompare(b.proximaAccionFecha ?? ''));

  const consultasSinAgente = consultas
    .filter((c) => !c.agenteAsignadoId && !ESTADOS_CONSULTA_CERRADOS.has(c.estado.codigo))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const ofertasSinPublicar = ofertas
    .filter((o) => o.estadoPublicacion.codigo === 'borrador')
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const buckets: AtencionBucket[] = [
    {
      id: 'consultas-sin-atender',
      etiqueta: 'Consultas sin responder',
      items: consultasSinAtender.map((c) => ({
        id: c.id,
        titulo: c.contacto?.nombreCompleto ?? 'Contacto',
        meta: `${c.estado.etiqueta} · ${formatDia(c.fecha)}`,
        href: `/comercial/consultas/${c.id}`,
      })),
      verTodosHref: '/comercial/consultas',
    },
    {
      id: 'seguimientos-vencidos',
      etiqueta: 'Seguimientos de Consultas vencidos',
      items: seguimientosVencidos.map((c) => ({
        id: c.id,
        titulo: c.contacto?.nombreCompleto ?? 'Contacto',
        meta: `Vencía el ${formatDia(c.proximaAccionFecha)}`,
        href: `/comercial/consultas/${c.id}`,
      })),
    },
    {
      id: 'consultas-sin-agente',
      etiqueta: 'Consultas sin nadie que las siga',
      items: consultasSinAgente.map((c) => ({
        id: c.id,
        titulo: c.contacto?.nombreCompleto ?? 'Contacto',
        meta: `${c.estado.etiqueta} · desde ${formatFecha(c.createdAt)}`,
        href: `/comercial/consultas/${c.id}`,
      })),
      verTodosHref: '/comercial/consultas?vista=sin-agente',
    },
    {
      id: 'ofertas-sin-publicar',
      etiqueta: 'Ofertas sin publicar',
      items: ofertasSinPublicar.map((o) => ({
        id: o.id,
        titulo:
          `${o.propiedad?.direccionCalle ?? 'Propiedad'} ${o.propiedad?.direccionAltura ?? ''}`.trim(),
        meta: `Cargada el ${formatFecha(o.createdAt)}`,
        href: `/propiedades/ofertas/${o.id}`,
      })),
    },
  ].filter((bucket) => bucket.items.length > 0);

  const mesActual = new Intl.DateTimeFormat('es-AR', {
    month: 'long',
    timeZone: 'America/Argentina/Buenos_Aires',
  }).format(new Date());

  // "Para tener en cuenta" (rediseño 2026-12): un renglón por tipo de pendiente con
  // su cantidad, que lleva a la lista completa (o a la ficha, si es uno solo).
  const aTenerEnCuenta = buckets.map((b) => ({
    id: b.id,
    etiqueta: b.etiqueta,
    cantidad: b.items.length,
    href: (b.items.length === 1 ? b.items[0]?.href : b.verTodosHref) ?? b.items[0]?.href ?? '/',
  }));

  return (
    <div>
      <div className={styles.header}>
        <div className={styles.eyebrow}>{fechaLarga}</div>
        <h1>Resumen de {mesActual}</h1>
      </div>

      <AvisoGoogleCalendar />

      <ResumenFinanciero />

      <div className={styles.columns}>
        <Card title="Mis pendientes">
          <MisPendientes consultas={consultas} />
          <Link href="/productividad/tareas" className={styles.verTodos}>
            Ver todas las tareas →
          </Link>
        </Card>

        <Card title="Para tener en cuenta">
          {aTenerEnCuenta.length === 0 ? (
            <EmptyState
              icon={CheckIcon}
              title="Todo al día"
              description="No hay consultas ni ofertas esperando acción en este momento."
            />
          ) : (
            <ul className={styles.list}>
              {aTenerEnCuenta.map((item) => (
                <li key={item.id}>
                  <Link href={item.href} className={styles.tenerEnCuenta}>
                    <span>{item.etiqueta}</span>
                    <b>{item.cantidad}</b>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {cumpleanos.length > 0 && (
          <Card title="Cumpleaños de la semana">
            <CumpleanosProximos items={cumpleanos} />
          </Card>
        )}
      </div>
    </div>
  );
}

export const dynamic = 'force-dynamic';
