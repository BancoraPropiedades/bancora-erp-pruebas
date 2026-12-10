'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { CobroProgramado, Contrato, Propiedad, Titularidad } from '@/shared/lib/api/types';
import { formatDia, formatMonto } from '@/shared/lib/format';
import { varianteEstado } from '@/shared/lib/estado-variant';
import { urlFotoPropiedad } from '@/shared/lib/fotos';
import { Badge, Card, Tabs } from '@/shared/ui';
import { NuevaOfertaButton } from '../ofertas/OfertaFormButton';
import { EditarPropiedadButton } from '../PropiedadFormButton';
import { ActivarAlquilerButton } from './ActivarAlquilerButton';
import { EliminarAlquilerButton } from './EliminarAlquilerButton';
import { ConfigurarAumentosButton, ProximoAumento, textoFrecuencia } from './AumentosAlquiler';
import { BitacoraPropiedad } from './BitacoraPropiedad';
import { CaracteristicasPropiedad } from './CaracteristicasPropiedad';
import { DocumentosPropiedad } from './DocumentosPropiedad';
import { GastosPropiedad } from './GastosPropiedad';
import { LiquidacionesPropiedad } from './LiquidacionesPropiedad';
import { NotasPersonales } from '@/features/notas-personales/NotasPersonales';
import { ArchivarPropiedadButton } from './ArchivarPropiedadButton';
import { EstadoPropiedadSelector } from './EstadoPropiedadSelector';
import { GaleriaPropiedad } from './GaleriaPropiedad';
import { EditarContratoButton } from './EditarContratoButton';
import { EditarPropietariosButton } from './EditarPropietariosButton';
import { NuevoContratoButton } from './NuevoContratoButton';
import { ContactoFila } from './ContactoFila';
import { inquilinosDe } from './ocupantes';
import styles from './propiedad-detail.module.css';

const TABS = [
  { key: 'resumen', label: 'Resumen' },
  { key: 'galeria', label: 'Galería' },
  { key: 'caracteristicas', label: 'Características' },
  { key: 'ubicacion', label: 'Ubicación' },
  { key: 'propietarios', label: 'Propietarios e inquilinos' },
  { key: 'contratos', label: 'Contratos' },
  { key: 'alquiler', label: 'Alquiler' },
  { key: 'gastos', label: 'Gastos' },
  { key: 'liquidaciones', label: 'Liquidaciones' },
  { key: 'documentos', label: 'Documentos' },
  { key: 'historial', label: 'Historial' },
] as const;

