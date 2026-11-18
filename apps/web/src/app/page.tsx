import Link from 'next/link';
import { apiGetServidor } from '@/shared/lib/api/server';
import type { Consulta, Contacto, Oferta, Propiedad } from '@/shared/lib/api/types';
import {
  formatDia,
  formatFecha,
  formatFechaHora,
  formatFechaLarga,
  hoyISOArgentina,
} from '@/shared/lib/format';
import { Button, Card, EmptyState, Stat, StatStrip } from '@/shared/ui';
import { ConsultaRapidaDialog } from '@/features/consulta-rapida/ConsultaRapidaDialog';
import { ESTADOS_CONSULTA_CERRADOS } from '@/shared/lib/consultas';
import { AlertCircleIcon, CheckIcon } from '@/shared/lib/icons';
// Botones de alta ya existentes de otros dominios — no hay una carpeta
// compartida para "acciones rápidas" todavía, así que se importan directo
// desde donde viven (mismo patrón que cualquier otro consumo cross-módulo
// de un Client Component en este repo).
import { NuevoContactoButton } from './comercial/contactos/NuevoContactoButton';
import { AvisoGoogleCalendar } from './AvisoGoogleCalendar';
import { MisPendientes } from './MisPendientes';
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

interface ActividadItem {
  id: string;
  ts: string;
  titulo: string;
  subtitulo: string;
  href: string;
}

/**
 * "Hoy en Bancora" — organizador operativo diario, no un dashboard
 * ejecutivo de KPIs. Server Component: todo lo que muestra sale de
 * lecturas `@Public()` (Consultas/Ofertas/Contactos/Propiedades —
 * ver informe de feat/auth-mvp), así que no necesita la cookie de sesión
 * del navegador para traer los datos. La única pieza que sí depende de
 * quién está logueado — "Mis pendientes" — es el único Client Component
 * de esta página (`MisPendientes`, usa `useSession()`), y reutiliza la
 * misma lista de Consultas que ya bajó acá — no dispara un segundo fetch.
 *
 * Principio de docs/00_6_DATA_PHILOSOPHY.md aplicado en cada sección: si
 * el dominio no tiene el dato (ej. Financiero requiere sesión con rol y
 * no puede leerse desde un Server Component — ver `client.ts` — o
 * Cobranza/Gasto de Slice 2/3 ni siquiera viven en esta rama), esa fuente
 * simplemente no participa; no se inventa para rellenar la pantalla.
 */
