import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Ścieżki względne: ten sam build działa w korzeniu domeny i w podkatalogu (np. GitHub Pages).
  base: './',
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'MicroLearn',
        short_name: 'MicroLearn',
        description: 'Mikronauka zamiast scrollowania.',
        lang: 'pl',
        display: 'standalone',
        orientation: 'any',
        start_url: './',
        scope: './',
        background_color: '#0c2b2a',
        theme_color: '#0c2b2a',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Parser PDF i SDK dostawcy LLM są ciężkie i opcjonalne: trafiają do cache przy pierwszym użyciu.
        globIgnores: ['**/pdf*', '**/sdk-*', '**/*vietnamese*', '**/*.browser-*'],
        maximumFileSizeToCacheInBytes: 3_000_000,
        runtimeCaching: [
          {
            urlPattern: ({ url, sameOrigin }) => sameOrigin && /\/assets\/(pdf|sdk|node\.browser)/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'optional-chunks' },
          },
        ],
      },
    }),
  ],
  build: {
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      output: { codeSplitting: { groups: [{ name: 'katex', test: /node_modules[\\/]katex/ }, { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ }] } },
    },
  },
  test: { environment: 'node', include: ['tests/**/*.test.{ts,tsx}'] },
});
