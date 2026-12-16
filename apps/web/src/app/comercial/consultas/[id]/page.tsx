import Link from 'next/link';
import { notFound } from 'next/navigation';
import { InteraccionesContacto } from '@/features/interacciones/InteraccionesContacto';
import { AnotarReciente } from '@/features/recientes/AnotarReciente';
import { ApiError } from '@/shared/lib/api/client';
import { apiGetServidor } from '@/shared/lib/api/server';
import type { Consulta } from '@/shared/lib/api/types';
import { resumenBusqueda } from '@/shared/lib/consultas';
import { numeroWhatsApp } from '@/shared/lib/cumpleanos';
import { formatDiaCorto, formatFecha } from '@/shared/lib/format';
import { Card } from '@/shared/ui';
import { ConsultaCard } from '../../contactos/ConsultaCard';
import { EtapaConsulta } from './EtapaConsulta';
import { NuevoSeguimiento } from './NuevoSeguimiento';
import { ObservacionesConsulta } from './ObservacionesConsulta';
import { ProximoPaso } from './ProximoPaso';
import detalle from './consulta-detail.module.css';
import styles from './ficha.module.css';

const iniciales = (nombre: string) =>
  nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

/**
 * Ficha de una Consulta (2026-11-18: reemplaza a la del Lead). Rediseño
 * 2026-12 (maqueta, pantalla 9): arriba quién es y cómo hablarle; la etapa
 * se cambia con un toque; el seguimiento se dicta o escribe y lo que sigue
 * queda agendado; al costado, el próximo paso y qué busca.
 */
export default async function ConsultaDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let consulta: Consulta;
  try {
    consulta = await apiGetServidor<Consulta>(`/consultas/${id}`);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) notFound();
    throw error;
  }
  const nombre = consulta.contacto?.nombreCompleto ?? 'Consulta';
  const telefono = consulta.contacto?.telefono ?? null;
  const whatsapp = numeroWhatsApp(telefono);
  const resumen = [
    resumenBusqueda(consulta),
    consulta.origen
      ? `llegó por ${consulta.origen.etiqueta} el ${formatDiaCorto(consulta.fecha)}`
      : `consulta del ${formatDiaCorto(consulta.fecha)}`,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div>
      <AnotarReciente
        href={`/comercial/consultas/${id}`}
        titulo={`Consulta · ${nombre}`}
        tipo="consulta"
      />
      <p className={detalle.breadcrumb}>
        <Link href="/comercial/consultas">← Volver a Consultas</Link>
      </p>

      <div className={styles.cabecera}>
        <span className={styles.avatarGrande} aria-hidden>
          {iniciales(nombre)}
        </span>
        <div className={styles.cabeceraTexto}>
          <h1>{nombre}</h1>
          <p>{resumen}</p>
          <Link href={`/comercial/contactos/${consulta.contactoId}`} className={styles.enlace}>
            Ver ficha del contacto
          </Link>
        </div>
        <div className={styles.contactar}>
          {whatsapp && (
            <a
              href={`https://wa.me/${whatsapp}`}
              target="_blank"
              rel="noreferrer"
              className={styles.botonWhatsapp}
            >
              WhatsApp
            </a>
          )}
          {telefono && (
            <a href={`tel:${telefono.replace(/[^\d+]/g, '')}`} className={styles.botonLlamar}>
              Llamar
            </a>
          )}
        </div>
      </div>

      <EtapaConsulta consulta={consulta} />

      <div className={styles.cuerpo}>
        <div className={styles.principal}>
          <NuevoSeguimiento consulta={consulta} />
          <InteraccionesContacto
            contactoId={consulta.contactoId}
            consultaFija={consulta.id}
            titulo="Historial"
            sinAlta
          />
        </div>
        <aside className={styles.lateral}>
          <ProximoPaso contactoId={consulta.contactoId} />
          <ConsultaCard consulta={consulta} titulo="Qué busca" sinObservaciones />
          <Link href="/productividad/presentaciones?nuevo=presentacion" className={styles.enlace}>
            Armarle una presentación →
          </Link>
          <ObservacionesConsulta consulta={consulta} />
          <Card title="Datos">
            <dl className={detalle.dl}>
              <dt>Prioridad</dt>
              <dd>{consulta.prioridad?.etiqueta ?? '—'}</dd>
              <dt>Cargada</dt>
              <dd>{formatFecha(consulta.createdAt)}</dd>
              {consulta.motivoPerdida && (
                <>
                  <dt>Motivo de pérdida</dt>
                  <dd>{consulta.motivoPerdida.etiqueta}</dd>
                </>
              )}
              {consulta.cerradoAt && (
                <>
                  <dt>Cerrada</dt>
                  <dd>{formatFecha(consulta.cerradoAt)}</dd>
                </>
              )}
            </dl>
          </Card>
        </aside>
      </div>
    </div>
  );
}

export const dynamic = 'force-dynamic';
