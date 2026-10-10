'use client';

import { useEffect, useState } from 'react';
import { apiPatch, apiPost } from '@/shared/lib/api/client';
import type { RolAcceso, UsuarioGestion } from '@/shared/lib/api/types';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTrigger,
  IconButton,
} from '@/shared/ui';
import { KeyRoundIcon, PencilIcon, PlusIcon, XCircleIcon } from '@/shared/lib/icons';
import styles from './usuarios.module.css';

export const ETIQUETA_ROL: Record<RolAcceso, string> = {
  administrador: 'Administrador',
  agente: 'Agente',
  administracion_contable: 'Administración contable',
};

const DESCRIPCION_ROL: Record<RolAcceso, string> = {
  administrador: 'Acceso total: gestiona usuarios, tareas del equipo y catálogos.',
  agente: 'Trabaja sus contactos, propiedades, agenda y las tareas asignadas.',
  administracion_contable: 'Tesorería, cobranzas y gastos.',
};

function SelectorRol({ value, onChange }: { value: RolAcceso; onChange: (rol: RolAcceso) => void }) {
  return (
    <label>
      Rol
      <select value={value} onChange={(e) => onChange(e.target.value as RolAcceso)}>
        {(Object.keys(ETIQUETA_ROL) as RolAcceso[]).map((rol) => (
          <option key={rol} value={rol}>
            {ETIQUETA_ROL[rol]}
          </option>
        ))}
      </select>
      <span className={styles.ayuda}>{DESCRIPCION_ROL[value]}</span>
    </label>
  );
}

/**
 * Muestra una contraseña temporal UNA sola vez (2026-10-10): no se guarda en
 * ningún lado, así que si se cierra sin copiarla hay que restablecerla.
 */
function PasswordTemporal({ email, password }: { email: string; password: string }) {
  const [copiada, setCopiada] = useState(false);
  return (
    <div className={styles.passwordTemporal}>
      <p>
        Contraseña temporal para <strong>{email}</strong>. Pasásela por un canal privado: al entrar, el sistema le va a
        pedir que elija una propia.
      </p>
      <div className={styles.passwordFila}>
        <code>{password}</code>
        <Button
          size="sm"
          onClick={() => {
            void navigator.clipboard.writeText(password).then(() => setCopiada(true));
          }}
        >
          {copiada ? 'Copiada' : 'Copiar'}
        </Button>
      </div>
      <p className={styles.ayuda}>No se vuelve a mostrar. Si se pierde, usá “Restablecer contraseña”.</p>
    </div>
  );
}

