import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { publicPages, renderPublicPage } from '@code-to-escape/shared';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// __dirname is not available in ESM. Derive the config directory from
// import.meta.url the same way the admin-dashboard vite config does.
const configDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'static-public-pages',
      apply: 'build',
      writeBundle({ dir }) {
        if (!dir) return;
        const template = readFileSync(path.join(dir, 'index.html'), 'utf8');
        for (const page of publicPages) {
          if (
            page.path !== '/' &&
            page.path !== '/login' &&
            page.path !== '/register' &&
            !('detail' in page)
          )
            continue;
          const folder = path.join(dir, page.path);
          mkdirSync(folder, { recursive: true });
          writeFileSync(path.join(folder, 'index.html'), renderPublicPage(template, page));
        }
      },
    },
  ],
  resolve: {
    alias: {
      '@': path.resolve(configDir, './src'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://localhost:3000', changeOrigin: true },
      '/socket.io': { target: 'http://localhost:3000', ws: true },
    },
  },
  build: {
    sourcemap: true,
    target: 'es2022',
    // Monaco editor + its workers are intentionally large; suppress the warning.
    chunkSizeWarningLimit: 8_000,
    rollupOptions: {
      output: {
        onlyExplicitManualChunks: true,
        // Split monaco into its own chunk to avoid bloating the main bundle
        manualChunks: (id) => {
          if (id.includes('monaco-editor')) return 'monaco-editor';
        },
      },
    },
  },
  worker: {
    format: 'es',
  },
});
