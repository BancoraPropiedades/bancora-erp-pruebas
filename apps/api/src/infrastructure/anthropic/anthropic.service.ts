import { BadGatewayException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvConfig } from '../config/env.schema';

const API_URL = 'https://api.anthropic.com/v1/messages';
const ANTHROPIC_VERSION = '2023-06-01';
const TIMEOUT_MS = 60_000;
const REINTENTOS = 2;
const ESPERA_REINTENTO_MS = 1_500;
const REINTENTABLES = new Set([429, 500, 502, 503, 529]);

function esperar(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Cliente mínimo de la API de Claude (Anthropic) sobre `fetch` global —
 * sin SDK, mismo criterio de dependencias mínimas que `GeminiService`
 * (docs/01_SYSTEM_ARCHITECTURE.md §2.5). BYOK: `apiKey` es la de esta
 * instalación (`ANTHROPIC_API_KEY`), nunca una key compartida — ver
 * comentario en env.schema.ts.
 *
 * Solo expone `generarJson`: pedirle a Claude un objeto JSON a partir de
 * un prompt, con parseo defensivo (el modelo a veces envuelve el JSON en
 * texto o \`\`\`, así que se extrae el primer bloque `{...}` en vez de
 * asumir que la respuesta es JSON puro).
 */
@Injectable()
export class AnthropicService {
  private readonly apiKey: string;
  private readonly model: string;

  constructor(config: ConfigService<EnvConfig, true>) {
    this.apiKey = config.get('ANTHROPIC_API_KEY', { infer: true });
    this.model = config.get('ANTHROPIC_MODEL', { infer: true });
  }

  async generarJson(params: { system: string; prompt: string; maxTokens?: number }): Promise<unknown> {
    for (let intento = 0; intento <= REINTENTOS; intento++) {
      const resultado = await this.intentarGenerar(params);
      if (resultado.ok) return resultado.json;
      if (!resultado.status || !REINTENTABLES.has(resultado.status) || intento === REINTENTOS) {
        throw new BadGatewayException('No se pudo generar el contenido con IA. Intentá de nuevo.');
      }
      await esperar(ESPERA_REINTENTO_MS);
    }
    throw new BadGatewayException('No se pudo generar el contenido con IA. Intentá de nuevo.');
  }

  private async intentarGenerar(params: {
    system: string;
    prompt: string;
    maxTokens?: number;
  }): Promise<{ ok: true; json: unknown } | { ok: false; status?: number }> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

    let response: Response;
    try {
      response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.apiKey,
          'anthropic-version': ANTHROPIC_VERSION,
        },
        body: JSON.stringify({
          model: this.model,
          max_tokens: params.maxTokens ?? 4096,
          system: params.system,
          messages: [{ role: 'user', content: params.prompt }],
        }),
        signal: controller.signal,
      });
    } catch {
      return { ok: false };
    } finally {
      clearTimeout(timeout);
    }

    if (!response.ok) {
      return { ok: false, status: response.status };
    }

    const data = (await response.json()) as { content?: { type: string; text?: string }[] };
    const texto = data.content?.find((bloque) => bloque.type === 'text')?.text;
    if (!texto) return { ok: false, status: response.status };

    const json = extraerPrimerObjetoJson(texto);
    if (json === null) return { ok: false, status: response.status };
    return { ok: true, json };
  }
}

function extraerPrimerObjetoJson(texto: string): unknown {
  const match = texto.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
}
