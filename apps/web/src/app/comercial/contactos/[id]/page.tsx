import { AnotarReciente } from '@/features/recientes/AnotarReciente';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ApiError } from '@/shared/lib/api/client';
import { apiGetServidor } from '@/shared/lib/api/server';
import type { AsignacionRol, Consulta, Contacto, Conversacion, Lead, Oferta, PropiedadVinculada } from '@/shared/lib/api/types';
import { InteraccionesContacto } from '@/features/interacciones/InteraccionesContacto';
import { NotasPersonales } from '@/features/notas-personales/NotasPersonales';
import { estadoPropiedad } from '@/shared/lib/estado-propiedad';
import { urlFotoPropiedad } from '@/shared/lib/fotos';
import { varianteEstado } from '@/shared/lib/estado-variant';
import { formatDia, formatFecha, formatFechaHora, formatMonto } from '@/shared/lib/format';
import { Badge, Button } from '@/shared/ui';
import { ConsultaCard } from '../ConsultaCard';
import { NuevaConsultaButton } from '../NuevaConsultaButton';
import { NuevoLeadButton } from '../../leads/NuevoLeadButton';
import { AgenteAsignadoLabel } from '../../leads/[id]/AgenteAsignadoLabel';
import { AsignarRolButton } from './AsignarRolButton';
import { QuitarRolButton } from './QuitarRolButton';
import { EditarContactoButton } from './EditarContactoButton';
import { GenerarResumenIaButton } from './GenerarResumenIaButton';
import styles from '../contacto-detail.module.css';

