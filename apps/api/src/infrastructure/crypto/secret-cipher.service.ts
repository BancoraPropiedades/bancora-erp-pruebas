import { randomBytes, createCipheriv, createDecipheriv, createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvConfig } from '../config/env.schema';

const ALGORITMO = 'aes-256-gcm';
const IV_BYTES = 12;

/**
 * Cifrado simétrico de secretos en reposo (2026-09-22, Google Calendar —
 * el refresh token de cada Usuario nunca se guarda en texto plano). AES-256-GCM
 * con `node:crypto` nativo — sin dependencia nueva, mismo criterio de
 * dependencias mínimas que `AnthropicService`/`GeminiService`.
 *
 * `TOKEN_ENCRYPTION_KEY` se hashea con SHA-256 para obtener siempre una
 * clave de 32 bytes exactos, sin importar el largo del secreto configurado
 * (mismo motivo que exigirle 32+ caracteres a los secrets de JWT, pero acá
 * además hace falta un tamaño de clave exacto para AES-256).
 *
 * Salida: `iv.authTag.ciphertext`, todo en base64 — un string único que
 * `refreshTokenCifrado` puede guardar tal cual.
 */
@Injectable()
export class SecretCipherService {
  private readonly clave: Buffer;

  constructor(config: ConfigService<EnvConfig, true>) {
    this.clave = createHash('sha256').update(config.get('TOKEN_ENCRYPTION_KEY', { infer: true })).digest();
  }

  cifrar(textoPlano: string): string {
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv(ALGORITMO, this.clave, iv);
    const cifrado = Buffer.concat([cipher.update(textoPlano, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();
    return [iv.toString('base64'), authTag.toString('base64'), cifrado.toString('base64')].join('.');
  }

  descifrar(valorCifrado: string): string {
    const [ivB64, authTagB64, cifradoB64] = valorCifrado.split('.');
    if (!ivB64 || !authTagB64 || !cifradoB64) {
      throw new Error('Valor cifrado con formato inválido.');
    }
    const decipher = createDecipheriv(ALGORITMO, this.clave, Buffer.from(ivB64, 'base64'));
    decipher.setAuthTag(Buffer.from(authTagB64, 'base64'));
    const textoPlano = Buffer.concat([decipher.update(Buffer.from(cifradoB64, 'base64')), decipher.final()]);
    return textoPlano.toString('utf8');
  }
}
