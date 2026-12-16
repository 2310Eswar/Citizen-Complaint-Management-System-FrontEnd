import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { visualizer } from 'rollup-plugin-visualizer';
import path from 'path';

function preloadCriticalLatinFontPlugin(): Plugin {
  return {
    name: 'preload-critical-latin-font',
    enforce: 'post',
    transformIndexHtml(html, ctx) {
      if (!ctx.bundle) return html;
      const latinFont = Object.keys(ctx.bundle).find(
        (key) =>
          key.includes('plus-jakarta-sans-latin-wght-normal') &&
          key.endsWith('.woff2')
      );
      if (!latinFont) return html;
      const href = latinFont.startsWith('/') ? latinFont : `/${latinFont}`;
      const linkTag = `    <link rel="preload" as="font" type="font/woff2" crossorigin href="${href}" />\n`;
      return html.replace('</head>', `${linkTag}  </head>`);
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const rootEnv = loadEnv(mode, path.resolve(__dirname, '..'), '');
  const localEnv = loadEnv(mode, __dirname, '');
  const merged = { ...rootEnv, ...localEnv };
  const backendPort = merged.BACKEND_PORT || '8080';
  const apiProxyTarget = merged.VITE_API_PROXY_TARGET || `http://localhost:${backendPort}`;

  const cspProd =
    "default-src 'self'; script-src 'self' https://maps.googleapis.com https://accounts.google.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com; img-src 'self' data: blob: https://*.googleapis.com https://*.gstatic.com https://*.google.com https://*.googleusercontent.com; font-src 'self' data: https://fonts.gstatic.com; connect-src 'self' ws: wss: https://maps.googleapis.com https://*.googleapis.com https://*.gstatic.com https://*.google.com https://accounts.google.com; frame-src 'self' https://*.google.com https://accounts.google.com; worker-src 'self' blob:;";

  const analyze = process.env.ANALYZE === 'true';

  return {
    plugins: [
      react(),
      preloadCriticalLatinFontPlugin(),
      ...(analyze
        ? [
            visualizer({
              filename: 'dist/stats.html',
              gzipSize: true,
              open: false,
            }),
          ]
        : []),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.ico', 'favicon-32.png', 'favicon-64.png', 'assets/civiccare-logo.png'],
        manifest: {
          name: 'CivicCare Municipal Grievance Portal',
          short_name: 'CivicCare',
          description: 'Report civic issues and track SLA resolution timelines.',
          theme_color: '#1b3152',
          background_color: '#f4f6f8',
          display: 'standalone',
          start_url: '/',
          icons: [
            {
              src: '/assets/civiccare-logo.png',
              sizes: '256x256',
              type: 'image/png',
              purpose: 'any maskable',
            },
            {
              src: '/favicon-64.png',
              sizes: '64x64',
              type: 'image/png',
              purpose: 'any',
            },
          ],
        },
        workbox: {
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//],
          globPatterns: ['**/*.{js,css,html,svg,woff2}'],
          runtimeCaching: [
            {
              urlPattern: /^\/api\//,
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /^https:\/\/([^/]+\.)?(googleapis\.com|gstatic\.com|google\.com|googleusercontent\.com)\//i,
              handler: 'NetworkOnly',
            },
          ],
        },
      }),
    ],
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            'vendor-react': ['react', 'react-dom', 'react-router-dom'],
            'vendor-query': ['@tanstack/react-query', 'axios'],
            'vendor-motion': ['motion'],
            'vendor-i18n': ['i18next', 'react-i18next'],
            'vendor-forms': ['react-hook-form', '@hookform/resolvers', 'zod'],
            'vendor-google-maps': ['@vis.gl/react-google-maps', '@googlemaps/markerclusterer'],
            'vendor-recharts': ['recharts'],
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      port: Number(merged.FRONTEND_PORT || 5173),
      host: true,
      proxy: {
        '/api': {
          target: apiProxyTarget,
          changeOrigin: true,
        },
        '/ws': {
          target: apiProxyTarget,
          ws: true,
        },
      },
    },
    preview: {
      headers: {
        'Content-Security-Policy': cspProd,
      },
    },
  };
});
