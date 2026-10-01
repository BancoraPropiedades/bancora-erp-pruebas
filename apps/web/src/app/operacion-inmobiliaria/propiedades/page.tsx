import Link from 'next/link';
import { apiGetServidor } from '@/shared/lib/api/server';
import { urlFotoPropiedad } from '@/shared/lib/fotos';
import type { Propiedad } from '@/shared/lib/api/types';
import { BuildingIcon } from '@/shared/lib/icons';
import { Badge, EmptyState } from '@/shared/ui';
import styles from '../operacion-inmobiliaria.module.css';
import { NuevaPropiedadButton } from './PropiedadFormButton';

/**
 * Listado + búsqueda de Propiedades — la ficha de detalle
 * (`propiedades/[id]`) ya existía, sin ruta de listado (Etapa 2 del
 * roadmap, mismo gap que tenía Contactos). Alta desde acá (2026-09-30);
 * la edición está en la ficha.
 */
export default async function PropiedadesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const propiedades = await apiGetServidor<Propiedad[]>(`/propiedades${q ? `?q=${encodeURIComponent(q)}` : ''}`);

  return (
    <div>
      <div className={styles.header}>
        <div>
          <h1>Propiedades</h1>
          <p className={styles.subtitle}>Identidad física del inmueble — base de Ofertas, Titularidad y Contrato.</p>
        </div>
        <NuevaPropiedadButton />
      </div>

      <form className={styles.searchRow}>
        <input type="search" name="q" defaultValue={q ?? ''} placeholder="Buscar por calle, barrio o zona…" />
      </form>

      {propiedades.length === 0 ? (
        <EmptyState
          icon={BuildingIcon}
          title={q ? `Sin resultados para "${q}"` : 'Todavía no hay Propiedades'}
          description={q ? 'Probá con otra calle, barrio o zona.' : 'Cargá la primera con el botón "Nueva propiedad".'}
        />
      ) : (
        <table className={styles.table}>
          <colgroup>
            <col style={{ width: '72px' }} />
            <col />
            <col style={{ width: '13%' }} />
            <col style={{ width: '18%' }} />
            <col style={{ width: '20%' }} />
            <col style={{ width: '12%' }} />
          </colgroup>
          <thead>
            <tr>
              <th aria-label="Foto" />
              <th>Dirección</th>
              <th>Tipo</th>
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
        </table>
      )}
    </div>
  );
}

export const dynamic = 'force-dynamic';
