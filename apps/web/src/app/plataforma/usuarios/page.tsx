'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiGet, apiPost } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import type { RolAcceso, UsuarioGestion } from '@/shared/lib/api/types';
import {
  Avatar,
  Badge,
  Button,
  DataTable,
  DataTableActions,
  EmptyState,
  dataTable,
} from '@/shared/ui';
import { UsersIcon } from '@/shared/lib/icons';
import {
  DesactivarUsuarioDialog,
  EditarUsuarioDialog,
  ETIQUETA_ROL,
  NuevoUsuarioDialog,
  RestablecerPasswordDialog,
} from './UsuarioDialogs';
import styles from './usuarios.module.css';

/**
 * Panel de Usuarios (2026-10-10, pedido del usuario): el administrador da de
 * alta al equipo, cambia roles, desactiva y restablece contraseñas sin pasar
 * por el script `usuario:crear`. La API exige rol administrador en todo.
 */
export default function UsuariosPage() {
  const { usuario: yo, roles } = useSession();
  const esAdmin = roles.includes('administrador');
  const [usuarios, setUsuarios] = useState<UsuarioGestion[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const recargar = useCallback(() => {
    apiGet<UsuarioGestion[]>('/usuarios/gestion')
      .then(setUsuarios)
      .catch((err) => {
        setUsuarios([]);
        setError(err instanceof Error ? err.message : 'No se pudo cargar el listado.');
      });
  }, []);

  useEffect(() => {
    if (esAdmin) recargar();
  }, [esAdmin, recargar]);

  async function reactivar(id: string) {
    setError(null);
    try {
      await apiPost(`/usuarios/${id}/reactivar`, {});
      recargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo reactivar.');
    }
  }

  if (!esAdmin) {
    return (
      <EmptyState
        icon={UsersIcon}
        title="Solo para administradores"
        description="La gestión de usuarios está disponible para el rol Administrador."
      />
    );
  }
  if (usuarios === null) return null;

  const activos = usuarios.filter((u) => !u.deletedAt).length;

  return (
    <div>
      <div className={styles.header}>
        <div>
          <h1>Usuarios</h1>
          <p className={styles.subtitle}>
            Quién entra a Bancora y con qué rol — {activos} {activos === 1 ? 'activo' : 'activos'}.
          </p>
        </div>
        <NuevoUsuarioDialog onCambio={recargar} />
      </div>

      {error && <p className={styles.error}>{error}</p>}

      <DataTable minWidth={880} aria-label="Usuarios">
        <colgroup>
          <col />
          <col style={{ width: '12rem' }} />
          <col style={{ width: '10rem' }} />
          <col style={{ width: '13rem' }} />
          <col style={{ width: '8.5rem' }} />
        </colgroup>
        <thead>
          <tr>
            <th>Usuario</th>
            <th>Rol</th>
            <th>Estado</th>
            <th>Google Calendar</th>
            <th className={dataTable.columnaAcciones}>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {usuarios.map((u) => {
            const activo = !u.deletedAt;
            const soyYo = u.id === yo?.id;
            return (
              <tr key={u.id} className={activo ? undefined : dataTable.atenuada}>
                <td>
                  <span className={styles.persona}>
                    <Avatar name={u.nombreCompleto} size="sm" />
                    <span>
                      {u.nombreCompleto}
                      {soyYo && <span className={styles.vos}> (vos)</span>}
                      <span className={dataTable.secundario}>{u.email}</span>
                    </span>
                  </span>
                </td>
                <td>{ETIQUETA_ROL[u.rolAcceso as RolAcceso] ?? u.rolAcceso}</td>
                <td>
                  {!activo ? (
                    <Badge variant="neutral">Desactivado</Badge>
                  ) : u.debeCambiarPassword ? (
                    <Badge variant="warning">Contraseña temporal</Badge>
                  ) : (
                    <Badge variant="success">Activo</Badge>
                  )}
                </td>
                <td>
                  {u.googleCalendarConexion ? (
                    <span>
                      Conectado
                      <span className={dataTable.secundario}>{u.googleCalendarConexion.googleEmail}</span>
                    </span>
                  ) : (
                    <span className={dataTable.vacio}>Sin conectar</span>
                  )}
                </td>
                <td>
                  <DataTableActions>
                    {activo ? (
                      <>
                        <EditarUsuarioDialog usuario={u} onCambio={recargar} />
                        <RestablecerPasswordDialog usuario={u} />
                        {!soyYo && <DesactivarUsuarioDialog usuario={u} onCambio={recargar} />}
                      </>
                    ) : (
                      <Button size="sm" variant="ghost" onClick={() => reactivar(u.id)}>
                        Reactivar
                      </Button>
                    )}
                  </DataTableActions>
                </td>
              </tr>
            );
          })}
        </tbody>
      </DataTable>
    </div>
  );
}
