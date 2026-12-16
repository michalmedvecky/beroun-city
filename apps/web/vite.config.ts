import { THEME_META } from '@beroun/ui/theme';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const serverPort = Number(process.env.PORT ?? 8787);

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // External script: the server's CSP forbids inline scripts.
      injectRegister: 'script',
      includeAssets: ['robots.txt', 'icons/apple-touch-icon.png', 'icons/icon.svg'],
      manifest: {
        name: 'Brána · neoficiální demo',
        short_name: 'Brána demo',
        description: 'Neoficiální demo otevřené městské platformy pro Beroun.',
        lang: 'cs',
        start_url: '/app',
        scope: '/',
        display: 'standalone',
        background_color: THEME_META.classic.background,
        theme_color: THEME_META.classic.themeColor,
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // The app shell works offline. Data from /api never comes from the cache.
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//, /^\/robots\.txt$/],
        cleanupOutdatedCaches: true,
        // Web push of package 08 (alerts and the morning overview).
        importScripts: ['push-sw.js'],
        // Photos of the district guide (package 11): seen once, then they work offline too.
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/thumb\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'guide-photos',
              expiration: { maxEntries: 150, maxAgeSeconds: 60 * 60 * 24 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  server: {
    headers: { 'X-Robots-Tag': 'noindex, nofollow, noarchive' },
    proxy: {
      '/api': `http://localhost:${serverPort}`,
    },
  },
  preview: {
    headers: { 'X-Robots-Tag': 'noindex, nofollow, noarchive' },
  },
});
