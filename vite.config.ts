import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Replace 'somnus-residency' with your exact GitHub repository name
  base: '/somnus-residency/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'AetherLog — Anesthesia Residency Portfolio',
        short_name: 'AetherLog',
        description:
          'De-identified, offline-first anesthesia case log, live timer, and residency portfolio. All data stays on your device.',
        theme_color: '#090D16',
        background_color: '#090D16',
        display: 'standalone',
        orientation: 'portrait',
        scope: '/somnus-residency/',
        start_url: '/somnus-residency/',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        // Keep the app shell fresh; data lives in IndexedDB, not the cache.
        navigateFallback: 'index.html',
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          charts: ['recharts'],
          pdf: ['jspdf', 'jspdf-autotable', 'html2canvas'],
          dexie: ['dexie', 'dexie-react-hooks'],
        },
      },
    },
  },
});
