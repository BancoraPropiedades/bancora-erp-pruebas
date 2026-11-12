'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiGet } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import { hoyISOArgentina } from '@/shared/lib/format';
import { ChevronLeftIcon } from '@/shared/lib/icons';
import { Avatar, DataTable, dataTable } from '@/shared/ui';
import styles from '../../productividad.module.css';

interface FilaResumen {
  usuarioId: string;
  nombreCompleto: string;
  abiertas: number;
  vencidas: number;
  creadas: number;
  completadas: number;
  aTiempo: number;
  conAtraso: number;
  canceladasEnPeriodo: number;
}

/** Último día de un mes "AAAA-MM". */
function finDeMes(mes: string): string {
  const [anio, numero] = mes.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(anio, numero, 0)).toISOString().slice(0, 10);
}

/**
 * Resumen de Tareas por responsable (2026-11-12, fase 3 del plan de
 * mejoras): qué tiene abierto cada uno hoy y qué hizo en el mes elegido,
 * incluidas las Tareas ya archivadas. El administrador ve a todo el equipo;
 * el resto, solo su fila.
 */
export default function ResumenTareasPage() {
  const { roles } = useSession();
  const esAdmin = roles.includes('administrador');
  const hoy = hoyISOArgentina();
  const [mes, setMes] = useState(hoy.slice(0, 7));
  const [filas, setFilas] = useState<FilaResumen[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const hasta = mes === hoy.slice(0, 7) ? hoy : finDeMes(mes);
    setError(null);
    apiGet<{ responsables: FilaResumen[] }>(`/tareas/resumen?desde=${mes}-01&hasta=${hasta}`)
      .then((r) => setFilas(r.responsables))
      .catch((err) => {
        setFilas([]);
        setError(err instanceof Error ? err.message : 'No se pudo cargar el resumen.');
      });
  }, [mes, hoy]);

  const porcentaje = (f: FilaResumen) => {
    const conFecha = f.aTiempo + f.conAtraso;
    return conFecha ? `${Math.round((f.aTiempo / conFecha) * 100)}%` : '—';
  };

  return (
    <div>
      <Link href="/productividad/tareas" className={styles.volver}>
        <ChevronLeftIcon /> Tareas
      </Link>
      <div className={styles.header}>
        <div>
          <h1>Resumen de tareas</h1>
          <p className={styles.subtitle}>
            {esAdmin ? 'Qué tiene cada persona del equipo' : 'Qué tenés'} abierto hoy y qué se hizo en el mes, incluidas las
            tareas archivadas.
          </p>
        </div>
        <label className={styles.filtroPersona}>
          <span className={styles.toolbarLabel}>Mes</span>
          <input type="month" value={mes} max={hoy.slice(0, 7)} onChange={(e) => e.target.value && setMes(e.target.value)} />
        </label>
      </div>

      {error && <p className={styles.error}>{error}</p>}

      {filas && (
        <DataTable minWidth={900} aria-label="Resumen de tareas por responsable">
          <colgroup>
            <col />
            <col style={{ width: '7rem' }} />
            <col style={{ width: '7rem' }} />
            <col style={{ width: '7rem' }} />
            <col style={{ width: '8rem' }} />
            <col style={{ width: '8rem' }} />
            <col style={{ width: '7rem' }} />
          </colgroup>
          <thead>
            <tr>
              <th>Responsable</th>
              <th className={dataTable.numerico}>Abiertas hoy</th>
              <th className={dataTable.numerico}>Vencidas</th>
              <th className={dataTable.numerico}>Nuevas en el mes</th>
              <th className={dataTable.numerico}>Completadas</th>
              <th className={dataTable.numerico}>A tiempo</th>
              <th className={dataTable.numerico}>Canceladas</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => (
              <tr key={f.usuarioId}>
                <td>
                  <span className={styles.persona}>
                    <Avatar name={f.nombreCompleto} size="sm" />
                    {f.nombreCompleto}
                  </span>
                </td>
                <td className={dataTable.numerico}>{f.abiertas}</td>
                <td className={dataTable.numerico}>
                  <span className={f.vencidas ? styles.overdue : undefined}>{f.vencidas}</span>
                </td>
                <td className={dataTable.numerico}>{f.creadas}</td>
                <td className={dataTable.numerico}>{f.completadas}</td>
                <td className={dataTable.numerico}>
                  {porcentaje(f)}
                  {f.aTiempo + f.conAtraso > 0 && (
                    <span className={dataTable.secundario}>
                      {f.aTiempo} de {f.aTiempo + f.conAtraso} con fecha
                    </span>
                  )}
                </td>
                <td className={dataTable.numerico}>{f.canceladasEnPeriodo}</td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
      <p className={styles.notaResumen}>
        «A tiempo»: completadas el día del vencimiento o antes, sobre las que tenían vencimiento. Las tareas sin fecha
        cuentan como completadas pero no entran en ese porcentaje.
      </p>
    </div>
  );
}
