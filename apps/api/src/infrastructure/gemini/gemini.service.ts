import { BadGatewayException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvConfig } from '../config/env.schema';

/** Con audio y un modelo que "piensa" antes de responder, 30 s se quedaba corto. */
const TIMEOUT_MS = 45_000;
/** Gemini devuelve 503 ("high demand") con cierta frecuencia incluso con la key/modelo bien configurados — confirmado a mano contra la API real. Un par de reintentos cortos alcanza. */
const REINTENTOS_503 = 2;
const ESPERA_REINTENTO_MS = 1_500;
/**
 * Los modelos "-latest" piensan antes de responder y ese razonamiento se
 * descuenta de `maxOutputTokens`: con 2048 la respuesta podía quedar vacía
 * o cortada a la mitad (JSON inválido). 8192 deja margen de sobra.
 */
const MAX_TOKENS_SALIDA = 8192;

function esperar(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Cliente mínimo de la API de Gemini (Google AI Studio) sobre `fetch`
 * global — sin SDK, mismo criterio de dependencias mínimas que el resto
 * del proyecto (docs/01_SYSTEM_ARCHITECTURE.md §2.5). Genera texto o JSON a
 * partir de un prompt y, desde 2026-11-17, también de un audio (asistente
 * por voz de Mis notas): Gemini entiende el audio directamente.
 *
 * 2026-11-17 (diagnóstico): cada falla se registra en el log de la API
 * (Render → Logs, buscar "GeminiService") con el código y el motivo que
 * devuelve Google, y el usuario ve un mensaje que dice qué pasó en vez de
 * uno genérico. La clave nunca se escribe en el log.
 */
export interface AudioParaGemini {
  /** Uno de los formatos que acepta Gemini (audio/wav, audio/mp3, audio/ogg, audio/flac…). */
  mimeType: string;
  datos: Buffer;
}

type Parte = { text: string } | { inline_data: { mime_type: string; data: string } };

export interface FalloGemini {
  ok: false;
  /** HTTP de Google; ausente si no hubo respuesta (red o timeout). */
  status?: number;
  /** Motivo corto: el `status`/`reason` de Google, TIMEOUT, RED, SIN_TEXTO… */
  motivo: string;
  /** Mensaje de Google (recortado, sin la clave). */
  detalle?: string;
}

export interface PruebaModelo {
  modelo: string;
  ok: boolean;
  ms: number;
  status?: number;
  motivo?: string;
  detalle?: string;
  mensaje?: string;
}

@Injectable()
export class GeminiService {
  private readonly logger = new Logger(GeminiService.name);
  private readonly apiKey: string;
  private readonly model: string;
  private readonly modeloRespaldo: string;

  constructor(config: ConfigService<EnvConfig, true>) {
    // Al pegar la clave en Render es fácil arrastrar un espacio, un salto de línea o comillas.
    this.apiKey = config
      .get('GEMINI_API_KEY', { infer: true })
      .trim()
      .replace(/^["']|["']$/g, '');
    this.model = config.get('GEMINI_MODEL', { infer: true }).trim();
    this.modeloRespaldo = config.get('GEMINI_MODEL_RESPALDO', { infer: true }).trim();
  }

  async generarTexto(prompt: string, opciones?: { json?: boolean; audio?: AudioParaGemini }): Promise<string> {
    if (!this.apiKey) {
      this.logger.error('GEMINI_API_KEY está vacía: no se llama a Gemini.');
      throw new BadGatewayException('La IA no está configurada (falta la clave de Gemini en el servidor).');
    }
    const partes: Parte[] = [{ text: prompt }];
    if (opciones?.audio) {
      partes.push({ inline_data: { mime_type: opciones.audio.mimeType, data: opciones.audio.datos.toString('base64') } });
    }
    // Si el modelo principal sigue saturado (503) después de los reintentos,
    // se prueba el de respaldo (2026-11-17: se vio el principal caído por
    // "high demand" durante minutos mientras el liviano respondía). También
    // si el principal no existe (404), por si Google retira el alias.
    const modelos = this.modeloRespaldo && this.modeloRespaldo !== this.model ? [this.model, this.modeloRespaldo] : [this.model];
    let ultimo: FalloGemini | null = null;
    for (const modelo of modelos) {
      for (let intento = 0; intento <= REINTENTOS_503; intento++) {
        const resultado = await this.intentarGenerar(modelo, partes, opciones?.json ?? false);
        if (resultado.ok) return resultado.texto;
        ultimo = resultado;
        // 503 (saturado) y respuesta vacía se reintentan; lo demás no se arregla reintentando.
        const reintentable = resultado.status === 503 || resultado.motivo === 'SIN_TEXTO';
        if (!reintentable) break;
        if (intento < REINTENTOS_503) await esperar(ESPERA_REINTENTO_MS);
      }
      // Con el respaldo solo tiene sentido seguir si el problema era del modelo, no de la clave ni de la cuota.
      if (ultimo && !(ultimo.status === 503 || ultimo.status === 404 || ultimo.motivo === 'SIN_TEXTO' || ultimo.motivo === 'TIMEOUT')) break;
    }
    throw new BadGatewayException(mensajeParaUsuario(ultimo));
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
        this.logger.warn(`Gemini devolvió un JSON inválido (${texto.length} caracteres, termina en "${texto.slice(-40)}").`);
        if (intento === REINTENTOS_PARSEO) break;
      }
    }
    throw new BadGatewayException('No se pudo interpretar la respuesta de la IA.');
  }

  /**
   * Diagnóstico para administradores: le hace una pregunta mínima a cada
   * modelo configurado y devuelve qué contestó Google, sin exponer la clave.
   */
  async diagnosticar(): Promise<{
    claveConfigurada: boolean;
    clave: string | null;
    modelo: string;
    modeloRespaldo: string | null;
    pruebas: PruebaModelo[];
  }> {
    const base = {
      claveConfigurada: Boolean(this.apiKey),
      // Solo el principio y el final, para reconocer cuál es sin mostrarla.
      clave: this.apiKey ? `${this.apiKey.slice(0, 4)}…${this.apiKey.slice(-4)} (${this.apiKey.length} caracteres)` : null,
      modelo: this.model,
      modeloRespaldo: this.modeloRespaldo || null,
    };
    if (!this.apiKey) return { ...base, pruebas: [] };
    const modelos = [...new Set([this.model, this.modeloRespaldo].filter(Boolean))];
    const pruebas: PruebaModelo[] = [];
    for (const modelo of modelos) {
      const inicio = Date.now();
      const r = await this.intentarGenerar(modelo, [{ text: 'Respondé solo con la palabra: ok' }], false);
      pruebas.push(
        r.ok
          ? { modelo, ok: true, ms: Date.now() - inicio, detalle: r.texto.slice(0, 50) }
          : { modelo, ok: false, ms: Date.now() - inicio, status: r.status, motivo: r.motivo, detalle: r.detalle, mensaje: mensajeParaUsuario(r) },
      );
    }
    return { ...base, pruebas };
  }

  private async intentarGenerar(modelo: string, partes: Parte[], json: boolean): Promise<{ ok: true; texto: string } | FalloGemini> {
    // La clave va en un header y no en la URL, así no aparece en ningún log de URLs.
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelo)}:generateContent`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
    const inicio = Date.now();
    const conAudio = partes.some((p) => 'inline_data' in p);

    let response: Response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': this.apiKey },
        body: JSON.stringify({
          contents: [{ parts: partes }],
          ...(json ? { generationConfig: { responseMimeType: 'application/json', maxOutputTokens: MAX_TOKENS_SALIDA } } : {}),
        }),
        signal: controller.signal,
      });
    } catch (err) {
      const timeoutAlcanzado = controller.signal.aborted;
      const fallo: FalloGemini = {
        ok: false,
        motivo: timeoutAlcanzado ? 'TIMEOUT' : 'RED',
        detalle: timeoutAlcanzado ? `sin respuesta en ${TIMEOUT_MS / 1000} s` : this.limpiar(err instanceof Error ? err.message : String(err)),
      };
      this.logger.warn(`Gemini ${modelo}${conAudio ? ' (audio)' : ''}: ${fallo.motivo} — ${fallo.detalle}`);
      return fallo;
    } finally {
      clearTimeout(timeout);
    }

    const ms = Date.now() - inicio;
    if (!response.ok) {
      const cuerpo = await response.text().catch(() => '');
      const fallo = this.leerError(response.status, cuerpo);
      this.logger.warn(`Gemini ${modelo}${conAudio ? ' (audio)' : ''}: HTTP ${response.status} ${fallo.motivo} en ${ms} ms — ${fallo.detalle ?? 'sin detalle'}`);
      return fallo;
    }

    const data = (await response.json().catch(() => ({}))) as {
      candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
      promptFeedback?: { blockReason?: string };
    };
    // Un modelo "thinking" puede devolver varias partes (pensamiento sin
    // `text`, respuesta con `text`) — se busca la primera con texto real
    // que no sea pensamiento, en vez de asumir que es siempre parts[0].
    const texto = data.candidates?.[0]?.content?.parts?.find((p) => p.text && !p.thought)?.text?.trim();
    if (!texto) {
      const razon = data.promptFeedback?.blockReason ?? data.candidates?.[0]?.finishReason ?? 'desconocida';
      this.logger.warn(`Gemini ${modelo}${conAudio ? ' (audio)' : ''}: respuesta sin texto en ${ms} ms (razón: ${razon}).`);
      return { ok: false, status: response.status, motivo: 'SIN_TEXTO', detalle: `razón: ${razon}` };
    }
    this.logger.log(`Gemini ${modelo}${conAudio ? ' (audio)' : ''}: OK en ${ms} ms.`);
    return { ok: true, texto };
  }

  private leerError(status: number, cuerpo: string): FalloGemini {
    let motivo = `HTTP_${status}`;
    let detalle: string | undefined;
    try {
      const e = (JSON.parse(cuerpo) as { error?: { status?: string; message?: string; details?: { reason?: string }[] } }).error;
      motivo = e?.details?.find((d) => d.reason)?.reason ?? e?.status ?? motivo;
      detalle = e?.message;
    } catch {
      detalle = cuerpo || undefined;
    }
    return { ok: false, status, motivo, detalle: detalle ? this.limpiar(detalle) : undefined };
  }

  /** Recorta y saca la clave si Google la repitiera en el mensaje. */
  private limpiar(texto: string): string {
    const sinClave = this.apiKey ? texto.split(this.apiKey).join('***') : texto;
    return sinClave.replace(/\s+/g, ' ').slice(0, 400);
  }
}

/** Traduce la falla de Google a algo que el usuario (o el admin) pueda resolver. */
export function mensajeParaUsuario(fallo: FalloGemini | null): string {
  if (!fallo) return 'No se pudo obtener la respuesta de la IA. Intentá de nuevo.';
  const { status, motivo } = fallo;
  if (motivo === 'API_KEY_INVALID' || (status === 400 && /api key/i.test(fallo.detalle ?? '')))
    return 'La clave de Gemini configurada en el servidor no es válida. Revisá GEMINI_API_KEY en Render.';
  if (motivo === 'SERVICE_DISABLED' || motivo === 'ACCESS_TOKEN_SCOPE_INSUFFICIENT')
    return 'La clave de Gemini es de un proyecto de Google Cloud que no tiene habilitada la "Generative Language API".';
  if (motivo === 'API_KEY_SERVICE_BLOCKED' || motivo === 'API_KEY_HTTP_REFERRER_BLOCKED' || motivo === 'API_KEY_IP_ADDRESS_BLOCKED')
    return 'La clave de Gemini tiene restricciones (de API, sitio web o IP) que no dejan usarla desde el servidor.';
  if (motivo === 'BILLING_DISABLED' || /billing/i.test(fallo.detalle ?? ''))
    return 'El proyecto de Google de la clave de Gemini no tiene la facturación activa.';
  if (status === 403) return 'Google rechazó la clave de Gemini (sin permiso). Revisá el proyecto y las restricciones de la clave.';
  if (status === 429) return 'Se alcanzó el límite de uso de Gemini por ahora. Esperá un minuto y probá de nuevo.';
  if (status === 404) return 'El modelo de Gemini configurado no existe o la clave no tiene acceso a él.';
  if (status === 503) return 'Gemini está saturado en este momento. Probá de nuevo en unos minutos.';
  if (motivo === 'TIMEOUT') return 'Gemini tardó demasiado en responder. Probá de nuevo (con un audio más corto si era largo).';
  if (motivo === 'RED') return 'El servidor no pudo comunicarse con Gemini. Probá de nuevo en un rato.';
  if (motivo === 'SIN_TEXTO') return 'Gemini no devolvió una respuesta. Probá de nuevo, más concreto.';
  if (status === 400) return 'Gemini rechazó el pedido (formato inválido). Probá de nuevo; si sigue, avisá al administrador.';
  return 'No se pudo obtener la respuesta de la IA. Intentá de nuevo.';
}
