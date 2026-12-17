import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const BASE = '/summa3.0/';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    return {
      base: BASE,
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [
        react(),
        VitePWA({
          registerType: 'autoUpdate',
          includeAssets: ['apple-touch-icon.png'],
          manifest: {
            name: 'SUMMA · Gestión de horas',
            short_name: 'SUMMA',
            description: 'Gestión de horas y salarios',
            lang: 'es-AR',
            start_url: BASE,
            scope: BASE,
            display: 'standalone',
            orientation: 'portrait',
            background_color: '#0C0C0E',
            theme_color: '#0C0C0E',
            icons: [
              { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
              { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
              { src: 'maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
            ],
            // Mantener apretado el ícono → marcar entrada o salida directo
            shortcuts: [
              { name: 'Marcar entrada', short_name: 'Entrada', url: `${BASE}?fichar=entrada`, icons: [{ src: 'shortcut-in.png', sizes: '96x96', type: 'image/png' }] },
              { name: 'Marcar salida', short_name: 'Salida', url: `${BASE}?fichar=salida`, icons: [{ src: 'shortcut-out.png', sizes: '96x96', type: 'image/png' }] },
            ],
          },
          workbox: {
            globPatterns: ['**/*.{js,css,html,png,svg,ico,woff2}'],
            maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
            // Tailwind y la fuente vienen de CDN: se guardan para que la app abra sin señal
            runtimeCaching: [
              {
                urlPattern: ({ url }) => ['cdn.tailwindcss.com', 'fonts.googleapis.com', 'fonts.gstatic.com'].includes(url.hostname),
                handler: 'StaleWhileRevalidate',
                options: { cacheName: 'cdn-assets', cacheableResponse: { statuses: [0, 200] }, expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 60 } },
              },
            ],
          },
        }),
      ],
      define: {
        'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
        'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY)
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});
