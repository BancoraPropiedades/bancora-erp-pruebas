import clsx from 'clsx';
import Link from 'next/link';
import { ApiError } from '@/shared/lib/api/client';
import { apiGetServidor } from '@/shared/lib/api/server';
import { urlFotoPropiedad } from '@/shared/lib/fotos';
import type { CatalogoValor, EstadoPropiedad, Propiedad } from '@/shared/lib/api/types';
import { estadoPropiedad, ESTADOS_PROPIEDAD } from '@/shared/lib/estado-propiedad';
import { formatDia, formatMonto } from '@/shared/lib/format';
import { BuildingIcon } from '@/shared/lib/icons';
import { Badge, DataTable, dataTable, EmptyState } from '@/shared/ui';
import styles from './propiedades.module.css';
import { ImportarFeedButton } from './ImportarFeedButton';
import { RevisarWebButton } from './RevisarWebButton';
import { NuevaPropiedadButton } from './PropiedadFormButton';

/** Filtros que viajan en la URL (2026-10-10): se pueden compartir y sobreviven al "atrás". */
const FILTROS = ['q', 'tipo', 'operacion', 'barrio', 'precioMin', 'precioMax', 'moneda', 'archivadas'] as const;
type Filtros = Partial<Record<(typeof FILTROS)[number] | 'estado', string>>;

/**
 * Listado + búsqueda de Propiedades — la ficha de detalle
 * (`propiedades/[id]`) ya existía, sin ruta de listado (Etapa 2 del
 * roadmap, mismo gap que tenía Contactos). Alta desde acá (2026-09-30);
 * la edición está en la ficha. Filtros por tipo, operación, barrio y precio
 * desde 2026-10-10 (los aplica la API). Desde 2026-10-28 los chips de estado
 * muestran cuántas hay en cada uno (con el resto de los filtros aplicados):
 * por eso el estado se filtra acá y no en la API.
 */
