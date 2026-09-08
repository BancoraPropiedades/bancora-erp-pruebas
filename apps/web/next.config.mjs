import withPWAInit from '@ducanh2912/next-pwa';

/**
 * Configuración PWA (docs/01_SYSTEM_ARCHITECTURE.md §9): instalable, con
 * caché de lo ya consultado para lectura offline. Deshabilitada en
 * desarrollo para no interferir con hot-reload.
 */
const withPWA = withPWAInit({
  dest: 'public',
  disable: process.env.NODE_ENV === 'development',
  cacheOnFrontEndNav: true,
  aggressiveFrontEndNavCaching: true,
  reloadOnOnline: true,
  workboxOptions: {
    disableDevLogs: true,
  },
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  eslint: {
    dirs: ['src'],
  },
};

export default withPWA(nextConfig);
