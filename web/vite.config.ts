import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  // "pages": the serverless build for GitHub Pages, served from /<repo>/.
  const local = mode === 'pages';
  const base = local ? (process.env.BASE_PATH ?? '/samay-app/') : '/';

  return {
    base,
    define: { __LOCAL__: JSON.stringify(local) },
    build: { outDir: local ? 'dist-pages' : 'dist' },
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['apple-touch-icon.png'],
        manifest: {
          name: 'Samay — Time Management',
          short_name: 'Samay',
          description: 'Time log, Pomodoro focus, SMART goals and more, from the 5-module time management course.',
          lang: 'hi-Latn',
          start_url: `${base}#/home`,
          scope: base,
          display: 'standalone',
          orientation: 'portrait',
          background_color: '#FBF9F4',
          theme_color: '#FFD54A',
          icons: [
            { src: `${base}icon-192.png`, sizes: '192x192', type: 'image/png' },
            { src: `${base}icon-512.png`, sizes: '512x512', type: 'image/png' },
            { src: `${base}icon-maskable-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' }
          ]
        },
        workbox: {
          // Cache the app shell so it opens offline. With a server, data always comes from it.
          globPatterns: ['**/*.{js,css,html,png,woff2}'],
          navigateFallback: `${base}index.html`,
          navigateFallbackDenylist: [/^\/api\//],
          runtimeCaching: [{ urlPattern: /^\/api\//, handler: 'NetworkOnly' }]
        }
      })
    ],
    server: {
      port: 5173,
      strictPort: true,
      host: true,
      proxy: { '/api': 'http://localhost:8787' }
    }
  };
});
