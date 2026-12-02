import { AnotarReciente } from '@/features/recientes/AnotarReciente';
import clsx from 'clsx';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ConsultaRapidaDialog } from '@/features/consulta-rapida/ConsultaRapidaDialog';
import { SaludarButton } from '@/features/cumpleanos/SaludarButton';
import { InteraccionesContacto } from '@/features/interacciones/InteraccionesContacto';
import { NotasPersonales } from '@/features/notas-personales/NotasPersonales';
import { ApiError } from '@/shared/lib/api/client';
import { apiGetServidor } from '@/shared/lib/api/server';
import type {
  AsignacionRol,
  Consulta,
  Contacto,
  Conversacion,
  Interaccion,
  PropiedadVinculada,
} from '@/shared/lib/api/types';
import { ESTADOS_CONSULTA_CERRADOS } from '@/shared/lib/consultas';
import {
  diasHastaCumpleanos,
  formatCumpleanos,
  linkWhatsApp,
  numeroWhatsApp,
} from '@/shared/lib/cumpleanos';
import { formatearCuit, formatearDni } from '@/shared/lib/documentos';
import { estadoPropiedad } from '@/shared/lib/estado-propiedad';
import { urlFotoPropiedad } from '@/shared/lib/fotos';
import { formatDia, formatFechaHora, formatMonto } from '@/shared/lib/format';
import { Avatar, Badge, Button } from '@/shared/ui';
import { AgenteAsignadoLabel } from '../../consultas/[id]/AgenteAsignadoLabel';
import { ConsultaCard } from '../ConsultaCard';
import { EtiquetaChip } from '@/features/etiquetas/EtiquetaChip';
import { EtiquetasContacto } from '@/features/etiquetas/EtiquetasContacto';
import { EditarContactoButton } from './EditarContactoButton';
import { GenerarResumenIaButton } from './GenerarResumenIaButton';
import styles from '../contacto-detail.module.css';

type Pestana = 'resumen' | 'consultas' | 'propiedades' | 'conversaciones' | 'notas';
const PESTANAS: Pestana[] = ['resumen', 'consultas', 'propiedades', 'conversaciones', 'notas'];

/**
 * Ficha de un Contacto (rediseño del 2026-11-18, pedido del usuario: "se
 * ven algo vacíos de encabezados y resultan confusos"). Arriba, todo lo
 * que hace falta para actuar: quién es, cómo hablarle (WhatsApp, llamar,
 * correo), su cumpleaños y lo más importante en números. Abajo, pestañas
 * en vez de una lista larga de secciones con "(0)"; las vacías no se
 * muestran en el Resumen.
 */
