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
  /**
   * Revisión de navegación (2026-11-17): "Operación Inmobiliaria" pasó a ser
   * "Propiedades" (`/propiedades`). Las direcciones viejas (favoritos, links
   * guardados, avisos) siguen andando. Las portadas vacías de Agenda y
   * tareas y de Plataforma llevan a su primera pantalla. Temporales (307)
   * para que el navegador no las memorice si cambian.
   */
  async redirects() {
    return [
      { source: '/operacion-inmobiliaria', destination: '/propiedades', permanent: false },
      { source: '/operacion-inmobiliaria/propiedades/:path*', destination: '/propiedades/:path*', permanent: false },
      { source: '/operacion-inmobiliaria/ofertas/:path*', destination: '/propiedades/ofertas/:path*', permanent: false },
      { source: '/operacion-inmobiliaria/:path*', destination: '/propiedades', permanent: false },
      // Lead + Consulta → Consulta (2026-11-18): los leads viejos conservan su id como consulta.
      { source: '/comercial/leads', destination: '/comercial/consultas', permanent: false },
      { source: '/comercial/leads/:id', destination: '/comercial/consultas/:id', permanent: false },
      { source: '/productividad', destination: '/productividad/tareas', permanent: false },
      { source: '/plataforma', destination: '/plataforma/mi-cuenta', permanent: false },
    ];
  },
  async rewrites() {
    if (!API_INTERNAL_URL) return [];
    return [{ source: '/api/:path*', destination: `${API_INTERNAL_URL}/:path*` }];
  },
};

export default withPWA(nextConfig);