export function PropiedadDetail({
  propiedad,
  titularidades,
  contratos,
  tabInicial,
}: {
  propiedad: Propiedad;
  titularidades: Titularidad[];
  contratos: Contrato[];
  tabInicial?: string;
}) {
  const [tab, setTab] = useState<string>(tabInicial ?? 'resumen');
  const direccion = `${propiedad.direccionCalle} ${propiedad.direccionAltura}`;
  const esTerreno = propiedad.tipoPropiedad.codigo === 'terreno';
  const portadaId = propiedad.imagenes?.[0]?.id;
  const cantidadFotos = propiedad._count?.imagenes ?? 0;
  const ofertas = propiedad.ofertas ?? [];
  const titularesVigentes = titularidades.filter((t) => !t.vigenteHasta);
  const { actuales: ocupantesActuales, anteriores: ocupantesAnteriores } = inquilinosDe(contratos);
  const inquilinosActuales = ocupantesActuales.filter((o) => o.rolCodigo === 'inquilino');
  const contratoConAlquiler = contratos.find((c) => c.alquiler);
  const contratoActivable = contratos.find(
    (c) =>
      c.tipoContrato === 'LOCACION' &&
      !c.alquiler &&
      c.fechaInicio &&
      new Date(c.fechaInicio) <= new Date(),
  );

  return (
    <div>
      <div className={styles.header}>
        <div>
          <h1>
            {direccion}
            {propiedad.direccionUnidad ? `, ${propiedad.direccionUnidad}` : ''}
          </h1>
          <p className={styles.subtitle}>
            {propiedad.tipoPropiedad.etiqueta}
            {propiedad.direccionBarrio ? ` · ${propiedad.direccionBarrio}` : ''}
            {!propiedad.direccionBarrio && propiedad.direccionZona
              ? ` · ${propiedad.direccionZona}`
              : ''}
          </p>
          {(titularesVigentes.length > 0 || inquilinosActuales.length > 0) && (
            <p className={styles.personasLinea}>
              {titularesVigentes.length > 0 && (
                <span>
                  {titularesVigentes.length === 1 ? 'Propietario' : 'Propietarios'}:{' '}
                  {titularesVigentes.map((t, i) => (
                    <span key={t.id}>
                      {i > 0 && ', '}
                      <Link href={`/comercial/contactos/${t.contacto.id}`}>
                        {t.contacto.nombreCompleto}
                      </Link>
                    </span>
                  ))}
                </span>
              )}
              {inquilinosActuales.length > 0 && (
                <span>
                  {inquilinosActuales.length === 1 ? 'Inquilino' : 'Inquilinos'}:{' '}
                  {inquilinosActuales.map((o, i) => (
                    <span key={`${o.contratoId}-${o.contacto.id}`}>
                      {i > 0 && ', '}
                      <Link href={`/comercial/contactos/${o.contacto.id}`}>
                        {o.contacto.nombreCompleto}
                      </Link>
                    </span>
                  ))}
                  {inquilinosActuales[0]?.hasta &&
                    ` (hasta ${formatDia(inquilinosActuales[0].hasta)})`}
                </span>
              )}
            </p>
          )}
        </div>
        <div className={styles.headerAcciones}>
          <ArchivarPropiedadButton propiedad={propiedad} />
          <EstadoPropiedadSelector propiedad={propiedad} />
          <EditarPropiedadButton propiedad={propiedad} />
        </div>
      </div>
      {propiedad.archivadaAt && (
        <p className={styles.avisoArchivada}>
          Propiedad archivada: no aparece en el listado ni en los buscadores. Todo su historial
          sigue acá.
        </p>
      )}

      <Tabs tabs={[...TABS]} active={tab} onChange={setTab} />

      {tab === 'resumen' && (
        <div className={styles.grid}>
          {portadaId && (
            <Card className={styles.full}>
              <button
                type="button"
                className={styles.portadaBoton}
                onClick={() => setTab('galeria')}
                title="Ver galería"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- la API sirve la foto ya optimizada y con sesión */}
                <img
                  src={urlFotoPropiedad(propiedad.id, portadaId)}
                  alt={`Portada de ${direccion}`}
                  className={styles.portadaResumen}
                />
              </button>
              <p className={styles.portadaPie}>
                {cantidadFotos > 1 ? `${cantidadFotos} fotos — ` : ''}tocá la imagen para ver la
                galería
              </p>
            </Card>
          )}
          <Card title="Composición">
            <dl className={styles.dl}>
              <dt>Dormitorios</dt>
              <dd>{propiedad.dormitorios ?? '—'}</dd>
              <dt>Baños</dt>
              <dd>{propiedad.banos ?? '—'}</dd>
              <dt>Ambientes</dt>
              <dd>{propiedad.ambientes ?? '—'}</dd>
              <dt>Cocheras</dt>
              <dd>{propiedad.cocheras ?? '—'}</dd>
              <dt>m² cubiertos</dt>
              <dd>{propiedad.m2Cubiertos ?? '—'}</dd>
              <dt>m² totales</dt>
              <dd>{propiedad.m2Totales ?? '—'}</dd>
            </dl>
          </Card>
          <Card title={`Ofertas (${ofertas.length})`}>
            <div className={styles.sectionHeader}>
              <span />
              <NuevaOfertaButton propiedadId={propiedad.id} esTerreno={esTerreno} />
            </div>
            <ul className={styles.list}>
              {ofertas.map((oferta) => (
                <li key={oferta.id} className={styles.row}>
                  <Link href={`/propiedades/ofertas/${oferta.id}`} className={styles.rowTitle}>
                    {oferta.operacion.etiqueta} — {formatMonto(oferta.precio, oferta.moneda.codigo)}
                  </Link>
                  <Badge
                    variant={
                      oferta.vigenteHasta
                        ? 'neutral'
                        : varianteEstado(oferta.estadoPublicacion.codigo)
                    }
                  >
                    {oferta.vigenteHasta ? 'Finalizada' : oferta.estadoPublicacion.etiqueta}
                  </Badge>
                </li>
              ))}
              {ofertas.length === 0 && (
                <li className={styles.empty}>Sin Ofertas registradas sobre esta Propiedad.</li>
              )}
            </ul>
          </Card>
          {!esTerreno && (
            <Card title="Gastos y servicios">
              <dl className={styles.dl}>
                <dt>Expensas</dt>
                <dd>
                  {propiedad.expensasMonto
                    ? formatMonto(propiedad.expensasMonto, propiedad.expensasMoneda?.codigo)
                    : '—'}
                </dd>
                <dt>Servicios</dt>
                <dd>{propiedad.servicios ?? '—'}</dd>
              </dl>
            </Card>
          )}
          {!esTerreno && (
            <Card title="Acceso">
              <dl className={styles.dl}>
                <dt>Llaves</dt>
                <dd>{propiedad.ubicacionLlaves ?? '—'}</dd>
                <dt>Cómo entrar</dt>
                <dd className={styles.descripcion}>{propiedad.instruccionesAcceso ?? '—'}</dd>
              </dl>
            </Card>
          )}
          {propiedad.descripcion && (
            <Card title="Descripción" className={styles.full}>
              <p className={styles.descripcion}>{propiedad.descripcion}</p>
            </Card>
          )}
          {propiedad.notasInternas && (
            <Card title="Notas internas" className={styles.full}>
              <p className={styles.descripcion}>{propiedad.notasInternas}</p>
            </Card>
          )}
        </div>
      )}

      {tab === 'galeria' && <GaleriaPropiedad propiedadId={propiedad.id} />}

      {tab === 'caracteristicas' && <CaracteristicasPropiedad propiedad={propiedad} />}

      {tab === 'ubicacion' && (
        <Card>
          <p className={styles.direccionCompleta}>
            <b>{direccion}</b>
            {propiedad.direccionBarrio ? `, ${propiedad.direccionBarrio}` : ''} — San Carlos de
            Bariloche, Río Negro
          </p>
          <div className={styles.mapEmbed}>
            <iframe
              title={`Mapa de ${direccion}`}
              src={`https://www.google.com/maps?q=${encodeURIComponent(
                propiedad.latitud && propiedad.longitud
                  ? `${propiedad.latitud},${propiedad.longitud}`
                  : `${direccion}, ${propiedad.direccionBarrio ?? propiedad.direccionZona ?? ''}, San Carlos de Bariloche, Argentina`,
              )}&output=embed`}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        </Card>
      )}

      {tab === 'propietarios' && (
        <div className={styles.personas}>
          <Card title="Propietarios">
            <div className={styles.sectionHeader}>
              <span className={styles.rowMeta}>
                Titularidad vigente:{' '}
                {titularesVigentes.reduce((s, t) => s + Number(t.porcentaje), 0)}%
              </span>
              <EditarPropietariosButton propiedadId={propiedad.id} titulares={titularesVigentes} />
            </div>
            <ul className={styles.list}>
              {titularidades.map((t) => (
                <ContactoFila
                  key={t.id}
                  contacto={t.contacto}
                  meta={
                    <>
                      <Badge variant={t.vigenteHasta ? 'neutral' : 'success'}>
                        {t.porcentaje}%
                      </Badge>
                      <span>
                        desde {formatDia(t.vigenteDesde)}
                        {t.vigenteHasta ? ` hasta ${formatDia(t.vigenteHasta)}` : ''}
                      </span>
                    </>
                  }
                />
              ))}
              {titularidades.length === 0 && (
                <li className={styles.empty}>
                  Sin titularidad registrada: agregá el primer titular.
                </li>
              )}
            </ul>
          </Card>

          <Card title="Inquilinos">
            <ul className={styles.list}>
              {ocupantesActuales.map((o) => (
                <ContactoFila
                  key={`${o.contratoId}-${o.contacto.id}-${o.rolCodigo}`}
                  contacto={o.contacto}
                  meta={
                    <>
                      <Badge variant={o.rolCodigo === 'inquilino' ? 'success' : 'info'}>
                        {o.rol}
                      </Badge>
                      <span>
                        {o.desde ? `desde ${formatDia(o.desde)}` : 'sin fecha de inicio'}
                        {o.hasta ? ` hasta ${formatDia(o.hasta)}` : ''}
                      </span>
                    </>
                  }
                />
              ))}
              {ocupantesActuales.length === 0 && (
                <li className={styles.empty}>
                  No tiene un contrato de alquiler en curso. Se carga desde la pestaña Contratos.
                </li>
              )}
            </ul>
            {ocupantesAnteriores.length > 0 && (
              <details className={styles.anteriores}>
                <summary>Inquilinos anteriores ({ocupantesAnteriores.length})</summary>
                <ul className={styles.list}>
                  {ocupantesAnteriores.map((o) => (
                    <ContactoFila
                      key={`${o.contratoId}-${o.contacto.id}-${o.rolCodigo}`}
                      contacto={o.contacto}
                      meta={
                        <>
                          <Badge variant="neutral">{o.rol}</Badge>
                          <span>
                            {o.desde ? formatDia(o.desde) : '—'} →{' '}
                            {o.hasta ? formatDia(o.hasta) : '—'}
                          </span>
                        </>
                      }
                    />
                  ))}
                </ul>
              </details>
            )}
          </Card>
        </div>
      )}

      {tab === 'contratos' && (
        <div>
          <div className={styles.sectionHeader}>
            <span />
            <NuevoContratoButton propiedadId={propiedad.id} titularesVigentes={titularesVigentes} />
          </div>
          {contratos.map((c) => (
            <Card key={c.id} className={styles.contratoCard}>
              <div className={styles.contratoHead}>
                <span className={styles.rowTitle}>
                  {c.tipoContrato === 'LOCACION' ? 'Locación' : 'Venta'} — firmado{' '}
                  {formatDia(c.fechaFirma)}
                </span>
                <span className={styles.contratoAcciones}>
                  <Badge variant={varianteEstado(c.estado)}>{c.estado.replace('_', ' ')}</Badge>
                  <EditarContratoButton contrato={c} />
                </span>
              </div>
              <div className={styles.contratoPartes}>
                {c.partes.map((p) => (
                  <span key={p.id} className={styles.parteChip}>
                    {p.rolEnContrato.etiqueta}: {p.contacto.nombreCompleto}
                  </span>
                ))}
              </div>
              <dl className={styles.dl}>
                <dt>Vigencia</dt>
                <dd>
                  {formatDia(c.fechaInicio)} — {formatDia(c.fechaFin)}
                </dd>
                {c.depositoImporte && (
                  <>
                    <dt>Depósito</dt>
                    <dd>{formatMonto(c.depositoImporte, c.depositoMoneda?.codigo)}</dd>
                  </>
                )}
                {c.tipoContrato === 'LOCACION' && (
                  <>
                    <dt>Comisión Bancora</dt>
                    <dd>
                      {c.comisionTipo === 'FIJA'
                        ? `${formatMonto(c.comisionMonto, c.comisionMoneda?.codigo)} por mes`
                        : c.comisionTipo === 'UNICA'
                          ? `${formatMonto(c.comisionMonto, c.comisionMoneda?.codigo)} una vez · la paga el ${c.comisionPagador === 'PROPIETARIO' ? 'propietario' : 'inquilino'}`
                          : c.comisionTipo === 'NINGUNA'
                            ? 'Sin comisión'
                            : `${Number(c.comisionPorcentaje)}%`}
                    </dd>
                  </>
                )}
                {!!c.comisionBeneficiarios?.length && (
                  <>
                    <dt>Se queda la comisión</dt>
                    <dd>
                      {c.comisionBeneficiarios
                        .map((b) => `${b.contacto.nombreCompleto} (${Number(b.porcentaje).toLocaleString('es-AR')} %)`)
                        .join(' · ')}
                    </dd>
                  </>
                )}
              </dl>
              <AgendaCobros cobros={c.cobrosProgramados ?? []} />
              {c.tipoContrato === 'LOCACION' && !c.alquiler && (
                <p className={styles.aviso}>
                  {c.fechaInicio && new Date(c.fechaInicio) <= new Date()
                    ? 'Cumple las condiciones para activar el Alquiler — hacelo desde la pestaña Alquiler.'
                    : `El Alquiler se podrá activar cuando llegue la fecha de inicio (${formatDia(c.fechaInicio)}).`}
                </p>
              )}
            </Card>
          ))}
          {contratos.length === 0 && (
            <Card>
              <p className={styles.empty}>Sin Contratos registrados sobre esta Propiedad.</p>
            </Card>
          )}
        </div>
      )}

      {tab === 'alquiler' && (
        <Card>
          {contratoConAlquiler?.alquiler ? (
            <div>
              <div className={styles.sectionHeader}>
                <span className={styles.rowTitle}>Alquiler activo</span>
                <Badge variant="success">Activo</Badge>
                <EliminarAlquilerButton
                  contratoId={contratoConAlquiler.id}
                  direccion={`${direccion}${propiedad.direccionUnidad ? `, ${propiedad.direccionUnidad}` : ''}`}
                />
              </div>
              <p className={styles.rowMeta}>
                Contrato firmado {formatDia(contratoConAlquiler.fechaFirma)} —{' '}
                {contratoConAlquiler.partes
                  .map((p) => `${p.rolEnContrato.etiqueta}: ${p.contacto.nombreCompleto}`)
                  .join(' · ')}
              </p>
              {contratoConAlquiler.alquiler.condicionesEconomicas
                .filter((ce) => !ce.vigenteHasta)
                .map((ce) => (
                  <dl key={ce.id} className={styles.dl}>
                    <dt>Monto vigente</dt>
                    <dd>{formatMonto(ce.monto, ce.moneda.codigo)}</dd>
                    <dt>Aumentos</dt>
                    <dd>
                      {ce.frecuenciaAjusteMeses && ce.indiceActualizacion
                        ? `${ce.indiceActualizacion.codigo === 'porcentaje_fijo' ? `+${Number(ce.porcentajeAjuste)} %` : ce.indiceActualizacion.etiqueta}, ${textoFrecuencia(ce.frecuenciaAjusteMeses)}`
                        : (ce.indiceActualizacion?.etiqueta ?? 'Sin aumentos programados')}{' '}
                      <ConfigurarAumentosButton
                        contratoId={contratoConAlquiler.id}
                        condicion={ce}
                      />
                    </dd>
                    <dt>Día de vencimiento</dt>
                    <dd>{ce.diaVencimiento}</dd>
                    <dt>Vigente desde</dt>
                    <dd>{formatDia(ce.vigenteDesde)}</dd>
                  </dl>
                ))}
              <ProximoAumento contratoId={contratoConAlquiler.id} />
              {contratoConAlquiler.alquiler.condicionesEconomicas.length > 1 && (
                <div className={styles.formSection}>
                  <span className={styles.formSectionTitle}>Historial de montos</span>
                  <ul className={styles.cobrosLista}>
                    {contratoConAlquiler.alquiler.condicionesEconomicas.map((ce) => (
                      <li key={ce.id} className={styles.cobroItem}>
                        <span>
                          {formatDia(ce.vigenteDesde)} —{' '}
                          {ce.vigenteHasta ? formatDia(ce.vigenteHasta) : 'hoy'}
                          {ce.ajusteDetalle ? ` · ${ce.ajusteDetalle}` : ''}
                        </span>
                        <b>{formatMonto(ce.monto, ce.moneda.codigo)}</b>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : contratoActivable ? (
            <div>
              <p className={styles.empty}>
                El Contrato de locación firmado {formatDia(contratoActivable.fechaFirma)} cumple las
                condiciones de activación (Propietario, Inquilino y fecha de inicio alcanzados).
                Falta la primera condición económica.
              </p>
              <ActivarAlquilerButton contratoId={contratoActivable.id} />
            </div>
          ) : (
            <p className={styles.empty}>
              Todavía no hay un Contrato de locación en condiciones de activar un Alquiler sobre
              esta Propiedad.
            </p>
          )}
        </Card>
      )}

      {/* La key recarga la bitácora cuando cambia el estado desde el encabezado. */}
      {tab === 'gastos' && <GastosPropiedad propiedadId={propiedad.id} etiqueta={direccion} />}

      {tab === 'liquidaciones' && <LiquidacionesPropiedad propiedadId={propiedad.id} />}

      {tab === 'documentos' && <DocumentosPropiedad propiedadId={propiedad.id} />}

      {tab === 'historial' && (
        <>
          <BitacoraPropiedad
            key={propiedad.estadoActualizadoEn ?? 'inicial'}
            propiedadId={propiedad.id}
          />
          <h2 className={styles.seccionNotas}>Mis notas sobre esta propiedad</h2>
          <p className={styles.subtitle}>
            Solo las ves vos; la bitácora de arriba la ve todo el equipo.
          </p>
          <NotasPersonales propiedadId={propiedad.id} />
        </>
      )}
    </div>
  );
}

/** Depósito por persona y comisión única del contrato, con su estado (2026-12-02). */
function AgendaCobros({ cobros }: { cobros: CobroProgramado[] }) {
  const vigentes = cobros.filter((x) => x.estado !== 'ANULADO');
  if (!vigentes.length) return null;
  const hoy = new Date().toISOString().slice(0, 10);
  return (
    <div className={styles.formSection}>
      <span className={styles.formSectionTitle}>
        Cobros del contrato · <Link href="/financiero/por-cobrar">ver en Tesorería</Link>
      </span>
      <ul className={styles.cobrosLista}>
        {vigentes.map((x) => (
          <li key={x.id} className={styles.cobroItem}>
            <span>
              {x.concepto.codigo === 'comision' ? 'Comisión' : 'Depósito'} ·{' '}
              {x.contacto.nombreCompleto}
              {x.cuotas > 1 ? ` · cuota ${x.cuota}/${x.cuotas}` : ''} · vence{' '}
              {formatDia(x.vencimiento)}
            </span>
            <span>
              {formatMonto(x.importe, x.moneda.codigo)}{' '}
              {x.estado === 'COBRADO' ? (
                <Badge variant="success">cobrado</Badge>
              ) : x.vencimiento.slice(0, 10) < hoy ? (
                <Badge variant="danger">vencido</Badge>
              ) : (
                <Badge variant="neutral">pendiente</Badge>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