export default async function InicioPage() {
  const [consultas, ofertas, contactos, propiedades, { total: totalContactos }, cumpleanos] =
    await Promise.all([
      apiGetServidor<Consulta[]>('/consultas'),
      apiGetServidor<Oferta[]>('/ofertas'),
      // Solo los últimos dados de alta: alimentan la actividad reciente; el total viene aparte.
      apiGetServidor<Contacto[]>('/contactos?orden=recientes&porPagina=20'),
      apiGetServidor<Propiedad[]>('/propiedades'),
      apiGetServidor<{ total: number }>('/contactos/total'),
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

  const totalAtencion = buckets.reduce((acc, b) => acc + b.items.length, 0);

  // ---------------------------------------------------------------------
  // Actividad reciente
  // ---------------------------------------------------------------------
  const actividad: ActividadItem[] = [
    ...consultas.map((c) => ({
      id: `consulta-${c.id}`,
      ts: c.createdAt,
      titulo: 'Nueva consulta',
      subtitulo: c.ubicacionBuscada
        ? `${c.contacto?.nombreCompleto ?? 'Contacto'} — ${c.ubicacionBuscada}`
        : (c.contacto?.nombreCompleto ?? 'Contacto'),
      href: `/comercial/consultas/${c.id}`,
    })),
    ...ofertas.map((o) => ({
      id: `oferta-${o.id}`,
      ts: o.createdAt,
      titulo: 'Nueva oferta',
      subtitulo:
        `${o.propiedad?.direccionCalle ?? 'Propiedad'} ${o.propiedad?.direccionAltura ?? ''} — ${o.operacion.etiqueta}`.trim(),
      href: `/propiedades/ofertas/${o.id}`,
    })),
    ...contactos.map((c) => ({
      id: `contacto-${c.id}`,
      ts: c.createdAt,
      titulo: 'Nuevo contacto',
      subtitulo: c.nombreCompleto,
      href: `/comercial/contactos/${c.id}`,
    })),
    ...propiedades.map((p) => ({
      id: `propiedad-${p.id}`,
      ts: p.createdAt,
      titulo: 'Nueva propiedad',
      subtitulo: `${p.direccionCalle} ${p.direccionAltura}`,
      href: `/propiedades/${p.id}`,
    })),
  ]
    .sort((a, b) => b.ts.localeCompare(a.ts))
    .slice(0, 10);

  // ---------------------------------------------------------------------
  // Resumen operativo
  // ---------------------------------------------------------------------
  const consultasAbiertas = consultas.filter(
    (c) => !ESTADOS_CONSULTA_CERRADOS.has(c.estado.codigo),
  );
  const ofertasPublicadas = ofertas.filter((o) => o.estadoPublicacion.codigo === 'publicada');

  return (
    <div>
      <div className={styles.header}>
        <div className={styles.eyebrow}>Hoy</div>
        <h1>{fechaLarga}</h1>
      </div>

      <AvisoGoogleCalendar />

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Requiere atención</h2>
        {totalAtencion === 0 ? (
          <EmptyState
            icon={CheckIcon}
            title="Todo al día"
            description="No hay consultas ni ofertas esperando acción en este momento."
          />
        ) : (
          <div className={styles.atencionGrid}>
            {buckets.map((bucket) => (
              <Card key={bucket.id}>
                <div className={styles.atencionHeader}>
                  <AlertCircleIcon className={styles.atencionIcon} />
                  <span>
                    {bucket.items.length} {bucket.etiqueta}
                  </span>
                </div>
                <ul className={styles.list}>
                  {bucket.items.slice(0, 4).map((item) => (
                    <li key={item.id} className={styles.row}>
                      <Link href={item.href} className={styles.rowTitle}>
                        {item.titulo}
                      </Link>
                      <span className={styles.rowMeta}>{item.meta}</span>
                    </li>
                  ))}
                </ul>
                {bucket.items.length > 4 && bucket.verTodosHref && (
                  <Link href={bucket.verTodosHref} className={styles.verTodos}>
                    Ver todos →
                  </Link>
                )}
                {bucket.items.length > 4 && !bucket.verTodosHref && (
                  <p className={styles.masItems}>+ {bucket.items.length - 4} más</p>
                )}
              </Card>
            ))}
          </div>
        )}
      </section>

      <div className={styles.columns}>
        <Card title="Mis pendientes">
          <MisPendientes consultas={consultas} />
        </Card>

        {cumpleanos.length > 0 && (
          <Card title="Cumpleaños de la semana">
            <CumpleanosProximos items={cumpleanos} />
          </Card>
        )}

        <Card title="Acciones rápidas">
          <div className={styles.accionesRapidas}>
            <ConsultaRapidaDialog trigger={<Button variant="primary">Nueva consulta</Button>} />
            <NuevoContactoButton />
          </div>
        </Card>
      </div>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Actividad reciente</h2>
        <Card>
          {actividad.length === 0 ? (
            <p className={styles.empty}>Sin actividad registrada todavía.</p>
          ) : (
            <ul className={styles.list}>
              {actividad.map((item) => (
                <li key={item.id} className={styles.row}>
                  <div>
                    <Link href={item.href} className={styles.rowTitle}>
                      {item.titulo}
                    </Link>
                    <div className={styles.actividadSubtitulo}>{item.subtitulo}</div>
                  </div>
                  <span className={styles.rowMeta}>{formatFechaHora(item.ts)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>

      <StatStrip>
        <Link href="/comercial/consultas" className={styles.statLink}>
          <Stat value={consultasAbiertas.length} label="Consultas abiertas" />
        </Link>
        <Link href="/comercial/contactos" className={styles.statLink}>
          <Stat value={totalContactos} label="Contactos" />
        </Link>
        <Link href="/propiedades" className={styles.statLink}>
          <Stat value={propiedades.length} label="Propiedades cargadas" />
        </Link>
        <Link href="/propiedades/ofertas" className={styles.statLink}>
          <Stat value={ofertasPublicadas.length} label="Ofertas publicadas" />
        </Link>
      </StatStrip>
    </div>
  );
}

export const dynamic = 'force-dynamic';
