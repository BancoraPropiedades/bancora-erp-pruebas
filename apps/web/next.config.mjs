import withPWAInit from '@ducanh2912/next-pwa';

/**
 * Configuración PWA (docs/01_SYSTEM_ARCHITECTURE.md §9): instalable, con
 * caché de lo ya consultado para lectura offline. Deshabilitada en
 * desarrollo para no interferir con hot-reload.
 *
 * `/api/*` nunca se cachea (2026-09-29): desde que la API se sirve a
 * través del mismo dominio (proxy de abajo), la regla por defecto de
 * next-pwa ("apis", NetworkFirst 24 h) guardaría en el dispositivo
 * respuestas con datos de clientes y finanzas, que sobrevivirían al
 * logout. Misma `cacheName` = reemplaza esa regla por defecto.
 */
const withPWA = withPWAInit({
  dest: 'public',
  disable: process.env.NODE_ENV === 'development',
  cacheOnFrontEndNav: true,
  aggressiveFrontEndNavCaching: true,
  reloadOnOnline: true,
  extendDefaultRuntimeCaching: true,
  workboxOptions: {
    disableDevLogs: true,
    runtimeCaching: [
      {
        urlPattern: ({ sameOrigin, url: { pathname } }) => sameOrigin && pathname.startsWith('/api/'),
        handler: 'NetworkOnly',
        options: { cacheName: 'apis' },
      },
    ],
  },
});

/**
 * Proxy de la API (2026-09-29): con `API_INTERNAL_URL` definida
 * (producción: `https://<servicio>.onrender.com/api`), el navegador llama a
 * `/api/*` en el mismo dominio de la web y Vercel lo reenvía a Render. Así
 * la cookie de sesión HttpOnly queda en el dominio de la web — ver
 * `src/shared/lib/api/config.ts`. Sin la variable (desarrollo) no hay
 * proxy: el navegador va directo a localhost:3001.
 */
const API_INTERNAL_URL = process.env.API_INTERNAL_URL?.replace(/\/+$/, '');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  eslint: {
    dirs: ['src'],
  },
  async rewrites() {
    if (!API_INTERNAL_URL) return [];
    return [{ source: '/api/:path*', destination: `${API_INTERNAL_URL}/:path*` }];
  },
};

export default withPWA(nextConfig);
