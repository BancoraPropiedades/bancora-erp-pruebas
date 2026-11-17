import type { ConfigService } from '@nestjs/config';
import type { EnvConfig } from '../config/env.schema';
import { GeminiService, mensajeParaUsuario } from './gemini.service';

function servicio(clave = ' "clave-de-prueba-123" \n') {
  const valores: Record<string, string> = { GEMINI_API_KEY: clave, GEMINI_MODEL: 'principal', GEMINI_MODEL_RESPALDO: 'respaldo' };
  return new GeminiService({ get: (k: string) => valores[k] } as unknown as ConfigService<EnvConfig, true>);
}

function respuesta(status: number, cuerpo: unknown) {
  return new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } });
}

const ok = (texto: string) => respuesta(200, { candidates: [{ content: { parts: [{ text: texto }] }, finishReason: 'STOP' }] });

describe('GeminiService', () => {
  const fetchOriginal = global.fetch;
  let llamadas: { url: string; init: RequestInit }[];

  function mockFetch(...respuestas: Response[]) {
    llamadas = [];
    global.fetch = jest.fn((url: string, init: RequestInit) => {
      llamadas.push({ url, init });
      return Promise.resolve(respuestas.shift() ?? ok('sobrante'));
    }) as unknown as typeof fetch;
  }

  afterEach(() => {
    global.fetch = fetchOriginal;
  });

  it('manda la clave limpia en un header, nunca en la URL', async () => {
    mockFetch(ok('hola'));
    await expect(servicio().generarTexto('x')).resolves.toBe('hola');
    expect(llamadas[0]!.url).not.toContain('clave');
    expect((llamadas[0]!.init.headers as Record<string, string>)['x-goog-api-key']).toBe('clave-de-prueba-123');
  });

  it('una clave inválida da un mensaje claro y no prueba el respaldo', async () => {
    mockFetch(
      respuesta(400, { error: { code: 400, status: 'INVALID_ARGUMENT', message: 'API key not valid.', details: [{ reason: 'API_KEY_INVALID' }] } }),
    );
    await expect(servicio().generarTexto('x')).rejects.toThrow('no es válida');
    expect(llamadas).toHaveLength(1);
  });

  it('la API deshabilitada en el proyecto se explica', async () => {
    mockFetch(respuesta(403, { error: { code: 403, status: 'PERMISSION_DENIED', message: 'Generative Language API has not been used', details: [{ reason: 'SERVICE_DISABLED' }] } }));
    await expect(servicio().generarTexto('x')).rejects.toThrow('Generative Language API');
  });

  it('si el modelo principal no existe, usa el de respaldo', async () => {
    mockFetch(respuesta(404, { error: { code: 404, status: 'NOT_FOUND', message: 'models/principal is not found' } }), ok('desde respaldo'));
    await expect(servicio().generarTexto('x')).resolves.toBe('desde respaldo');
    expect(llamadas[1]!.url).toContain('/models/respaldo:');
  });

  it('una respuesta vacía (p. ej. se le acabaron los tokens pensando) se reintenta', async () => {
    mockFetch(respuesta(200, { candidates: [{ content: { parts: [] }, finishReason: 'MAX_TOKENS' }] }), ok('{"a":1}'));
    await expect(servicio().generarJSON('x')).resolves.toEqual({ a: 1 });
  });

  it('sin clave no llama a Google', async () => {
    mockFetch();
    await expect(servicio('  ').generarTexto('x')).rejects.toThrow('falta la clave');
    expect(llamadas).toHaveLength(0);
  });

  it('el diagnóstico muestra solo una parte de la clave', async () => {
    mockFetch(ok('ok'), respuesta(429, { error: { code: 429, status: 'RESOURCE_EXHAUSTED', message: 'Quota exceeded' } }));
    const d = await servicio().diagnosticar();
    expect(d.clave).toBe('clav…-123 (19 caracteres)');
    expect(d.pruebas.map((p) => [p.modelo, p.ok, p.status])).toEqual([
      ['principal', true, undefined],
      ['respaldo', false, 429],
    ]);
    expect(JSON.stringify(d)).not.toContain('clave-de-prueba-123');
  });

  it('traduce un 429 y un timeout', () => {
    expect(mensajeParaUsuario({ ok: false, status: 429, motivo: 'RESOURCE_EXHAUSTED' })).toContain('límite');
    expect(mensajeParaUsuario({ ok: false, motivo: 'TIMEOUT' })).toContain('tardó demasiado');
  });
});