export default async function PropiedadesPage({ searchParams }: { searchParams: Promise<Filtros> }) {
  const filtros = await searchParams;
  const estado = ESTADOS_PROPIEDAD.find((e) => e.valor === filtros.estado)?.valor;
  // El precio solo filtra con una moneda; sin precio, la moneda no se manda.
  const hayPrecio = Boolean(filtros.precioMin?.trim() || filtros.precioMax?.trim());
  const params = new URLSearchParams();
  for (const clave of FILTROS) {
    const valor = filtros[clave]?.trim();
    if (!valor || (clave === 'moneda' && !hayPrecio)) continue;
    params.set(clave, valor);
  }
  const [tipos, barrios] = await Promise.all([
    apiGetServidor<CatalogoValor[]>('/catalogos/tipo_propiedad').catch(() => [] as CatalogoValor[]),
    apiGetServidor<{ barrio: string; cantidad: number }[]>('/propiedades/barrios').catch(
      () => [] as { barrio: string; cantidad: number }[],
    ),
  ]);
  let todas: Propiedad[] = [];
  let errorFiltro: string | null = null;
  try {
    todas = await apiGetServidor<Propiedad[]>(`/propiedades${params.size ? `?${params.toString()}` : ''}`);
  } catch (err) {
    // Un filtro inválido (precio "desde" mayor que "hasta", etc.) no rompe la página.
    if (!(err instanceof ApiError) || err.status !== 400) throw err;
    errorFiltro = err.message;
  }
  const verArchivadas = filtros.archivadas === 'true';
  const hayFiltros = FILTROS.some((c) => c !== 'moneda' && c !== 'archivadas' && filtros[c]?.trim());
  const propiedades = estado ? todas.filter((p) => p.estado === estado) : todas;
  const cantidadPorEstado = (valor: EstadoPropiedad) => todas.filter((p) => p.estado === valor).length;

  const hrefEstado = (valor?: EstadoPropiedad) => {
    const p = new URLSearchParams(params);
    p.delete('estado');
    if (valor) p.set('estado', valor);
    return p.size ? `/propiedades?${p.toString()}` : '/propiedades';
  };

  return (
    <div>
      <div className={styles.header}>
        <div>
          <h1>{verArchivadas ? 'Propiedades archivadas' : 'Propiedades'}</h1>
          <p className={styles.subtitle}>
            {verArchivadas
              ? 'Fuera del listado y de los buscadores, con todo su historial. Desde la ficha se desarchivan.'
              : 'Identidad física del inmueble — base de Ofertas, Titularidad y Contrato.'}{' '}
            <Link href={verArchivadas ? '/propiedades' : '/propiedades?archivadas=true'}>
              {verArchivadas ? 'Volver al listado' : 'Ver archivadas'}
            </Link>
          </p>
        </div>
        <div className={styles.headerAcciones}>
          <RevisarWebButton />
          <ImportarFeedButton />
          <NuevaPropiedadButton />
        </div>
      </div>

      <form className={styles.filtros}>
        <label className={styles.filtroBusqueda}>
          Buscar
          <input type="search" name="q" defaultValue={filtros.q ?? ''} placeholder="Dirección, título, etiqueta, barrio o código…" />
        </label>
        <label>
          Tipo
          <select name="tipo" defaultValue={filtros.tipo ?? ''}>
            <option value="">Todos</option>
            {tipos.map((t) => (
              <option key={t.id} value={t.codigo}>
                {t.etiqueta}
              </option>
            ))}
          </select>
        </label>
        <label>
          Operación
          <select name="operacion" defaultValue={filtros.operacion ?? ''}>
            <option value="">Venta o alquiler</option>
            <option value="venta">Venta</option>
            <option value="alquiler">Alquiler</option>
          </select>
        </label>
        <label>
          Barrio
          <select name="barrio" defaultValue={filtros.barrio ?? ''}>
            <option value="">Todos</option>
            {barrios.map((b) => (
              <option key={b.barrio} value={b.barrio}>
                {b.barrio} ({b.cantidad})
              </option>
            ))}
          </select>
        </label>
        <fieldset className={styles.filtroPrecio}>
          <legend>Precio</legend>
          <select name="moneda" defaultValue={filtros.moneda ?? 'USD'} aria-label="Moneda">
            <option value="USD">USD</option>
            <option value="ARS">ARS</option>
          </select>
          <input
            type="number"
            name="precioMin"
            min={0}
            step="any"
            defaultValue={filtros.precioMin ?? ''}
            placeholder="Desde"
            aria-label="Precio desde"
          />
          <input
            type="number"
            name="precioMax"
            min={0}
            step="any"
            defaultValue={filtros.precioMax ?? ''}
            placeholder="Hasta"
            aria-label="Precio hasta"
          />
        </fieldset>
        {estado && <input type="hidden" name="estado" value={estado} />}
        {verArchivadas && <input type="hidden" name="archivadas" value="true" />}
        <div className={styles.filtroAcciones}>
          <button type="submit" className={styles.botonFiltrar}>
            Filtrar
          </button>
          {(hayFiltros || estado) && (
            <Link href="/propiedades" className={styles.limpiarFiltros}>
              Limpiar
            </Link>
          )}
        </div>
      </form>

      <div className={clsx(styles.filterRow, styles.filtroEstados)} role="group" aria-label="Filtrar por estado">
        <Link href={hrefEstado()} className={clsx(!estado && styles.filterActive)}>
          Todas <span className={styles.cantidadEstado}>{todas.length}</span>
        </Link>
        {ESTADOS_PROPIEDAD.map((e) => (
          <Link key={e.valor} href={hrefEstado(e.valor)} className={clsx(estado === e.valor && styles.filterActive)}>
            <span className={clsx(styles.puntoEstado, styles[`punto_${e.variante}`])} aria-hidden />
            {e.etiqueta} <span className={styles.cantidadEstado}>{cantidadPorEstado(e.valor)}</span>
          </Link>
        ))}
      </div>

      {errorFiltro ? (
        <p className={styles.errorFiltro}>{errorFiltro}</p>
      ) : (
        <p className={styles.resultados}>
          {propiedades.length} {propiedades.length === 1 ? 'propiedad' : 'propiedades'}
          {hayFiltros || estado ? ' con estos filtros' : ''}
        </p>
      )}

      {errorFiltro ? null : propiedades.length === 0 ? (
        <EmptyState
          icon={BuildingIcon}
          title={hayFiltros || estado ? 'Ninguna propiedad cumple estos filtros' : 'Todavía no hay Propiedades'}
          description={
            hayFiltros || estado
              ? 'Probá ampliando el precio, con otro barrio o con "Limpiar".'
              : 'Cargá la primera con el botón "Nueva propiedad".'
          }
        />
      ) : (
        <DataTable minWidth={960}>
          <colgroup>
            <col className={styles.columnaPortada} />
            <col />
            <col style={{ width: '12%' }} />
            <col style={{ width: '13%' }} />
            <col style={{ width: '19%' }} />
            <col style={{ width: '16%' }} />
          </colgroup>
          <thead>
            <tr>
              <th aria-label="Foto" />
              <th>Dirección</th>
              <th>Tipo</th>
              <th>Estado</th>
              <th>Composición</th>
              <th>Precio vigente</th>
            </tr>
          </thead>
          <tbody>
            {propiedades.map((propiedad) => (
              <tr key={propiedad.id}>
                <td>
                  {propiedad.imagenes?.[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element -- la API sirve la foto ya optimizada y con sesión
                    <img
                      className={styles.miniatura}
                      src={urlFotoPropiedad(propiedad.id, propiedad.imagenes[0].id, 'miniatura')}
                      alt={`Portada de ${propiedad.direccionCalle} ${propiedad.direccionAltura}`}
                      loading="lazy"
                    />
                  ) : (
                    <span className={styles.miniaturaVacia}>Sin foto</span>
                  )}
                </td>
                <td>
                  <Link href={`/propiedades/${propiedad.id}`}>
                    {propiedad.direccionCalle} {propiedad.direccionAltura}
                    {propiedad.direccionUnidad ? `, ${propiedad.direccionUnidad}` : ''}
                  </Link>
                  {(propiedad.tituloInterno || propiedad.direccionBarrio || propiedad.direccionZona) && (
                    <span className={dataTable.secundario}>
                      {[propiedad.tituloInterno, propiedad.direccionBarrio ?? propiedad.direccionZona]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  )}
                  {!!propiedad.etiquetas?.length && (
                    <span className={styles.etiquetasFila}>
                      {propiedad.etiquetas.map((e) => (
                        <Link key={e} href={`/propiedades?q=${encodeURIComponent(e)}`} title={`Ver las que tienen «${e}»`}>
                          {e}
                        </Link>
                      ))}
                    </span>
                  )}
                </td>
                <td>{propiedad.tipoPropiedad.etiqueta}</td>
                <td>
                  <Badge variant={estadoPropiedad(propiedad.estado).variante}>{estadoPropiedad(propiedad.estado).etiqueta}</Badge>
                  {propiedad.estadoActualizadoEn && (
                    <span className={dataTable.secundario}>desde {formatDia(propiedad.estadoActualizadoEn)}</span>
                  )}
                </td>
                <td>
                  {propiedad.dormitorios ?? '—'} dorm. · {propiedad.banos ?? '—'} baños · {propiedad.ambientes ?? '—'} amb.
                  {propiedad.cocheras ? ` · ${propiedad.cocheras} coch.` : ''}
                </td>
                <td>
                  {propiedad.ofertas?.length ? (
                    propiedad.ofertas.map((o) => (
                      <span key={o.id} className={styles.precioLinea}>
                        <span className={styles.precioOperacion}>{o.operacion.etiqueta}</span>
                        {formatMonto(o.precio, o.moneda.codigo)}
                      </span>
                    ))
                  ) : (
                    <span className={styles.sinPrecio}>Sin oferta</span>
                  )}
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
