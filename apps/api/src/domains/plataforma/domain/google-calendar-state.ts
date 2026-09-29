import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const VIGENCIA_MS = 10 * 60 * 1000; // 10 minutos — alcanza sobra para completar el consentimiento de Google.

/**
 * `state` anti-CSRF del flujo OAuth2 de Google Calendar. No necesita
 * cargar el `usuarioId`: el callback de Google es una navegación GET
 * same-site de nivel superior, así que la cookie de sesión real ya viaja
 * con ella (`@CurrentUserId()` resuelve quién es sin ayuda de `state`) —
 * `state` solo tiene que probar que el callback corresponde a un
 * `conectar` que efectivamente iniciamos nosotros, no un tercero.
 *
 * Sin persistencia (ni Redis ni tabla): el propio valor lleva su firma
 * HMAC + vencimiento, se verifica solo con la clave del servidor.
 */
function claveFirma(secretoBase: string): Buffer {
  return createHmac('sha256', secretoBase).update('google-calendar-state').digest();
}

export function firmarState(secretoBase: string): string {
  const nonce = randomBytes(16).toString('base64url');
  const vencimiento = (Date.now() + VIGENCIA_MS).toString(36);
  const payload = `${nonce}.${vencimiento}`;
  const firma = createHmac('sha256', claveFirma(secretoBase)).update(payload).digest('base64url');
  return `${payload}.${firma}`;
}

export function verificarState(secretoBase: string, state: string | undefined | null): boolean {
  if (!state) return false;
  const partes = state.split('.');
  if (partes.length !== 3) return false;
  const [nonce, vencimientoStr, firma] = partes;
  if (!nonce || !vencimientoStr || !firma) return false;
  const payload = `${nonce}.${vencimientoStr}`;
  const firmaEsperada = createHmac('sha256', claveFirma(secretoBase)).update(payload).digest('base64url');

  const firmaBuf = Buffer.from(firma);
  const esperadaBuf = Buffer.from(firmaEsperada);
  if (firmaBuf.length !== esperadaBuf.length || !timingSafeEqual(firmaBuf, esperadaBuf)) return false;

  const vencimiento = parseInt(vencimientoStr, 36);
  if (!Number.isFinite(vencimiento) || Date.now() > vencimiento) return false;

  return true;
}
