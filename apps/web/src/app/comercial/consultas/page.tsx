import Link from 'next/link';
import { ConsultaRapidaDialog } from '@/features/consulta-rapida/ConsultaRapidaDialog';
import { apiGetServidor } from '@/shared/lib/api/server';
import type { Consulta } from '@/shared/lib/api/types';
import { varianteEstado } from '@/shared/lib/estado-variant';
import { resumenBusqueda } from '@/shared/lib/consultas';
import { formatDia } from '@/shared/lib/format';
import { Badge, Button, DataTable, dataTable } from '@/shared/ui';
import { AgenteAsignadoLabel } from './[id]/AgenteAsignadoLabel';
import styles from './consultas.module.css';

const VISTAS = [
  { clave: 'abiertas', etiqueta: 'Abiertas', params: { abiertas: 'true' } },
  { clave: 'sin-agente', etiqueta: 'Sin agente', params: { sinAgente: 'true' } },
  { clave: 'ganadas', etiqueta: 'Concretadas', params: { estadoCodigo: 'ganada' } },
  { clave: 'perdidas', etiqueta: 'Perdidas', params: { estadoCodigo: 'perdida' } },
  { clave: 'todas', etiqueta: 'Todas', params: {} },
] as const;

/**
 * Consultas (2026-11-18: reemplaza a la lista de Leads). Cada fila es una
 * persona buscando algo, con su etapa y quién la sigue.
 */
export default async function ConsultasPage({
  searchParams,
}: {
  searchParams: Promise<{ vista?: string }>;
}) {
  const { vista: vistaPedida } = await searchParams;
  const vista = VISTAS.find((v) => v.clave === vistaPedida) ?? VISTAS[0];
  const params = new URLSearchParams(vista.params);
  const consultas = await apiGetServidor<Consulta[]>(
    `/consultas${params.size ? `?${params.toString()}` : ''}`,
  );

  return (
    <div>
      <div className={styles.header}>
        <div>
          <h1>Consultas</h1>
          <p className={styles.subtitle}>
            Quién busca qué: lo que pidió, en qué etapa está y quién lo sigue.
          </p>
        </div>
        <ConsultaRapidaDialog trigger={<Button variant="primary">Nueva consulta</Button>} />
      </div>

      <nav className={styles.filtros} aria-label="Filtrar consultas">
        {VISTAS.map((v) => (
          <Link
            key={v.clave}
            href={
              v.clave === 'abiertas'
                ? '/comercial/consultas'
                : `/comercial/consultas?vista=${v.clave}`
            }
            className={v.clave === vista.clave ? styles.filtroActivo : undefined}
            aria-current={v.clave === vista.clave ? 'page' : undefined}
          >
            {v.etiqueta}
          </Link>
        ))}
      </nav>

      <DataTable minWidth={880}>
        <colgroup>
          <col />
          <col style={{ width: '24%' }} />
          <col style={{ width: '14%' }} />
          <col style={{ width: '13%' }} />
          <col style={{ width: '12%' }} />
          <col style={{ width: '10%' }} />
        </colgroup>
        <thead>
          <tr>
            <th>Contacto</th>
            <th>Qué busca</th>
            <th>La sigue</th>
            <th>Etapa</th>
            <th>Origen</th>
            <th>Fecha</th>
          </tr>
        </thead>
        <tbody>
          {consultas.map((c) => (
            <tr key={c.id}>
              <td>
                <Link href={`/comercial/consultas/${c.id}`}>
                  {c.contacto?.nombreCompleto ?? '—'}
                </Link>
                {c.observaciones && (
                  <span className={`${dataTable.secundario} ${styles.resumen}`}>
                    {c.observaciones}
                  </span>
                )}
              </td>
              <td>{resumenBusqueda(c) || '—'}</td>
              <td className={c.agenteAsignadoId ? undefined : styles.sinAgente}>
                <AgenteAsignadoLabel usuarioId={c.agenteAsignadoId} />
              </td>
              <td>
                <Badge variant={varianteEstado(c.estado.codigo)}>{c.estado.etiqueta}</Badge>
              </td>
              <td>{c.origen?.etiqueta ?? '—'}</td>
              <td>{formatDia(c.fecha)}</td>
            </tr>
          ))}
          {consultas.length === 0 && (
            <tr>
              <td colSpan={6} className={styles.empty}>
                Sin consultas para este filtro.
              </td>
            </tr>
          )}
        </tbody>
      </DataTable>
    </div>
  );
}

export const dynamic = 'force-dynamic';
