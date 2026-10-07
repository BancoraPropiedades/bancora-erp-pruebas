import clsx from 'clsx';
import Link from 'next/link';
import { apiGetServidor } from '@/shared/lib/api/server';
import { urlFotoPropiedad } from '@/shared/lib/fotos';
import type { EstadoPropiedad, Propiedad } from '@/shared/lib/api/types';
import { estadoPropiedad, ESTADOS_PROPIEDAD } from '@/shared/lib/estado-propiedad';
import { BuildingIcon } from '@/shared/lib/icons';
import { Badge, DataTable, EmptyState } from '@/shared/ui';
import styles from '../operacion-inmobiliaria.module.css';
import { ImportarFeedButton } from './ImportarFeedButton';
import { NuevaPropiedadButton } from './PropiedadFormButton';

/**
 * Listado + búsqueda de Propiedades — la ficha de detalle
 * (`propiedades/[id]`) ya existía, sin ruta de listado (Etapa 2 del
 * roadmap, mismo gap que tenía Contactos). Alta desde acá (2026-09-30);
 * la edición está en la ficha.
 */
export default async function PropiedadesPage({ searchParams }: { searchParams: Promise<{ q?: string; estado?: string }> }) {
  const { q, estado: estadoTexto } = await searchParams;
  const estado = ESTADOS_PROPIEDAD.find((e) => e.valor === estadoTexto)?.valor;
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (estado) params.set('estado', estado);
  const propiedades = await apiGetServidor<Propiedad[]>(`/propiedades${params.size ? `?${params.toString()}` : ''}`);
  const hrefEstado = (valor?: EstadoPropiedad) => {
    const p = new URLSearchParams();
    if (q) p.set('q', q);
    if (valor) p.set('estado', valor);
    return p.size ? `/operacion-inmobiliaria/propiedades?${p.toString()}` : '/operacion-inmobiliaria/propiedades';
  };

  return (
    <div>
      <div className={styles.header}>
        <div>
          <h1>Propiedades</h1>
          <p className={styles.subtitle}>Identidad física del inmueble — base de Ofertas, Titularidad y Contrato.</p>
        </div>
        <div className={styles.headerAcciones}>
          <ImportarFeedButton />
          <NuevaPropiedadButton />
        </div>
      </div>

      <form className={styles.searchRow}>
        <input type="search" name="q" defaultValue={q ?? ''} placeholder="Buscar por calle, barrio o zona…" />
        {estado && <input type="hidden" name="estado" value={estado} />}
      </form>

      <div className={styles.filterRow}>
        <Link href={hrefEstado()} className={clsx(!estado && styles.filterActive)}>
          Todas
        </Link>
        {ESTADOS_PROPIEDAD.map((e) => (
          <Link key={e.valor} href={hrefEstado(e.valor)} className={clsx(estado === e.valor && styles.filterActive)}>
            {e.etiqueta}
          </Link>
        ))}
      </div>

      {propiedades.length === 0 ? (
        <EmptyState
          icon={BuildingIcon}
          title={q ? `Sin resultados para "${q}"` : estado ? `No hay propiedades en estado ${estadoPropiedad(estado).etiqueta.toLowerCase()}` : 'Todavía no hay Propiedades'}
          description={q ? 'Probá con otra calle, barrio o zona.' : 'Cargá la primera con el botón "Nueva propiedad".'}
        />
      ) : (
        <DataTable minWidth={820}>
          <colgroup>
            <col style={{ width: '72px' }} />
            <col />
            <col style={{ width: '13%' }} />
            <col style={{ width: '11%' }} />
            <col style={{ width: '18%' }} />
            <col style={{ width: '20%' }} />
            <col style={{ width: '12%' }} />
          </colgroup>
          <thead>
            <tr>
              <th aria-label="Foto" />
              <th>Dirección</th>
              <th>Tipo</th>
              <th>Estado</th>
              <th>Barrio / Zona</th>
              <th>Composición</th>
              <th>Ofertas</th>
            </tr>
          </thead>
          <tbody>
            {propiedades.map((propiedad) => (
              <tr key={propiedad.id}>
                <td>
                  {propiedad.imagenes?.[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element -- la API sirve la foto ya optimizada y con sesión
                    <img className={styles.miniatura} src={urlFotoPropiedad(propiedad.id, propiedad.imagenes[0].id)} alt="" loading="lazy" />
                  ) : (
                    <span className={styles.miniaturaVacia} />
                  )}
                </td>
                <td>
                  <Link href={`/operacion-inmobiliaria/propiedades/${propiedad.id}`}>
                    {propiedad.direccionCalle} {propiedad.direccionAltura}
                    {propiedad.direccionUnidad ? `, ${propiedad.direccionUnidad}` : ''}
                  </Link>
                </td>
                <td>{propiedad.tipoPropiedad.etiqueta}</td>
                <td>
                  <Badge variant={estadoPropiedad(propiedad.estado).variante}>{estadoPropiedad(propiedad.estado).etiqueta}</Badge>
                </td>
                <td>{propiedad.direccionBarrio ?? propiedad.direccionZona ?? '—'}</td>
                <td>
                  {propiedad.dormitorios ?? '—'} dorm. · {propiedad.banos ?? '—'} baños · {propiedad.ambientes ?? '—'} amb.
                  {propiedad.cocheras ? ` · ${propiedad.cocheras} coch.` : ''}
                </td>
                <td>
                  <Badge>{propiedad._count?.ofertas ?? 0}</Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
    </div>
  );
}

export const dynamic = 'force-dynamic';
