'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { Contrato, Propiedad, Titularidad } from '@/shared/lib/api/types';
import { formatDia, formatMonto } from '@/shared/lib/format';
import { varianteEstado } from '@/shared/lib/estado-variant';
import { urlFotoPropiedad } from '@/shared/lib/fotos';
import { CreditCardIcon, DollarSignIcon, FolderIcon, UsersIcon } from '@/shared/lib/icons';
import { Badge, Card, EmptyState, Tabs } from '@/shared/ui';
import { NuevaOfertaButton } from '../../ofertas/OfertaFormButton';
import { EditarPropiedadButton } from '../PropiedadFormButton';
import { ActivarAlquilerButton } from './ActivarAlquilerButton';
import { BitacoraPropiedad } from './BitacoraPropiedad';
import { EstadoPropiedadSelector } from './EstadoPropiedadSelector';
import { GaleriaPropiedad } from './GaleriaPropiedad';
import { NuevaTitularidadButton } from './NuevaTitularidadButton';
import { NuevoContratoButton } from './NuevoContratoButton';
import styles from './propiedad-detail.module.css';

const TABS = [
  { key: 'resumen', label: 'Resumen' },
  { key: 'galeria', label: 'Galería' },
  { key: 'caracteristicas', label: 'Características' },
  { key: 'ubicacion', label: 'Ubicación' },
  { key: 'propietarios', label: 'Propietarios' },
  { key: 'contratos', label: 'Contratos' },
  { key: 'alquiler', label: 'Alquiler' },
  { key: 'gastos', label: 'Gastos' },
  { key: 'liquidaciones', label: 'Liquidaciones' },
  { key: 'documentos', label: 'Documentos' },
  { key: 'historial', label: 'Historial' },
] as const;

/**
 * Tabs cuyo dominio de negocio todavía no existe en el backend (Etapa 3
 * solo implementó Propiedad de solo lectura — ver README del dominio
 * Operación Inmobiliaria). En vez de inventar datos, cada una muestra
 * honestamente que ese dominio no está implementado todavía, siguiendo el
 * mismo patrón que ya usan las páginas de Financiero/Reportes/Plataforma
 * y el principio de docs/00_6_DATA_PHILOSOPHY.md §1.1 ("si un dato no
 * representa algo real de la operación, no pertenece al sistema").
 */