export default async function ContactoDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let contacto: Contacto;
  try {
    contacto = await apiGetServidor<Contacto>(`/contactos/${id}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
  const [leads, consultas, conversaciones, roles, propiedades] = await Promise.all([
    apiGetServidor<Lead[]>(`/leads?contactoId=${id}`),
    apiGetServidor<Consulta[]>(`/consultas?contactoId=${id}`),
    apiGetServidor<Conversacion[]>(`/conversaciones?contactoId=${id}`),
    apiGetServidor<AsignacionRol[]>(`/asignaciones-rol?contactoId=${id}`),
    // Propiedades de las que es titular, las de sus contratos y por las que consultó (2026-11-12).
    apiGetServidor<PropiedadVinculada[]>(`/propiedades/vinculadas?contactoId=${id}`).catch(() => [] as PropiedadVinculada[]),
  ]);

  // Bancora no modela "Ofertas de un Contacto" directo — la única relación
  // real hoy es vía Consulta.oferta ("interés explícito" en una Oferta
  // puntual, ver ConsultaCard). Se deriva acá, sin pedir nada nuevo a la
  // API: ya viene incluida en cada Consulta.
  const ofertasRelacionadas = Array.from(
    new Map(consultas.filter((c): c is Consulta & { oferta: Oferta } => !!c.oferta).map((c) => [c.oferta.id, c.oferta])).values(),
  );

  const direccion = [contacto.direccionCalle, contacto.direccionAltura].filter(Boolean).join(' ') || null;
  const direccionCompleta = [direccion, contacto.direccionBarrio, contacto.direccionZona].filter(Boolean).join(', ') || null;

  return (
    <div>
      <AnotarReciente href={`/comercial/contactos/${id}`} titulo={contacto.nombreCompleto} tipo="contacto" />
      <p className={styles.breadcrumb}>
        <Link href="/comercial/contactos">← Contactos</Link>
      </p>
      <div className={styles.sectionHeader}>
        <div>
          <h1>{contacto.nombreCompleto}</h1>
          <p className={styles.subtitle}>
            {contacto.tipoDocumento?.etiqueta ?? 'Doc.'} {contacto.numeroDocumento}
            {contacto.telefono && ` · ${contacto.telefono}`}
            {contacto.email && ` · ${contacto.email}`}
            {direccionCompleta && ` · ${direccionCompleta}`}
          </p>
        </div>
        <EditarContactoButton contacto={contacto} />
      </div>

      {leads.length > 1 && (
        <p className={styles.aviso}>Este Contacto tiene {leads.length} Leads simultáneos — no es un error.</p>
      )}

      <div className={styles.section}>
        <h2>Tu resumen</h2>
        {contacto.notas ? (
          <p className={styles.notas}>{contacto.notas}</p>
        ) : (
          <p className={styles.empty}>Todavía no escribiste nada para recordar quién es este Contacto — editalo desde el botón de arriba.</p>
        )}
      </div>

      <div className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2>Resumen con IA</h2>
          <GenerarResumenIaButton contactoId={id} tieneResumen={!!contacto.resumenIa} />
        </div>
        {contacto.resumenIa ? (
          <div className={styles.ledger}>
            <p className={styles.notas}>{contacto.resumenIa}</p>
            {contacto.resumenIaGeneradoEn && (
              <p className={styles.rowMeta}>Generado el {formatFechaHora(contacto.resumenIaGeneradoEn)}</p>
            )}
          </div>
        ) : (
          <p className={styles.empty}>Sin generar todavía.</p>
        )}
      </div>

      <div className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2>Roles de Contacto ({roles.length})</h2>
          <AsignarRolButton contactoId={id} />
        </div>
        <ul className={styles.list}>
          {roles.map((rol) => (
            <li key={rol.id} className={styles.row}>
              <span className={styles.rowTitle}>{rol.rol.etiqueta}</span>
              <span className={styles.rowMeta}>
                <Badge variant={rol.vigenteHasta ? 'neutral' : 'success'}>{rol.vigenteHasta ? 'Cerrado' : 'Vigente'}</Badge>
                <span>
                  desde {formatDia(rol.vigenteDesde)}
                  {rol.vigenteHasta ? ` hasta ${formatDia(rol.vigenteHasta)}` : ''}
                </span>
                {!rol.vigenteHasta && <QuitarRolButton asignacionId={rol.id} rolEtiqueta={rol.rol.etiqueta} />}
              </span>
            </li>
          ))}
          {roles.length === 0 && <li className={styles.empty}>Sin roles asignados todavía.</li>}
        </ul>
      </div>

      <div className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2>Leads ({leads.length})</h2>
          <NuevoLeadButton contactoId={id} contactoNombre={contacto.nombreCompleto} triggerVariant="secondary" />
        </div>
        <div className={styles.leadsGrid}>
          {leads.map((lead) => (
            <Link key={lead.id} href={`/comercial/leads/${lead.id}`} className={styles.leadCard}>
              <span className={styles.leadCardFila}>
                <Badge variant={varianteEstado(lead.estado.codigo)}>{lead.estado.etiqueta}</Badge>
                <span>{lead.origen.etiqueta}</span>
                <span className={styles.leadCardMeta}>desde {formatFecha(lead.createdAt)}</span>
              </span>
              <span className={lead.descripcion ? styles.leadCardDescripcion : styles.leadCardMeta}>
                {lead.descripcion ?? 'Sin descripción de qué busca.'}
              </span>
              <span className={styles.leadCardMeta}>
                Agente: <AgenteAsignadoLabel usuarioId={lead.agenteAsignadoId} />
              </span>
            </Link>
          ))}
          {leads.length === 0 && <p className={styles.empty}>Este Contacto todavía no tiene Leads.</p>}
        </div>
      </div>

      <div className={styles.section}>
        <InteraccionesContacto contactoId={id} leads={leads} />
      </div>

      <div className={styles.section}>
        <h2>Mis notas sobre este contacto</h2>
        <p className={styles.subtitle}>Solo las ves vos.</p>
        <NotasPersonales contactoId={id} />
      </div>

      <div className={styles.section}>
        <h2>Propiedades vinculadas ({propiedades.length})</h2>
        {propiedades.length === 0 ? (
          <p className={styles.empty}>
            No es titular, no tiene contratos ni consultó por ninguna propiedad cargada. Los archivos de una propiedad se
            suben en su pestaña Documentos.
          </p>
        ) : (
          <div className={styles.propiedadesGrid}>
            {propiedades.map((p) => {
              const estado = estadoPropiedad(p.estado);
              const href = `/propiedades/${p.id}`;
              return (
                <div key={p.id} className={styles.propiedadCard}>
                  {p.portadaId ? (
                    // eslint-disable-next-line @next/next/no-img-element -- la API sirve la miniatura con sesión
                    <img className={styles.propiedadFoto} src={urlFotoPropiedad(p.id, p.portadaId, 'miniatura')} alt="" loading="lazy" />
                  ) : (
                    <span className={styles.propiedadFoto} aria-hidden />
                  )}
                  <div className={styles.propiedadCuerpo}>
                    <Link href={href} className={styles.rowTitle}>
                      {p.direccionCalle} {p.direccionAltura}
                      {p.direccionUnidad ? `, ${p.direccionUnidad}` : ''}
                    </Link>
                    <span className={styles.leadCardMeta}>
                      <Badge variant={estado.variante}>{estado.etiqueta}</Badge> {p.direccionBarrio ?? ''}
                    </span>
                    <span className={styles.leadCardMeta}>{p.vinculos.map((v) => v.detalle).join(' · ')}</span>
                    <span className={styles.propiedadAcciones}>
                      <Button size="sm" variant="ghost" asChild>
                        <Link href={href}>Ver propiedad</Link>
                      </Button>
                      <Button size="sm" variant="secondary" asChild>
                        <Link href={`${href}?tab=documentos`}>Documentos ({p.cantidadDocumentos})</Link>
                      </Button>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2>Consultas ({consultas.length})</h2>
          <NuevaConsultaButton contactoId={id} leadsDelContacto={leads} />
        </div>
        <div className={styles.consultasList}>
          {consultas.map((consulta) => (
            <ConsultaCard key={consulta.id} consulta={consulta} leadsDelContacto={leads} />
          ))}
          {consultas.length === 0 && <p className={styles.empty}>Este Contacto todavía no tiene Consultas.</p>}
        </div>
      </div>

      <div className={styles.section}>
        <h2>Conversaciones ({conversaciones.length})</h2>
        <div className={styles.ledger}>
          <ul className={styles.list}>
            {conversaciones.map((conv) => (
              <li key={conv.id} className={styles.row}>
                <Link href={`/comercial/conversaciones/${conv.id}`} className={styles.rowTitle}>
                  {conv.canal.etiqueta} {conv.referenciaExterna ? `— ${conv.referenciaExterna}` : ''}
                </Link>
                <span className={styles.rowMeta}>
                  <span>{conv._count?.mensajes ?? 0} mensajes</span>
                  <span>{formatFechaHora(conv.updatedAt)}</span>
                </span>
              </li>
            ))}
            {conversaciones.length === 0 && <li className={styles.empty}>Este Contacto todavía no tiene Conversaciones.</li>}
          </ul>
        </div>
      </div>

      {ofertasRelacionadas.length > 0 && (
        <div className={styles.section}>
          <h2>Ofertas de interés ({ofertasRelacionadas.length})</h2>
          <div className={styles.ledger}>
            {/* `Consulta.oferta` viaja con include plano (ver consultas.service.ts) — solo
                trae los campos escalares de Oferta, no sus relaciones (operacion/moneda/
                estadoPublicacion vienen `undefined` acá). La ficha completa de cada Oferta
                sí las resuelve — por eso este bloque es solo el link, sin badges inventados. */}
            <ul className={styles.list}>
              {ofertasRelacionadas.map((oferta) => (
                <li key={oferta.id} className={styles.row}>
                  <Link href={`/propiedades/ofertas/${oferta.id}`} className={styles.rowTitle}>
                    {oferta.codigoReferencia ?? `Oferta ${oferta.id.slice(0, 8)}`}
                  </Link>
                  <span className={styles.rowMeta}>
                    <span className={styles.tnum}>{formatMonto(oferta.precio)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

export const dynamic = 'force-dynamic';
