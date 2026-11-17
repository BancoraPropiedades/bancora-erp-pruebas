import { BadGatewayException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvConfig } from '../config/env.schema';

const TIMEOUT_MS = 30_000;
/** Gemini devuelve 503 ("high demand") con cierta frecuencia incluso con la key/modelo bien configurados — confirmado a mano contra la API real. Un par de reintentos cortos alcanza. */
const REINTENTOS_503 = 2;
const ESPERA_REINTENTO_MS = 1_500;

function esperar(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Cliente mínimo de la API de Gemini (Google AI Studio) sobre `fetch`
 * global — sin SDK, mismo criterio de dependencias mínimas que el resto
 * del proyecto (docs/01_SYSTEM_ARCHITECTURE.md §2.5). Genera texto o JSON a
 * partir de un prompt y, desde 2026-11-17, también de un audio (asistente
 * por voz de Mis notas): Gemini entiende el audio directamente.
 */
export interface AudioParaGemini {
  /** Uno de los formatos que acepta Gemini (audio/wav, audio/mp3, audio/ogg, audio/flac…). */
  mimeType: string;
  datos: Buffer;
}

type Parte = { text: string } | { inline_data: { mime_type: string; data: string } };
@Injectable()
export class GeminiService {
  private readonly apiKey: string;
  private readonly model: string;
  private readonly modeloRespaldo: string;

  constructor(config: ConfigService<EnvConfig, true>) {
    this.apiKey = config.get('GEMINI_API_KEY', { infer: true });
    this.model = config.get('GEMINI_MODEL', { infer: true });
    this.modeloRespaldo = config.get('GEMINI_MODEL_RESPALDO', { infer: true });
  }

  async generarTexto(prompt: string, opciones?: { json?: boolean; audio?: AudioParaGemini }): Promise<string> {
    const partes: Parte[] = [{ text: prompt }];
    if (opciones?.audio) {
      partes.push({ inline_data: { mime_type: opciones.audio.mimeType, data: opciones.audio.datos.toString('base64') } });
    }
    // Si el modelo principal sigue saturado (503) después de los reintentos,
    // se prueba el de respaldo (2026-11-17: se vio el principal caído por
    // "high demand" durante minutos mientras el liviano respondía).
    const modelos = this.modeloRespaldo && this.modeloRespaldo !== this.model ? [this.model, this.modeloRespaldo] : [this.model];
    for (const modelo of modelos) {
      for (let intento = 0; intento <= REINTENTOS_503; intento++) {
        const resultado = await this.intentarGenerar(modelo, partes, opciones?.json ?? false);
        if (resultado.ok) return resultado.texto;
        if (resultado.status === 429) {
          // Cuota agotada (plan free de Google AI Studio) — un reintento
          // corto no sirve, el propio error de Google pide esperar ~1 min.
          throw new BadGatewayException('Se alcanzó el límite de uso gratuito de Gemini por ahora. Esperá un minuto y probá de nuevo.');
        }
        if (resultado.status !== 503) {
          throw new BadGatewayException('No se pudo obtener la respuesta de la IA. Intentá de nuevo.');
        }
        if (intento < REINTENTOS_503) await esperar(ESPERA_REINTENTO_MS);
      }
    }
    throw new BadGatewayException('Gemini está saturado en este momento. Probá de nuevo en unos minutos.');
  }

  /**
   * Igual que `generarTexto`, pero le pide a Gemini `responseMimeType:
   * application/json` (más confiable que pedirle "solo JSON" en el
   * prompt) y parsea el resultado. Si el JSON viene inválido o cortado
   * (raro, pero se vio en la práctica bajo demanda alta) reintenta el
   * ciclo completo una vez más — además de los reintentos por 503 que ya
   * hace `generarTexto` por dentro.
   */
  async generarJSON<T>(prompt: string, audio?: AudioParaGemini): Promise<T> {
    const REINTENTOS_PARSEO = 1;
    for (let intento = 0; intento <= REINTENTOS_PARSEO; intento++) {
      const texto = await this.generarTexto(prompt, { json: true, audio });
      try {
        return JSON.parse(texto) as T;
      } catch {
        if (intento === REINTENTOS_PARSEO) break;
      }
    }
    throw new BadGatewayException('No se pudo interpretar la respuesta de la IA.');
  }

  private async intentarGenerar(
    modelo: string,
    partes: Parte[],
    json: boolean,
  ): Promise<{ ok: true; texto: string } | { ok: false; status?: number }> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent?key=${this.apiKey}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

    let response: Response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: partes }],
          ...(json ? { generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 2048 } } : {}),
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

    const data = (await response.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    // Un modelo "thinking" puede devolver varias partes (pensamiento sin
    // `text`, respuesta con `text`) — se busca la primera con texto real
    // en vez de asumir que es siempre parts[0].
    const texto = data.candidates?.[0]?.content?.parts?.find((p) => p.text)?.text?.trim();
    if (!texto) return { ok: false, status: response.status };
    return { ok: true, texto };
  }
}
