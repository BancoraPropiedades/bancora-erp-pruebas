import { AnotarReciente } from '@/features/recientes/AnotarReciente';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ApiError } from '@/shared/lib/api/client';
import { apiGetServidor } from '@/shared/lib/api/server';
import type { Consulta, Oferta } from '@/shared/lib/api/types';
import { varianteEstado } from '@/shared/lib/estado-variant';
import { formatDia, formatMonto } from '@/shared/lib/format';
import { Badge, Card } from '@/shared/ui';
import { OfertaActions } from './OfertaActions';
import styles from './oferta-detail.module.css';

export default async function OfertaDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let oferta: Oferta;
  try {
    oferta = await apiGetServidor<Oferta>(`/ofertas/${id}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
  const consultas = await apiGetServidor<Consulta[]>(`/consultas?ofertaId=${id}`);

  return (
    <div>
      <AnotarReciente
        href={`/propiedades/ofertas/${id}`}
        titulo={`${oferta.operacion.etiqueta} · ${[oferta.propiedad?.direccionCalle, oferta.propiedad?.direccionAltura].filter(Boolean).join(' ') || 'Oferta'}`}
        tipo="oferta"
      />
      <p className={styles.breadcrumb}>
        <Link href="/propiedades/ofertas">← Ofertas</Link>
      </p>
      <div className={styles.header}>
        <div>
          <h1>
            {oferta.propiedad?.direccionCalle} {oferta.propiedad?.direccionAltura}
            {oferta.propiedad?.direccionUnidad ? `, ${oferta.propiedad.direccionUnidad}` : ''}
          </h1>
          <p className={styles.subtitle}>
            {oferta.operacion.etiqueta} · {oferta.codigoReferencia ?? 'sin código'}
          </p>
        </div>
        <Badge variant={oferta.vigenteHasta ? 'neutral' : varianteEstado(oferta.estadoPublicacion.codigo)}>
          {oferta.vigenteHasta ? 'Finalizada' : oferta.estadoPublicacion.etiqueta}
        </Badge>
      </div>

      <div className={styles.grid}>
        <Card title="Datos de la Oferta">
          <dl className={styles.dl}>
            <dt>Precio</dt>
            <dd>{formatMonto(oferta.precio, oferta.moneda.codigo)}</dd>
            <dt>Vigente desde</dt>
            <dd>{formatDia(oferta.vigenteDesde)}</dd>
            {oferta.vigenteHasta && (
              <>
                <dt>Vigente hasta</dt>
                <dd>{formatDia(oferta.vigenteHasta)}</dd>
              </>
            )}
            {oferta.noNegociables && (
              <>
                <dt>No negociables</dt>
                <dd>{oferta.noNegociables}</dd>
              </>
            )}
            {oferta.condicionesComerciales && (
              <>
                <dt>Condiciones</dt>
                <dd>{oferta.condicionesComerciales}</dd>
              </>
            )}
            {oferta.linkPublicacion && (
              <>
                <dt>Publicación</dt>
                <dd>
                  <a href={oferta.linkPublicacion} target="_blank" rel="noopener noreferrer">
                    Abrir link ↗
                  </a>
                </dd>
              </>
            )}
          </dl>
          {oferta.caracteristicas.length > 0 && (
            <div className={styles.caracteristicas}>
              {oferta.caracteristicas.map((c) => (
                <Badge key={c.caracteristica.id} variant="info">
                  {c.caracteristica.etiqueta}
                </Badge>
              ))}
            </div>
          )}
        </Card>

        <OfertaActions oferta={oferta} />
      </div>

      <Card title={`Consultas interesadas (${consultas.length})`}>
        <ul className={styles.list}>
          {consultas.map((consulta) => (
            <li key={consulta.id} className={styles.row}>
              <Link href={`/comercial/contactos/${consulta.contactoId}`} className={styles.rowTitle}>
                {consulta.contacto?.nombreCompleto ?? 'Contacto'}
              </Link>
              <span className={styles.rowMeta}>
                <Badge variant={varianteEstado(consulta.estado.codigo)}>{consulta.estado.etiqueta}</Badge>
                <span>{formatDia(consulta.fecha)}</span>
              </span>
            </li>
          ))}
          {consultas.length === 0 && (
            <li className={styles.empty}>Ninguna Consulta registró interés explícito en esta Oferta todavía.</li>
          )}
        </ul>
      </Card>
    </div>
  );
}

export const dynamic = 'force-dynamic';
