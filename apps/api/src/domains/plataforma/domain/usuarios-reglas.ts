import { randomInt } from 'node:crypto';
import { AccessRole } from '@infrastructure/permissions/access-role.enum';

/**
 * Reglas de la gestión de Usuarios desde el panel (2026-10-10, pedido del
 * usuario): el equipo nunca puede quedarse sin un administrador activo, y
 * nadie se quita a sí mismo el acceso por error.
 */
export class ReglaUsuarioError extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ReglaUsuarioError';
  }
}

export interface CambioDeAcceso {
  actorId: string;
  objetivoId: string;
  /** Rol actual del Usuario afectado. */
  rolActual: string;
  /** Rol que quedaría (igual al actual si solo se desactiva). */
  rolNuevo: string;
  /** El Usuario quedaría desactivado. */
  desactivar: boolean;
  /** Administradores activos hoy, incluido el afectado si lo es. */
  administradoresActivos: number;
}

/** `rolAcceso` se guarda como texto; se compara contra el valor del enum como texto. */
const ADMINISTRADOR: string = AccessRole.ADMINISTRADOR;

export function validarCambioDeAcceso(c: CambioDeAcceso): void {
  const pierdeAdmin = c.rolActual === ADMINISTRADOR && (c.desactivar || c.rolNuevo !== ADMINISTRADOR);
  if (!pierdeAdmin && !c.desactivar) return;

  if (c.actorId === c.objetivoId) {
    throw new ReglaUsuarioError(
      c.desactivar
        ? 'No podés desactivar tu propio usuario.'
        : 'No podés quitarte a vos mismo el rol de administrador.',
    );
  }
  if (pierdeAdmin && c.administradoresActivos <= 1) {
    throw new ReglaUsuarioError('Tiene que quedar al menos un administrador activo.');
  }
}

/** Sin caracteres que se confunden al dictarla o copiarla (0/O, 1/l/I). */
const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';

/**
 * Contraseña temporal para un alta o un restablecimiento: se muestra una
 * sola vez al administrador y el Usuario debe cambiarla al entrar.
 * Formato `xxxx-xxxx-xxxx` (12 caracteres aleatorios, ~70 bits).
 */
export function generarPasswordTemporal(): string {
  const bloque = () => Array.from({ length: 4 }, () => ALFABETO[randomInt(ALFABETO.length)]).join('');
  return `${bloque()}-${bloque()}-${bloque()}`;
}