const NO_IMPLEMENTADO: Record<string, { icon: typeof UsersIcon; title: string; description: string }> = {
  gastos: {
    icon: DollarSignIcon,
    title: 'Gastos no implementado',
    description: 'El dominio Financiero todavía no tiene pantallas funcionales — se construirá junto con Liquidaciones.',
  },
  liquidaciones: {
    icon: CreditCardIcon,
    title: 'Liquidaciones no implementado',
    description: 'El dominio Financiero todavía no tiene pantallas funcionales — se construirá junto con Gastos.',
  },
  documentos: {
    icon: FolderIcon,
    title: 'Documentos no implementado',
    description: 'El dominio Documentos/Archivos todavía no está implementado (docs/00_6_DATA_PHILOSOPHY.md §9-10).',
  },
};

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
  const noImplementado = NO_IMPLEMENTADO[tab];
  const titularesVigentes = titularidades.filter((t) => !t.vigenteHasta);
  const contratoConAlquiler = contratos.find((c) => c.alquiler);
  const contratoActivable = contratos.find(
    (c) => c.tipoContrato === 'LOCACION' && !c.alquiler && c.fechaInicio && new Date(c.fechaInicio) <= new Date(),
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
            {!propiedad.direccionBarrio && propiedad.direccionZona ? ` · ${propiedad.direccionZona}` : ''}
          </p>
        </div>
        <div className={styles.headerAcciones}>
          <EstadoPropiedadSelector propiedad={propiedad} />
          <EditarPropiedadButton propiedad={propiedad} />
        </div>
      </div>

      <Tabs tabs={[...TABS]} active={tab} onChange={setTab} />

      {tab === 'resumen' && (
        <div className={styles.grid}>
          {portadaId && (
            <Card className={styles.full}>
              <button type="button" className={styles.portadaBoton} onClick={() => setTab('galeria')} title="Ver galería">
                {/* eslint-disable-next-line @next/next/no-img-element -- la API sirve la foto ya optimizada y con sesión */}
                <img src={urlFotoPropiedad(propiedad.id, portadaId)} alt={`Portada de ${direccion}`} className={styles.portadaResumen} />
              </button>
              <p className={styles.portadaPie}>
                {cantidadFotos > 1 ? `${cantidadFotos} fotos — ` : ''}tocá la imagen para ver la galería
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
                  <Link href={`/operacion-inmobiliaria/ofertas/${oferta.id}`} className={styles.rowTitle}>
                    {oferta.operacion.etiqueta} — {formatMonto(oferta.precio, oferta.moneda.codigo)}
                  </Link>
                  <Badge variant={oferta.vigenteHasta ? 'neutral' : varianteEstado(oferta.estadoPublicacion.codigo)}>
                    {oferta.vigenteHasta ? 'Finalizada' : oferta.estadoPublicacion.etiqueta}
                  </Badge>
                </li>
              ))}
              {ofertas.length === 0 && <li className={styles.empty}>Sin Ofertas registradas sobre esta Propiedad.</li>}
            </ul>
          </Card>
          {!esTerreno && (
            <Card title="Gastos y servicios">
              <dl className={styles.dl}>
                <dt>Expensas</dt>
                <dd>{propiedad.expensasMonto ? formatMonto(propiedad.expensasMonto, propiedad.expensasMoneda?.codigo) : '—'}</dd>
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

      {tab === 'caracteristicas' && (
        <Card>
          <p className={styles.empty}>
            La composición física ya se ve en Resumen. Las características cualitativas (calefacción, orientación,
            amenities) no tienen todavía un campo propio en el modelo de Propiedad — se agregarán cuando el negocio lo
            requiera, en lugar de guardarse como texto libre (docs/00_6_DATA_PHILOSOPHY.md §16.1).
          </p>
        </Card>
      )}

      {tab === 'ubicacion' && (
        <Card>
          <p className={styles.direccionCompleta}>
            <b>{direccion}</b>
            {propiedad.direccionBarrio ? `, ${propiedad.direccionBarrio}` : ''} — San Carlos de Bariloche, Río Negro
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
        <Card>
          <div className={styles.sectionHeader}>
            <span className={styles.rowTitle}>Titularidad vigente: {titularesVigentes.reduce((s, t) => s + Number(t.porcentaje), 0)}%</span>
            <NuevaTitularidadButton propiedadId={propiedad.id} />
          </div>
          <ul className={styles.list}>
            {titularidades.map((t) => (
              <li key={t.id} className={styles.row}>
                <span className={styles.rowTitle}>{t.contacto.nombreCompleto}</span>
                <span className={styles.rowMeta}>
                  <Badge variant={t.vigenteHasta ? 'neutral' : 'success'}>{t.porcentaje}%</Badge>
                  <span>
                    desde {formatDia(t.vigenteDesde)}
                    {t.vigenteHasta ? ` hasta ${formatDia(t.vigenteHasta)}` : ' · vigente'}
                  </span>
                </span>
              </li>
            ))}
            {titularidades.length === 0 && <li className={styles.empty}>Sin Titularidad registrada — agregá el primer titular.</li>}
          </ul>
        </Card>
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
                  {c.tipoContrato === 'LOCACION' ? 'Locación' : 'Venta'} — firmado {formatDia(c.fechaFirma)}
                </span>
                <Badge variant={varianteEstado(c.estado)}>{c.estado.replace('_', ' ')}</Badge>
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
                {c.comisionPorcentaje && (
                  <>
                    <dt>Comisión Báncora</dt>
                    <dd>{c.comisionPorcentaje}%</dd>
                  </>
                )}
              </dl>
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
              </div>
              <p className={styles.rowMeta}>
                Contrato firmado {formatDia(contratoConAlquiler.fechaFirma)} —{' '}
                {contratoConAlquiler.partes.map((p) => `${p.rolEnContrato.etiqueta}: ${p.contacto.nombreCompleto}`).join(' · ')}
              </p>
              {contratoConAlquiler.alquiler.condicionesEconomicas
                .filter((ce) => !ce.vigenteHasta)
                .map((ce) => (
                  <dl key={ce.id} className={styles.dl}>
                    <dt>Monto vigente</dt>
                    <dd>{formatMonto(ce.monto, ce.moneda.codigo)}</dd>
                    <dt>Índice de actualización</dt>
                    <dd>{ce.indiceActualizacion?.etiqueta ?? 'Sin mecanismo pactado'}</dd>
                    <dt>Día de vencimiento</dt>
                    <dd>{ce.diaVencimiento}</dd>
                    <dt>Vigente desde</dt>
                    <dd>{formatDia(ce.vigenteDesde)}</dd>
                  </dl>
                ))}
            </div>
          ) : contratoActivable ? (
            <div>
              <p className={styles.empty}>
                El Contrato de locación firmado {formatDia(contratoActivable.fechaFirma)} cumple las condiciones de
                activación (Propietario, Inquilino y fecha de inicio alcanzados). Falta la primera condición económica.
              </p>
              <ActivarAlquilerButton contratoId={contratoActivable.id} />
            </div>
          ) : (
            <p className={styles.empty}>
              Todavía no hay un Contrato de locación en condiciones de activar un Alquiler sobre esta Propiedad.
            </p>
          )}
        </Card>
      )}

      {/* La key recarga la bitácora cuando cambia el estado desde el encabezado. */}
      {tab === 'historial' && <BitacoraPropiedad key={propiedad.estadoActualizadoEn ?? 'inicial'} propiedadId={propiedad.id} />}

      {noImplementado && (
        <EmptyState icon={noImplementado.icon} title={noImplementado.title} description={noImplementado.description} />
      )}
    </div>
  );
}