export default async function ContactoDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const { tab } = await searchParams;
  const pestana: Pestana = PESTANAS.includes(tab as Pestana) ? (tab as Pestana) : 'resumen';

  let contacto: Contacto;
  try {
    contacto = await apiGetServidor<Contacto>(`/contactos/${id}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
  const [consultas, conversaciones, roles, propiedades, interacciones] = await Promise.all([
    apiGetServidor<Consulta[]>(`/consultas?contactoId=${id}`),
    apiGetServidor<Conversacion[]>(`/conversaciones?contactoId=${id}`),
    apiGetServidor<AsignacionRol[]>(`/asignaciones-rol?contactoId=${id}`),
    apiGetServidor<PropiedadVinculada[]>(`/propiedades/vinculadas?contactoId=${id}`).catch(
      () => [] as PropiedadVinculada[],
    ),
    apiGetServidor<Interaccion[]>(`/interacciones?contactoId=${id}`).catch(
      () => [] as Interaccion[],
    ),
  ]);

  const abiertas = consultas.filter((c) => !ESTADOS_CONSULTA_CERRADOS.has(c.estado.codigo));
  const principal = abiertas[0] ?? null;
  const rolesVigentes = roles.filter((r) => !r.vigenteHasta);
  const ultimoContacto = interacciones[0]?.fecha ?? null;
  const cumpleanos = formatCumpleanos(contacto);
  const faltanDias = diasHastaCumpleanos(contacto);
  const sinDocumento = contacto.tipoDocumento?.codigo === 'SIN_DOC';
  const whatsapp = numeroWhatsApp(contacto.telefono) ? linkWhatsApp(contacto.telefono, '') : null;
  const direccion = [
    [contacto.direccionCalle, contacto.direccionAltura].filter(Boolean).join(' '),
    contacto.direccionBarrio,
    contacto.direccionZona,
  ]
    .filter(Boolean)
    .join(', ');
  const href = (p: Pestana) =>
    p === 'resumen' ? `/comercial/contactos/${id}` : `/comercial/contactos/${id}?tab=${p}`;
  const nuevaConsulta = (variante: 'primary' | 'secondary') => (
    <ConsultaRapidaDialog
      contacto={{ id, nombreCompleto: contacto.nombreCompleto }}
      trigger={<Button variant={variante}>Nueva consulta</Button>}
    />
  );

  const ETIQUETAS: Record<Pestana, string> = {
    resumen: 'Resumen',
    consultas: `Consultas (${consultas.length})`,
    propiedades: `Propiedades (${propiedades.length})`,
    conversaciones: `Conversaciones (${conversaciones.length})`,
    notas: 'Mis notas',
  };

  return (
    <div>
      <AnotarReciente
        href={`/comercial/contactos/${id}`}
        titulo={contacto.nombreCompleto}
        tipo="contacto"
      />
      <p className={styles.breadcrumb}>
        <Link href="/comercial/contactos">← Contactos</Link>
      </p>

      <header className={styles.ficha}>
        <div className={styles.fichaIdentidad}>
          <Avatar name={contacto.nombreCompleto} className={styles.fichaAvatar} />
          <div className={styles.fichaTexto}>
            <h1 className={styles.fichaNombre}>{contacto.nombreCompleto}</h1>
            <div className={styles.fichaChips}>
              {contacto.tipoPersona === 'JURIDICA' && <Badge variant="neutral">Empresa</Badge>}
              {sinDocumento && <Badge variant="neutral">Sin documentar</Badge>}
              <EtiquetasContacto
                key={rolesVigentes.map((r) => r.rol.codigo).join(',')}
                contactoId={id}
                etiquetas={rolesVigentes.map((r) => ({
                  codigo: r.rol.codigo,
                  etiqueta: r.rol.etiqueta,
                }))}
              />
            </div>
          </div>
          <div className={styles.fichaEditar}>
            <EditarContactoButton contacto={contacto} />
          </div>
        </div>

        <div className={styles.fichaAcciones}>
          {whatsapp && (
            <Button asChild variant="secondary" size="sm">
              <a href={whatsapp} target="_blank" rel="noreferrer">
                WhatsApp
              </a>
            </Button>
          )}
          {contacto.telefono && (
            <Button asChild variant="secondary" size="sm">
              <a href={`tel:${contacto.telefono.replace(/[^\d+]/g, '')}`}>Llamar</a>
            </Button>
          )}
          {contacto.email && (
            <Button asChild variant="secondary" size="sm">
              <a href={`mailto:${contacto.email}`}>Correo</a>
            </Button>
          )}
          <span className={styles.fichaAccionPrincipal}>{nuevaConsulta('primary')}</span>
        </div>

        <dl className={styles.fichaDatos}>
          <div>
            <dt>Teléfono</dt>
            <dd>{contacto.telefono ?? '—'}</dd>
          </div>
          <div>
            <dt>Correo</dt>
            <dd>{contacto.email ?? '—'}</dd>
          </div>
          <div>
            <dt>Cumpleaños</dt>
            <dd>{cumpleanos ?? <span className={styles.fichaFalta}>Sin cargar</span>}</dd>
          </div>
          <div>
            <dt>DNI</dt>
            <dd>
              {contacto.dni ? (
                formatearDni(contacto.dni)
              ) : (
                <span className={styles.fichaFalta}>Sin cargar</span>
              )}
            </dd>
          </div>
          <div>
            <dt>CUIT / CUIL</dt>
            <dd>
              {contacto.cuit ? (
                formatearCuit(contacto.cuit)
              ) : (
                <span className={styles.fichaFalta}>Sin cargar</span>
              )}
            </dd>
          </div>
          {!sinDocumento && !['DNI', 'CUIT'].includes(contacto.tipoDocumento?.codigo ?? '') && (
            <div>
              <dt>{contacto.tipoDocumento?.etiqueta ?? 'Documento'}</dt>
              <dd>{contacto.numeroDocumento}</dd>
            </div>
          )}
          {direccion && (
            <div>
              <dt>Dirección</dt>
              <dd>{direccion}</dd>
            </div>
          )}
        </dl>

        <div className={styles.fichaNumeros}>
          <span>
            <b>{abiertas.length}</b>{' '}
            {abiertas.length === 1 ? 'consulta abierta' : 'consultas abiertas'}
          </span>
          <span>
            <b>{propiedades.length}</b>{' '}
            {propiedades.length === 1 ? 'propiedad vinculada' : 'propiedades vinculadas'}
          </span>
          <span>
            Último contacto: {ultimoContacto ? <b>{formatDia(ultimoContacto)}</b> : 'nunca'}
          </span>
          {principal?.agenteAsignadoId && (
            <span>
              Lo sigue:{' '}
              <b>
                <AgenteAsignadoLabel usuarioId={principal.agenteAsignadoId} />
              </b>
            </span>
          )}
        </div>

        {faltanDias !== null && faltanDias <= 7 && (
          <div className={styles.fichaCumple}>
            <span>
              🎂{' '}
              {faltanDias === 0
                ? 'Hoy cumple años'
                : faltanDias === 1
                  ? 'Mañana cumple años'
                  : `Cumple años en ${faltanDias} días`}
            </span>
            <SaludarButton contacto={contacto} />
          </div>
        )}
      </header>

      <nav className={styles.fichaTabs} aria-label="Secciones del contacto">
        {PESTANAS.map((p) => (
          <Link
            key={p}
            href={href(p)}
            className={clsx(styles.fichaTab, p === pestana && styles.fichaTabActiva)}
            aria-current={p === pestana ? 'page' : undefined}
            scroll={false}
          >
            {ETIQUETAS[p]}
          </Link>
        ))}
      </nav>

      {pestana === 'resumen' && (
        <div className={styles.resumenGrid}>
          <div className={styles.resumenPrincipal}>
            <section className={styles.bloque}>
              <div className={styles.sectionHeader}>
                <h2>{principal ? 'Lo que busca ahora' : 'Consultas'}</h2>
                {consultas.length > 1 && (
                  <Link href={href('consultas')} className={styles.verMas}>
                    Ver las {consultas.length} consultas →
                  </Link>
                )}
              </div>
              {principal ? (
                <ConsultaCard consulta={principal} enlace />
              ) : (
                <div className={styles.vacioAccion}>
                  <p>
                    {consultas.length
                      ? 'No tiene consultas abiertas.'
                      : 'Todavía no consultó por ninguna propiedad.'}
                  </p>
                  {nuevaConsulta('secondary')}
                </div>
              )}
            </section>

            <section className={styles.bloque}>
              <InteraccionesContacto contactoId={id} consultas={consultas} />
            </section>
          </div>

          <aside className={styles.resumenLateral}>
            <section className={styles.bloque}>
              <h2>Quién es</h2>
              {contacto.notas ? (
                <p className={styles.notas}>{contacto.notas}</p>
              ) : (
                <p className={styles.empty}>
                  Anotá algo para recordarlo (cómo llegó, qué le importa): tocá Editar arriba.
                </p>
              )}
            </section>

            <section className={styles.bloque}>
              <div className={styles.sectionHeader}>
                <h2>Resumen con IA</h2>
                <GenerarResumenIaButton contactoId={id} tieneResumen={!!contacto.resumenIa} />
              </div>
              {contacto.resumenIa ? (
                <>
                  <p className={styles.notas}>{contacto.resumenIa}</p>
                  {contacto.resumenIaGeneradoEn && (
                    <p className={styles.rowMeta}>
                      Generado el {formatFechaHora(contacto.resumenIaGeneradoEn)}
                    </p>
                  )}
                </>
              ) : (
                <p className={styles.empty}>Un resumen de su historia con Bancora, a pedido.</p>
              )}
            </section>

            <section className={styles.bloque}>
              <div className={styles.sectionHeader}>
                <h2>Historial de etiquetas</h2>
              </div>
              <ul className={styles.list}>
                {roles.map((rol) => (
                  <li key={rol.id} className={styles.row}>
                    <EtiquetaChip codigo={rol.rol.codigo}>{rol.rol.etiqueta}</EtiquetaChip>
                    <span className={styles.rowMeta}>
                      {formatDia(rol.vigenteDesde)} →{' '}
                      {rol.vigenteHasta ? formatDia(rol.vigenteHasta) : 'hoy'}
                    </span>
                  </li>
                ))}
                {roles.length === 0 && (
                  <li className={styles.empty}>
                    Sin etiquetas todavía: se agregan arriba, junto al nombre.
                  </li>
                )}
              </ul>
            </section>
          </aside>
        </div>
      )}

      {pestana === 'consultas' && (
        <section>
          <div className={styles.sectionHeader}>
            <h2>Consultas</h2>
            {nuevaConsulta('secondary')}
          </div>
          <div className={styles.consultasList}>
            {consultas.map((consulta) => (
              <ConsultaCard key={consulta.id} consulta={consulta} enlace />
            ))}
            {consultas.length === 0 && (
              <p className={styles.empty}>Todavía no consultó por ninguna propiedad.</p>
            )}
          </div>
        </section>
      )}

      {pestana === 'propiedades' && (
        <section>
          {propiedades.length === 0 ? (
            <p className={styles.empty}>
              No es titular, no tiene contratos ni consultó por ninguna propiedad cargada.
            </p>
          ) : (
            <div className={styles.propiedadesGrid}>
              {propiedades.map((p) => {
                const estado = estadoPropiedad(p.estado);
                const ficha = `/propiedades/${p.id}`;
                return (
                  <div key={p.id} className={styles.propiedadCard}>
                    {p.portadaId ? (
                      // eslint-disable-next-line @next/next/no-img-element -- la API sirve la miniatura con sesión
                      <img
                        className={styles.propiedadFoto}
                        src={urlFotoPropiedad(p.id, p.portadaId, 'miniatura')}
                        alt=""
                        loading="lazy"
                      />
                    ) : (
                      <span className={styles.propiedadFoto} aria-hidden />
                    )}
                    <div className={styles.propiedadCuerpo}>
                      <Link href={ficha} className={styles.rowTitle}>
                        {p.direccionCalle} {p.direccionAltura}
                        {p.direccionUnidad ? `, ${p.direccionUnidad}` : ''}
                      </Link>
                      <span className={styles.leadCardMeta}>
                        <Badge variant={estado.variante}>{estado.etiqueta}</Badge>{' '}
                        {p.direccionBarrio ?? ''}
                      </span>
                      <span className={styles.leadCardMeta}>
                        {p.vinculos.map((v) => v.detalle).join(' · ')}
                      </span>
                      <span className={styles.propiedadAcciones}>
                        <Button size="sm" variant="ghost" asChild>
                          <Link href={ficha}>Ver propiedad</Link>
                        </Button>
                        <Button size="sm" variant="secondary" asChild>
                          <Link href={`${ficha}?tab=documentos`}>
                            Documentos ({p.cantidadDocumentos})
                          </Link>
                        </Button>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {consultas.some((c) => c.oferta) && (
            <div className={styles.bloqueSeparado}>
              <h2>Preguntó por</h2>
              <ul className={styles.list}>
                {consultas
                  .filter((c) => c.oferta)
                  .map((c) => (
                    <li key={c.id} className={styles.row}>
                      <Link href={`/propiedades/ofertas/${c.ofertaId}`} className={styles.rowTitle}>
                        {c.oferta!.propiedad
                          ? `${c.oferta!.propiedad.direccionCalle} ${c.oferta!.propiedad.direccionAltura}`
                          : (c.oferta!.codigoReferencia ?? 'Oferta')}
                      </Link>
                      <span className={styles.rowMeta}>
                        {c.oferta!.operacion?.etiqueta} ·{' '}
                        <span className={styles.tnum}>
                          {formatMonto(c.oferta!.precio, c.oferta!.moneda?.codigo)}
                        </span>
                      </span>
                    </li>
                  ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {pestana === 'conversaciones' && (
        <section>
          <ul className={styles.list}>
            {conversaciones.map((conv) => (
              <li key={conv.id} className={styles.row}>
                <Link href={`/comercial/conversaciones/${conv.id}`} className={styles.rowTitle}>
                  {conv.canal.etiqueta}{' '}
                  {conv.referenciaExterna ? `— ${conv.referenciaExterna}` : ''}
                </Link>
                <span className={styles.rowMeta}>
                  <span>{conv._count?.mensajes ?? 0} mensajes</span>
                  <span>{formatFechaHora(conv.updatedAt)}</span>
                </span>
              </li>
            ))}
            {conversaciones.length === 0 && (
              <li className={styles.empty}>No hay conversaciones importadas con este contacto.</li>
            )}
          </ul>
        </section>
      )}

      {pestana === 'notas' && (
        <section>
          <p className={styles.subtitle}>Solo las ves vos.</p>
          <NotasPersonales contactoId={id} />
        </section>
      )}
    </div>
  );
}

export const dynamic = 'force-dynamic';