export function NuevoUsuarioDialog({ onCambio }: { onCambio: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const [nombreCompleto, setNombreCompleto] = useState('');
  const [email, setEmail] = useState('');
  const [rolAcceso, setRolAcceso] = useState<RolAcceso>('agente');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [creado, setCreado] = useState<{ email: string; password: string } | null>(null);

  useEffect(() => {
    if (!abierto) return;
    setNombreCompleto('');
    setEmail('');
    setRolAcceso('agente');
    setError(null);
    setCreado(null);
  }, [abierto]);

  const valido = nombreCompleto.trim().length >= 2 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  async function crear() {
    setEnviando(true);
    setError(null);
    try {
      const res = await apiPost<{ usuario: UsuarioGestion; passwordTemporal: string }>('/usuarios', {
        nombreCompleto: nombreCompleto.trim(),
        email: email.trim(),
        rolAcceso,
      });
      setCreado({ email: res.usuario.email, password: res.passwordTemporal });
      onCambio();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear el usuario.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant="primary">
          <PlusIcon />
          Nuevo usuario
        </Button>
      </DialogTrigger>
      <DialogContent title={creado ? 'Usuario creado' : 'Nuevo usuario'}>
        <DialogBody>
          {creado ? (
            <PasswordTemporal email={creado.email} password={creado.password} />
          ) : (
            <div className={styles.form}>
              <label>
                Nombre completo
                <input value={nombreCompleto} onChange={(e) => setNombreCompleto(e.target.value)} />
              </label>
              <label>
                Email (con el que va a entrar)
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nombre@bancorapropiedades.com.ar"
                />
              </label>
              <SelectorRol value={rolAcceso} onChange={setRolAcceso} />
              {error && <p className={styles.error}>{error}</p>}
            </div>
          )}
        </DialogBody>
        <DialogFooter>
          {creado ? (
            <Button variant="primary" onClick={() => setAbierto(false)}>
              Listo
            </Button>
          ) : (
            <>
              <Button variant="ghost" onClick={() => setAbierto(false)}>
                Cancelar
              </Button>
              <Button variant="primary" disabled={!valido || enviando} onClick={crear}>
                {enviando ? 'Creando…' : 'Crear usuario'}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function EditarUsuarioDialog({ usuario, onCambio }: { usuario: UsuarioGestion; onCambio: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const [nombreCompleto, setNombreCompleto] = useState(usuario.nombreCompleto);
  const [rolAcceso, setRolAcceso] = useState<RolAcceso>(usuario.rolAcceso as RolAcceso);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    setNombreCompleto(usuario.nombreCompleto);
    setRolAcceso(usuario.rolAcceso as RolAcceso);
    setError(null);
  }, [abierto, usuario]);

  async function guardar() {
    setEnviando(true);
    setError(null);
    try {
      await apiPatch(`/usuarios/${usuario.id}`, { nombreCompleto: nombreCompleto.trim(), rolAcceso });
      setAbierto(false);
      onCambio();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <IconButton size="sm" label="Editar usuario">
          <PencilIcon />
        </IconButton>
      </DialogTrigger>
      <DialogContent title="Editar usuario">
        <DialogBody>
          <div className={styles.form}>
            <label>
              Nombre completo
              <input value={nombreCompleto} onChange={(e) => setNombreCompleto(e.target.value)} />
            </label>
            <label>
              Email
              <input value={usuario.email} disabled />
            </label>
            <SelectorRol value={rolAcceso} onChange={setRolAcceso} />
            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={nombreCompleto.trim().length < 2 || enviando} onClick={guardar}>
            {enviando ? 'Guardando…' : 'Guardar cambios'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function RestablecerPasswordDialog({ usuario }: { usuario: UsuarioGestion }) {
  const [abierto, setAbierto] = useState(false);
  const [password, setPassword] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (abierto) {
      setPassword(null);
      setError(null);
    }
  }, [abierto]);

  async function restablecer() {
    setEnviando(true);
    setError(null);
    try {
      const res = await apiPost<{ passwordTemporal: string }>(`/usuarios/${usuario.id}/restablecer-password`, {});
      setPassword(res.passwordTemporal);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo restablecer la contraseña.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <IconButton size="sm" label="Restablecer contraseña">
          <KeyRoundIcon />
        </IconButton>
      </DialogTrigger>
      <DialogContent title="Restablecer contraseña" size="sm">
        <DialogBody>
          {password ? (
            <PasswordTemporal email={usuario.email} password={password} />
          ) : (
            <p>
              Se genera una contraseña temporal nueva para <strong>{usuario.nombreCompleto}</strong> y la actual deja de
              funcionar. Al entrar, va a tener que elegir una propia.
            </p>
          )}
          {error && <p className={styles.error}>{error}</p>}
        </DialogBody>
        <DialogFooter>
          {password ? (
            <Button variant="primary" onClick={() => setAbierto(false)}>
              Listo
            </Button>
          ) : (
            <>
              <Button variant="ghost" onClick={() => setAbierto(false)}>
                Cancelar
              </Button>
              <Button variant="primary" disabled={enviando} onClick={restablecer}>
                {enviando ? 'Generando…' : 'Generar contraseña temporal'}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function DesactivarUsuarioDialog({ usuario, onCambio }: { usuario: UsuarioGestion; onCambio: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function desactivar() {
    setEnviando(true);
    setError(null);
    try {
      await apiPost(`/usuarios/${usuario.id}/desactivar`, {});
      setAbierto(false);
      onCambio();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo desactivar.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={(v) => (setAbierto(v), setError(null))}>
      <DialogTrigger asChild>
        <IconButton size="sm" tone="danger" label="Desactivar usuario">
          <XCircleIcon />
        </IconButton>
      </DialogTrigger>
      <DialogContent title="Desactivar usuario" size="sm">
        <DialogBody>
          <p>
            <strong>{usuario.nombreCompleto}</strong> no va a poder entrar a Bancora y su sesión abierta se cierra. Su
            historial (tareas, eventos, registros) se conserva y se puede reactivar cuando quieras.
          </p>
          {error && <p className={styles.error}>{error}</p>}
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Volver
          </Button>
          <Button variant="danger" disabled={enviando} onClick={desactivar}>
            {enviando ? 'Desactivando…' : 'Desactivar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
