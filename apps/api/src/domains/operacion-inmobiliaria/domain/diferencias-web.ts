/**
 * Diferencias entre la página web y Bancora (2026-11-17, punto 6.2 del plan
 * de mejoras): cada diferencia del diagnóstico lleva una clave estable que
 * dice qué es y sobre qué; con esa clave el administrador la aplica o la
 * ignora. Funciones puras.
 *
 * Claves:
 * - `nueva:<feedId>` — publicada en la web, no está en Bancora.
 * - `no_publicada:<propiedadId>` — importada de la web, que ya no la publica.
 * - `precio:<propiedadId>:<operacion>:<MONEDA> <precio>` — la web tiene otro precio (el de la clave).
 * - `estado:<propiedadId>:<estado>` — publicada en la web, en Bancora vendida, alquilada o retirada.
 * La clave lleva el dato de la web: si la web vuelve a cambiar, es otra diferencia
 * (y una ignorada vuelve a aparecer).
 */
export type AccionDiferenciaWeb = 'importar' | 'actualizar_precio' | 'cambiar_estado' | 'archivar' | 'ignorar';

export type DiferenciaWeb =
  | { tipo: 'nueva'; feedId: number }
  | { tipo: 'no_publicada'; propiedadId: string }
  | { tipo: 'precio'; propiedadId: string; operacionCodigo: string; monedaCodigo: string; precio: number }
  | { tipo: 'estado'; propiedadId: string; estado: string };

export const claveNueva = (feedId: number) => `nueva:${feedId}`;
export const claveNoPublicada = (propiedadId: string) => `no_publicada:${propiedadId}`;
export const clavePrecio = (propiedadId: string, operacionCodigo: string, monedaCodigo: string, precio: number) =>
  `precio:${propiedadId}:${operacionCodigo}:${monedaCodigo} ${precio}`;
export const claveEstado = (propiedadId: string, estado: string) => `estado:${propiedadId}:${estado}`;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Lee una clave; `null` si no tiene una forma conocida. */
export function leerClave(clave: string): DiferenciaWeb | null {
  const partes = clave.split(':');
  const [tipo, a, b, c] = partes;
  if (tipo === 'nueva' && partes.length === 2 && /^\d+$/.test(a ?? '')) return { tipo, feedId: Number(a) };
  if (tipo === 'no_publicada' && partes.length === 2 && UUID.test(a ?? '')) return { tipo, propiedadId: a! };
  if (tipo === 'estado' && partes.length === 3 && UUID.test(a ?? '') && b) return { tipo, propiedadId: a!, estado: b };
  if (tipo === 'precio' && partes.length === 4 && UUID.test(a ?? '') && b) {
    const m = /^([A-Z]{3}) (\d+(?:\.\d+)?)$/.exec(c ?? '');
    if (m) return { tipo, propiedadId: a!, operacionCodigo: b, monedaCodigo: m[1]!, precio: Number(m[2]) };
  }
  return null;
}

/** Qué se puede hacer con cada tipo de diferencia (y a qué estados se puede pasar). */
export const ACCIONES_POR_TIPO: Record<DiferenciaWeb['tipo'], AccionDiferenciaWeb[]> = {
  nueva: ['importar', 'ignorar'],
  no_publicada: ['cambiar_estado', 'archivar', 'ignorar'],
  precio: ['actualizar_precio', 'ignorar'],
  estado: ['cambiar_estado', 'ignorar'],
};

export const ESTADOS_SI_NO_SE_PUBLICA = ['VENDIDA', 'ALQUILADA', 'RETIRADA', 'RESERVADA'] as const;

export class AccionDiferenciaInvalidaError extends Error {}

/** Valida que la acción (y el estado, si corresponde) tenga sentido para esa diferencia. Devuelve el estado a poner, si hay. */
export function validarAccion(diferencia: DiferenciaWeb, accion: AccionDiferenciaWeb, estado?: string): string | null {
  if (!ACCIONES_POR_TIPO[diferencia.tipo].includes(accion)) {
    throw new AccionDiferenciaInvalidaError('Esa acción no corresponde a esta diferencia.');
  }
  if (accion !== 'cambiar_estado') return null;
  if (diferencia.tipo === 'estado') return 'DISPONIBLE';
  if (!estado || !(ESTADOS_SI_NO_SE_PUBLICA as readonly string[]).includes(estado)) {
    throw new AccionDiferenciaInvalidaError('Elegí el nuevo estado: vendida, alquilada, retirada o reservada.');
  }
  return estado;
}

/** Saca de un diagnóstico las diferencias con esas claves (ignoradas o ya resueltas) y devuelve cuántas quedan. */
export function quitarDiferencias<
  D extends {
    nuevas: { clave: string }[];
    yaNoPublicadas: { clave: string }[];
    preciosDistintos: { clave: string }[];
    estadoARevisar: { clave: string }[];
  },
>(diagnostico: D, claves: Set<string>): { diagnostico: D; pendientes: number } {
  const filtrar = <T extends { clave: string }>(lista: T[]) => lista.filter((d) => !claves.has(d.clave));
  const limpio = {
    ...diagnostico,
    nuevas: filtrar(diagnostico.nuevas),
    yaNoPublicadas: filtrar(diagnostico.yaNoPublicadas),
    preciosDistintos: filtrar(diagnostico.preciosDistintos),
    estadoARevisar: filtrar(diagnostico.estadoARevisar),
  };
  const pendientes = limpio.nuevas.length + limpio.yaNoPublicadas.length + limpio.preciosDistintos.length + limpio.estadoARevisar.length;
  return { diagnostico: limpio, pendientes };
}
