# Despliegue — Bancora ERP (v1, planes gratuitos)

```
Navegador ──► https://<web>.vercel.app              Next.js (Vercel, Root Directory apps/web)
                 └─ /api/*  ──rewrite──► https://<api>.onrender.com/api   NestJS (Render Free)
                                               └──► Supabase Postgres (Session pooler)
```

**Por qué el proxy:** `vercel.app` y `onrender.com` son sufijos públicos. Si el
navegador hablara directo con Render, la cookie de sesión quedaría en el dominio
de la API y la web (middleware y Server Components) nunca la vería → bucle de
login. Con el rewrite de `apps/web/next.config.mjs`, el navegador solo habla con
`<web>.vercel.app` y la cookie queda en ese dominio. No hace falta CORS.
CI prueba este mecanismo en cada push (paso "Proxy web → API").

## 1. Supabase (solo como PostgreSQL)

1. Crear el proyecto; guardar la contraseña de la base.
2. *Connect → Session pooler* → copiar la URL y agregar `?connection_limit=5`:
   `postgresql://postgres.<ref>:<password>@aws-0-<región>.pooler.supabase.com:5432/postgres?connection_limit=5`
   - No usar la conexión directa (`db.<ref>.supabase.co`): es solo IPv6 y Render no la alcanza.
   - No usar el Transaction pooler (6543): exigiría `pgbouncer=true` y `directUrl` para migrar.
3. *Project Settings → Data API* → **desactivarla**. La app no la usa; activa, expondría
   por REST las tablas que crea Prisma (sin RLS).

## 2. Render (API)

*New → Web Service* → repo `bancora-erp`, rama `main`, **sin Root Directory** (monorepo pnpm), plan Free.

| Campo | Valor |
|---|---|
| Build Command | `corepack enable && pnpm install --frozen-lockfile --prod=false && pnpm db:generate && pnpm --filter @bancora/api build && pnpm --filter @bancora/api db:deploy && pnpm --filter @bancora/api db:seed:catalogos` |
| Start Command | `pnpm --filter @bancora/api start` |
| Health Check Path | `/api/health` |

Las migraciones y el seed de catálogos (idempotente, sin usuarios ni datos) corren en el build.

Variables de entorno:

| Variable | Valor |
|---|---|
| `NODE_VERSION` | `20` |
| `NODE_ENV` | `production` |
| `DATABASE_URL` | URL del Session pooler (paso 1.2) |
| `JWT_ACCESS_SECRET` | `openssl rand -hex 32` (valor nuevo) |
| `JWT_REFRESH_SECRET` | `openssl rand -hex 32` (otro valor nuevo) |
| `TOKEN_ENCRYPTION_KEY` | `openssl rand -hex 32` (otro valor nuevo; no cambiarlo después) |
| `WEB_URL` | `https://<web>.vercel.app` |
| `API_PUBLIC_URL` | `https://<web>.vercel.app/api` (a través del proxy) |
| `CORS_ORIGIN` | `https://<web>.vercel.app` |
| `COOKIE_SAME_SITE` | `lax` |
| `STORAGE_URL`, `STORAGE_REGION`, `STORAGE_BUCKET`, `STORAGE_ACCESS_KEY`, `STORAGE_SECRET_KEY` | ver sección 8 (fotos de propiedades en Supabase Storage) |
| `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`, `GOOGLE_CALENDAR_CLIENT_ID`, `GOOGLE_CALENDAR_CLIENT_SECRET` | vacías si no se usan (deben existir) |

No definir `COOKIE_DOMAIN` ni `REDIS_HOST`. `PORT` lo pone Render.

Verificar: `https://<api>.onrender.com/api/health` → `{"status":"ok",...,"database":"ok","redis":"disabled"}`.

## 3. Vercel (web)

*Add New → Project* → repo `bancora-erp`, **Root Directory `apps/web`** (framework Next.js, detectado solo).

| Variable | Valor |
|---|---|
| `NEXT_PUBLIC_API_URL` | `/api` |
| `API_INTERNAL_URL` | `https://<api>.onrender.com/api` |

Ambas se leen al compilar: si se cambian, hay que redeployar.

## 4. Usuarios reales

Desde una computadora con el repo, apuntando a la base de producción:

```bash
DATABASE_URL="<URL del Session pooler>" pnpm --filter @bancora/api usuario:crear
```

Pide email, nombre, rol (`administrador` / `agente` / `administracion_contable`) y
contraseña oculta. `usuario:desactivar` da de baja. Cada usuario cambia su
contraseña en *Plataforma → Mi cuenta*. **Nunca** `pnpm db:seed` contra producción
(se niega igual: solo corre contra bases locales).

## 5. Mantener la API despierta

Render Free duerme tras 15 min sin tráfico (~50 s para despertar; el primer
request a través de Vercel puede fallar). Un monitor gratuito (UptimeRobot o
cron-job.org) a `https://<api>.onrender.com/api/health` cada 10 min la mantiene
despierta (~730 de las 750 h/mes gratis: alcanza para **un** servicio) y de paso
mantiene activo Supabase (que pausa tras 7 días sin uso).

## 6. Smoke test

Login → navegar → recargar → esperar más de 15 min (vence el access token) →
seguir navegando → logout → volver a login. Además: crear contacto, lead,
consulta, tarea, evento de agenda, cartera + movimiento (saldo); cambiar la
contraseña; probar desde el celular.

## 7. Google Calendar (opcional)

En Google Cloud, agregar como Authorized redirect URI
`https://<web>.vercel.app/api/integraciones/google-calendar/callback` y cargar
`GOOGLE_CALENDAR_CLIENT_ID`/`SECRET` en Render. Con la app de OAuth en modo
"Prueba" la conexión vence cada 7 días.

## 8. Fotos de propiedades (Supabase Storage)

Las fotos se guardan en Supabase Storage por su interfaz S3 (el mismo código
que usa MinIO en desarrollo). Plan gratuito: 1 GB; las fotos se achican en el
navegador antes de subir (~0,1–1 MB cada una).

1. Supabase → **Storage → New bucket**: nombre `bancora-archivos`, **Public
   bucket desactivado** (las fotos solo se sirven a usuarios con sesión, a
   través de la API).
2. Supabase → **Storage → S3 Configuration** (o *Settings → Storage*): copiar el
   **Endpoint** (`https://<ref>.supabase.co/storage/v1/s3`) y la **Region**, y
   crear un **S3 access key** (Access key ID + Secret access key).
3. Render → Environment:

| Variable | Valor |
|---|---|
| `STORAGE_URL` | el Endpoint del paso 2 |
| `STORAGE_REGION` | la Region del paso 2 (ej. `sa-east-1`) |
| `STORAGE_BUCKET` | `bancora-archivos` |
| `STORAGE_ACCESS_KEY` | Access key ID |
| `STORAGE_SECRET_KEY` | Secret access key |

Sin estas variables la app funciona, pero subir una foto da error.

## Limitaciones conocidas de los planes gratuitos

- **Vercel Hobby** es para uso personal/no comercial según sus términos.
- **Supabase Free** no incluye backups utilizables: antes de cargar datos reales
  hace falta un respaldo propio (`pg_dump` periódico).
- **Render Free**: un proceso, memoria limitada; el límite de intentos de login
  se guarda en memoria (se reinicia si el servicio se reinicia).
