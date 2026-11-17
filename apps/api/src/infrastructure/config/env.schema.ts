import { z } from 'zod';

/**
 * Esquema de validación de variables de entorno.
 *
 * El sistema falla rápido al arrancar si falta una variable requerida o
 * tiene un formato inválido, en vez de fallar más tarde de forma confusa
 * en tiempo de ejecución (docs/01_SYSTEM_ARCHITECTURE.md §2.5 — explicitud
 * sobre "magia").
 */
export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3001),

  DATABASE_URL: z.string().url(),

  /** Opcional: sin Redis configurado (producción v1) la API no crea el cliente — hoy solo lo usa `/health`. */
  REDIS_HOST: z.string().optional(),
  REDIS_PORT: z.coerce.number().int().positive().default(6379),
  REDIS_PASSWORD: z.string().optional(),

  STORAGE_ENDPOINT: z.string().default('localhost'),
  STORAGE_PORT: z.coerce.number().int().positive().default(9000),
  /**
   * `z.coerce.boolean()` convertía el texto "false" en true (Boolean("false")):
   * con STORAGE_USE_SSL=false la API habría hablado HTTPS con MinIO. Se
   * interpreta explícitamente (2026-10-01).
   */
  STORAGE_USE_SSL: z
    .string()
    .optional()
    .transform((v) => ['true', '1', 'yes'].includes((v ?? '').trim().toLowerCase())),
  /**
   * URL completa del endpoint S3 (ej. Supabase Storage:
   * "https://<ref>.supabase.co/storage/v1/s3"). Si está definida reemplaza a
   * STORAGE_ENDPOINT/PORT/USE_SSL, que solo alcanzan para host:puerto (MinIO).
   */
  STORAGE_URL: z.string().url().optional(),
  STORAGE_ACCESS_KEY: z.string(),
  STORAGE_SECRET_KEY: z.string(),
  STORAGE_BUCKET: z.string().default('bancora-documentos'),
  STORAGE_REGION: z.string().default('us-east-1'),

  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET debe tener al menos 32 caracteres'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET debe tener al menos 32 caracteres'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),

  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),

  /**
   * API key de Google AI Studio (https://aistudio.google.com/apikey) para
   * el resumen de Contacto generado con Gemini. `GEMINI_MODEL` usa un
   * alias ("-latest") en vez de una versión fija para no atarse a un
   * nombre de modelo que Google puede discontinuar.
   */
  GEMINI_API_KEY: z.string(),
  GEMINI_MODEL: z.string().default('gemini-flash-latest'),
  /** Modelo que se usa si el principal está saturado (503) después de los reintentos. Vacío = sin respaldo. */
  GEMINI_MODEL_RESPALDO: z.string().default('gemini-flash-lite-latest'),

  /**
   * API key de Anthropic (https://console.anthropic.com) para el motor de
   * presentaciones (dominio Productividad). Modelo BYOK ("bring your own
   * key"): esta variable es la key de esta instalación — hoy la de
   * Bancora, para probar el motor; el día que el sistema se ofrezca a otra
   * inmobiliaria, esa empresa carga la suya acá, no hay facturación
   * cruzada porque no hay cuenta compartida. `ANTHROPIC_MODEL` en Sonnet
   * (no Opus) a propósito: redactar el texto de una presentación a partir
   * de un blueprint fijo no necesita el modelo más caro.
   */
  ANTHROPIC_API_KEY: z.string(),
  ANTHROPIC_MODEL: z.string().default('claude-sonnet-5'),

  /**
   * Google Calendar (2026-09-22, sincronización de Tareas y Agenda) —
   * BYOK a nivel app: un solo Client ID/Secret de Google Cloud para toda
   * esta instalación, cada Usuario autoriza después su propia cuenta con
   * OAuth2 (no hay una "API key" simple para Calendar, exige consentimiento
   * explícito del dueño del calendario). Crear en
   * https://console.cloud.google.com/apis/credentials, habilitar antes
   * "Google Calendar API", tipo de credencial "ID de cliente de OAuth" /
   * "Aplicación web", con `${API_PUBLIC_URL}/integraciones/google-calendar/callback`
   * como Authorized redirect URI exacto.
   */
  GOOGLE_CALENDAR_CLIENT_ID: z.string(),
  GOOGLE_CALENDAR_CLIENT_SECRET: z.string(),
  /** Base pública de esta API (sin barra final) — para construir el `redirect_uri` fijo de arriba. */
  API_PUBLIC_URL: z.string().url().default('http://localhost:3001/api'),
  /** Base pública del frontend — a dónde rebota el navegador al terminar el flujo de Google. */
  WEB_URL: z.string().url().default('http://localhost:3000'),
  /** Clave para cifrar en reposo el refresh token de Google (ver SecretCipherService) — mismo criterio que los secrets de JWT. */
  TOKEN_ENCRYPTION_KEY: z
    .string()
    .min(32, 'TOKEN_ENCRYPTION_KEY debe tener al menos 32 caracteres'),

  /**
   * Lista separada por comas de orígenes permitidos (ej.
   * "https://app.bancorapropiedades.com,https://bancora-web-git-preview.vercel.app").
   * Un solo origen (el caso de dev) sigue funcionando igual — es una lista
   * de un elemento. Necesario desde que el frontend y la API pueden vivir
   * en hosts separados en producción (roadmap de deploy, Etapa 6).
   */
  CORS_ORIGIN: z
    .string()
    .default('http://localhost:3000')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),

  /**
   * `'lax'` alcanza mientras el frontend y la API sean same-site (mismo
   * dominio registrable — ej. `app.X` + `api.X`, o "localhost" en dev). Si
   * en producción terminan en dominios registrables distintos, hay que
   * pasar esto a `'none'` (que a su vez exige `secure: true`, forzado más
   * abajo en `cookies.const.ts` cuando corresponda) — decisión de la
   * Etapa 6 del roadmap de deploy, no algo para adivinar acá.
   */
  COOKIE_SAME_SITE: z.enum(['lax', 'none', 'strict']).default('lax'),
  /** Dominio de las cookies de sesión (ej. ".bancorapropiedades.com.ar") — ver `cookies.const.ts`. Vacío en desarrollo. */
  COOKIE_DOMAIN: z.string().optional(),
});

export type EnvConfig = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): EnvConfig {
  const parsed = envSchema.safeParse(config);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Variables de entorno inválidas:\n${issues}`);
  }
  return parsed.data;
}
