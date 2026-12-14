import type { Contacto, Contrato, Titularidad } from '@/shared/lib/api/types';

/**
 * Propietarios e inquilinos de una propiedad (2026-11-24, pedido del
 * usuario: "además de los propietarios quiero tener a los inquilinos").
 * Los inquilinos y garantes salen de las partes de los contratos de
 * locación: los del contrato en curso arriba, los anteriores después.
 */
export interface Ocupante {
  contacto: Contacto;
  rol: string;
  rolCodigo: string;
  contratoId: string;
  desde: string | null;
  hasta: string | null;
  vigente: boolean;
}

const ROLES_OCUPANTE = ['inquilino', 'garante'];

export function inquilinosDe(contratos: Contrato[]): {
  actuales: Ocupante[];
  anteriores: Ocupante[];
} {
  const ocupantes: Ocupante[] = [];
  for (const c of contratos) {
    if (c.tipoContrato !== 'LOCACION') continue;
    const vigente = c.estado === 'vigente' || c.estado === 'por_vencer';
    for (const p of c.partes) {
      if (!ROLES_OCUPANTE.includes(p.rolEnContrato.codigo)) continue;
      ocupantes.push({
        contacto: p.contacto,
        rol: p.rolEnContrato.etiqueta,
        rolCodigo: p.rolEnContrato.codigo,
        contratoId: c.id,
        desde: c.fechaInicio,
        hasta: c.fechaFin,
        vigente,
      });
    }
  }
  // Inquilinos antes que garantes; los más recientes primero.
  const orden = (a: Ocupante, b: Ocupante) =>
    ROLES_OCUPANTE.indexOf(a.rolCodigo) - ROLES_OCUPANTE.indexOf(b.rolCodigo) ||
    (b.desde ?? '').localeCompare(a.desde ?? '');
  return {
    actuales: ocupantes.filter((o) => o.vigente).sort(orden),
    anteriores: ocupantes.filter((o) => !o.vigente).sort(orden),
  };
}

/** Roles que le faltan al contrato para estar completo (2026-12-14: se puede guardar sin ellos). */
export function partesFaltantes(c: Contrato): string[] {
  const roles = c.tipoContrato === 'LOCACION' ? ['propietario', 'inquilino'] : ['vendedor', 'comprador'];
  return roles.filter((rol) => !c.partes.some((p) => p.rolEnContrato.codigo === rol));
}

/** "propietario e inquilino", "vendedor y comprador". */
export const unirRoles = (roles: string[]) => roles.join(roles.at(-1)?.startsWith('i') ? ' e ' : ' y ');

export const propietariosVigentes = (titularidades: Titularidad[]) =>
  titularidades.filter((t) => !t.vigenteHasta);
