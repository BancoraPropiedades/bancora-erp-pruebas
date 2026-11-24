import clsx from 'clsx';
import Link from 'next/link';
import { ConsultaRapidaDialog } from '@/features/consulta-rapida/ConsultaRapidaDialog';
import { apiGetServidor } from '@/shared/lib/api/server';
import type { Consulta } from '@/shared/lib/api/types';
import { infoTipoOperacion, TIPOS_OPERACION } from '@/shared/lib/consultas';
import { varianteEstado } from '@/shared/lib/estado-variant';
import { formatDia, formatMonto } from '@/shared/lib/format';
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

/** Zona y presupuesto (o precio pretendido), en una línea. */
const detalleBusqueda = (c: Consulta) =>
  [
    c.ubicacionBuscada,
    c.presupuestoMonto ? formatMonto(c.presupuestoMonto, c.presupuestoMoneda?.codigo) : null,
  ]
    .filter(Boolean)
    .join(' · ');

/**
 * Consultas (2026-11-18: reemplaza a la lista de Leads). Cada fila es una
 * persona que quiere hacer algo — comprar, alquilar, vender o poner en
 * alquiler (2026-11-24) — con su etapa y quién la sigue. Dos filtros
 * simples que se combinan: el tipo de operación y la etapa.
 */
export default async function ConsultasPage({
  searchParams,
}: {
  searchParams: Promise<{ vista?: string; tipo?: string }>;
}) {
  const { vista: vistaPedida, tipo: tipoPedido } = await searchParams;
  const vista = VISTAS.find((v) => v.clave === vistaPedida) ?? VISTAS[0];
  const tipo = infoTipoOperacion(tipoPedido);
  const params = new URLSearchParams(vista.params);
  if (tipo) params.set('operacion', tipo.codigo);
  const [consultas, porTipo] = await Promise.all([
    apiGetServidor<Consulta[]>(`/consultas${params.size ? `?${params.toString()}` : ''}`),
    apiGetServidor<{ codigo: string; abiertas: number }[]>('/consultas/por-operacion').catch(
      () => [],
    ),
  ]);
  const abiertasDe = (codigo: string) => porTipo.find((t) => t.codigo === codigo)?.abiertas ?? 0;

  const url = (cambios: { vista?: string; tipo?: string | null }) => {
    const p = new URLSearchParams();
    const v = cambios.vista ?? vista.clave;
    const t = cambios.tipo === undefined ? tipo?.codigo : cambios.tipo;
    if (v !== 'abiertas') p.set('vista', v);
    if (t) p.set('tipo', t);
    return `/comercial/consultas${p.size ? `?${p.toString()}` : ''}`;
  };

  return (
    <div>
      <div className={styles.header}>
        <div>
          <h1>{tipo ? tipo.plural : 'Consultas'}</h1>
          <p className={styles.subtitle}>
            Quién quiere comprar, alquilar, vender o poner en alquiler: en qué etapa está y quién lo
            sigue.
          </p>
        </div>
        <ConsultaRapidaDialog trigger={<Button variant="primary">Nueva consulta</Button>} />
      </div>

      <nav className={styles.tiposFiltro} aria-label="Filtrar por tipo de operación">
        <Link
          href={url({ tipo: null })}
          className={clsx(styles.tipoChip, !tipo && styles.tipoChipActivo)}
          aria-current={!tipo ? 'page' : undefined}
        >
          Todas
        </Link>
        {TIPOS_OPERACION.map((t) => (
          <Link
            key={t.codigo}
            href={url({ tipo: t.codigo })}
            className={clsx(styles.tipoChip, tipo?.codigo === t.codigo && styles.tipoChipActivo)}
            aria-current={tipo?.codigo === t.codigo ? 'page' : undefined}
          >
            {t.plural}
            <span className={styles.tipoCuenta}>{abiertasDe(t.codigo)}</span>
          </Link>
        ))}
      </nav>

      <nav className={styles.filtros} aria-label="Filtrar por etapa">
        {VISTAS.map((v) => (
          <Link
            key={v.clave}
            href={url({ vista: v.clave })}
            className={v.clave === vista.clave ? styles.filtroActivo : undefined}
            aria-current={v.clave === vista.clave ? 'page' : undefined}
          >
            {v.etiqueta}
          </Link>
        ))}
      </nav>

      <DataTable minWidth={920}>
        <colgroup>
          <col />
          <col style={{ width: '15%' }} />
          <col style={{ width: '20%' }} />
          <col style={{ width: '13%' }} />
          <col style={{ width: '12%' }} />
          <col style={{ width: '10%' }} />
        </colgroup>
        <thead>
          <tr>
            <th>Contacto</th>
            <th>Quiere</th>
            <th>Zona y presupuesto</th>
            <th>La sigue</th>
            <th>Etapa</th>
            <th>Fecha</th>
          </tr>
        </thead>
        <tbody>
          {consultas.map((c) => {
            const t = infoTipoOperacion(c.operacionBuscada?.codigo);
            return (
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
                <td>
                  {c.operacionBuscada ? (
                    <Badge variant={t?.variante ?? 'neutral'}>{c.operacionBuscada.etiqueta}</Badge>
                  ) : (
                    '—'
                  )}
                </td>
                <td>{detalleBusqueda(c) || '—'}</td>
                <td className={c.agenteAsignadoId ? undefined : styles.sinAgente}>
                  <AgenteAsignadoLabel usuarioId={c.agenteAsignadoId} />
                </td>
                <td>
                  <Badge variant={varianteEstado(c.estado.codigo)}>{c.estado.etiqueta}</Badge>
                </td>
                <td>{formatDia(c.fecha)}</td>
              </tr>
            );
          })}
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
