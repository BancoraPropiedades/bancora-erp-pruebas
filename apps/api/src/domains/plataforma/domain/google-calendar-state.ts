import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const VIGENCIA_STATE_MS = 10 * 60 * 1000; // 10 minutos — alcanza sobra para completar el consentimiento de Google.

/**
 * `state` del flujo OAuth2 de Google Calendar. Lleva el `usuarioId` que
 * inició la conexión, un nonce y su vencimiento, firmados con HMAC: así el
 * callback sabe a quién vincular sin depender de la cookie de sesión, cuyo
 * access token (15 min) puede vencer mientras la persona elige su cuenta en
 * Google — pasó en producción el 2026-10-08 y el callback respondía 401.
 *
 * Contra un enlace de autorización ajeno (alguien inicia `conectar` y le
 * pasa la URL de Google a otra persona), el nonce se guarda además en una
 * cookie corta del navegador que inició el flujo y el callback exige que
 * coincidan (ver `google-calendar.controller.ts`).
 *
 * Sin persistencia (ni Redis ni tabla): el propio valor lleva su firma y
 * vencimiento, y se verifica solo con la clave del servidor.
 */
function claveFirma(secretoBase: string): Buffer {
  return createHmac('sha256', secretoBase).update('google-calendar-state').digest();
}

function firmar(secretoBase: string, payload: string): string {
  return createHmac('sha256', claveFirma(secretoBase)).update(payload).digest('base64url');
}

export interface StateGoogleCalendar {
  state: string;
  /** Va también en la cookie del navegador que inicia el flujo. */
  nonce: string;
}

export function firmarState(secretoBase: string, usuarioId: string): StateGoogleCalendar {
  const nonce = randomBytes(16).toString('base64url');
  const vencimiento = (Date.now() + VIGENCIA_STATE_MS).toString(36);
  const payload = `${usuarioId}.${nonce}.${vencimiento}`;
  return { state: `${payload}.${firmar(secretoBase, payload)}`, nonce };
}

/** Devuelve quién inició la conexión y su nonce, o `null` si el state no es válido o venció. */
export function verificarState(
  secretoBase: string,
  state: string | undefined | null,
): { usuarioId: string; nonce: string } | null {
  if (!state) return null;
  const partes = state.split('.');
  if (partes.length !== 4) return null;
  const [usuarioId, nonce, vencimientoStr, firma] = partes;
  if (!usuarioId || !nonce || !vencimientoStr || !firma) return null;

  const firmaBuf = Buffer.from(firma);
  const esperadaBuf = Buffer.from(firmar(secretoBase, `${usuarioId}.${nonce}.${vencimientoStr}`));
  if (firmaBuf.length !== esperadaBuf.length || !timingSafeEqual(firmaBuf, esperadaBuf)) return null;

  const vencimiento = parseInt(vencimientoStr, 36);
  if (!Number.isFinite(vencimiento) || Date.now() > vencimiento) return null;

  return { usuarioId, nonce };
}

/** Compara el nonce del state con el de la cookie sin filtrar tiempos. */
export function nonceCoincide(nonceState: string, nonceCookie: string | undefined): boolean {
  if (!nonceCookie) return false;
  const a = Buffer.from(nonceState);
  const b = Buffer.from(nonceCookie);
  return a.length === b.length && timingSafeEqual(a, b);
}
