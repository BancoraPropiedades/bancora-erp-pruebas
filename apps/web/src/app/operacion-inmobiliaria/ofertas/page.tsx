import clsx from 'clsx';
import Link from 'next/link';
import { apiGetServidor } from '@/shared/lib/api/server';
import type { Oferta } from '@/shared/lib/api/types';
import { varianteEstado } from '@/shared/lib/estado-variant';
import { formatDia, formatMonto } from '@/shared/lib/format';
import { DollarSignIcon } from '@/shared/lib/icons';
import { Badge, DataTable, dataTable, EmptyState } from '@/shared/ui';
import styles from '../operacion-inmobiliaria.module.css';

/**
 * Listado de Ofertas — la ficha de detalle (`ofertas/[id]`) ya existía, sin
 * ruta de listado (Etapa 2 del roadmap, mismo gap que Propiedades). El
 * filtro "Vigentes/Todas" usa `soloVigentes` tal como ya lo soporta
 * `OfertasController.listar`.
 */
export default async function OfertasPage({ searchParams }: { searchParams: Promise<{ vigencia?: string }> }) {
  const { vigencia } = await searchParams;
  const soloVigentes = vigencia !== 'todas';
  const ofertas = await apiGetServidor<Oferta[]>(`/ofertas${soloVigentes ? '?soloVigentes=true' : ''}`);

  return (
    <div>
      <div className={styles.header}>
        <div>
          <h1>Ofertas</h1>
          <p className={styles.subtitle}>Comercialización vigente de una Propiedad — venta o alquiler.</p>
        </div>
      </div>

      <div className={styles.filterRow}>
        <Link href="/operacion-inmobiliaria/ofertas" className={clsx(soloVigentes && styles.filterActive)}>
          Vigentes
        </Link>
        <Link href="/operacion-inmobiliaria/ofertas?vigencia=todas" className={clsx(!soloVigentes && styles.filterActive)}>
          Todas
        </Link>
      </div>

      {ofertas.length === 0 ? (
        <EmptyState
          icon={DollarSignIcon}
          title={soloVigentes ? 'Sin Ofertas vigentes' : 'Todavía no hay Ofertas'}
          description={soloVigentes ? 'Probá viendo "Todas" para incluir las finalizadas.' : 'Creá la primera Oferta desde una Propiedad.'}
        />
      ) : (
        <DataTable minWidth={720}>
          <colgroup>
            <col />
            <col style={{ width: '13%' }} />
            <col style={{ width: '15%' }} />
            <col style={{ width: '13%' }} />
            <col style={{ width: '14%' }} />
          </colgroup>
          <thead>
            <tr>
              <th>Propiedad</th>
              <th>Operación</th>
              <th className={dataTable.numerico}>Precio</th>
              <th>Estado</th>
              <th>Vigente desde</th>
            </tr>
          </thead>
          <tbody>
            {ofertas.map((oferta) => (
              <tr key={oferta.id}>
                <td>
                  <Link href={`/operacion-inmobiliaria/ofertas/${oferta.id}`}>
                    {oferta.propiedad ? `${oferta.propiedad.direccionCalle} ${oferta.propiedad.direccionAltura}` : oferta.propiedadId.slice(0, 8)}
                  </Link>
                </td>
                <td>{oferta.operacion.etiqueta}</td>
                <td className={dataTable.numerico}>{formatMonto(oferta.precio, oferta.moneda.codigo)}</td>
                <td>
                  <Badge variant={oferta.vigenteHasta ? 'neutral' : varianteEstado(oferta.estadoPublicacion.codigo)}>
                    {oferta.vigenteHasta ? 'Finalizada' : oferta.estadoPublicacion.etiqueta}
                  </Badge>
                </td>
                <td>{formatDia(oferta.vigenteDesde)}</td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
    </div>
  );
}

export const dynamic = 'force-dynamic';
