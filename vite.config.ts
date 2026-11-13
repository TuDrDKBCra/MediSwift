import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';

const resolvedRoot = fs.realpathSync(process.cwd());

// https://vite.dev/config/
export default defineConfig({
  root: resolvedRoot,
  plugins: [react()],
  resolve: {
    // Modo observador: toda la app usa Firestore/Storage a través de una capa que, en demo,
    // devuelve vacío y no escribe (ver src/lib/firestoreDemoGuard.ts y storageDemoGuard.ts).
    alias: [
      { find: /^firebase\/firestore$/, replacement: path.resolve(resolvedRoot, 'src/lib/firestoreDemoGuard.ts') },
      { find: /^firebase\/storage$/, replacement: path.resolve(resolvedRoot, 'src/lib/storageDemoGuard.ts') },
    ],
  },
  define: {
    __webpack_public_path__: '""',
  },
  server: {
    watch: {
      usePolling: true,
      interval: 1000,
      ignored: ['**/public/**'],
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (/[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) {
              return 'vendor-react';
            }
            if (/[\\/]node_modules[\\/](@firebase|firebase|idb)[\\/]/.test(id)) {
              return 'vendor-firebase';
            }
            if (/[\\/]node_modules[\\/]xlsx[\\/]/.test(id)) {
              return 'vendor-xlsx';
            }
            if (/[\\/]node_modules[\\/](docx|docxtemplater|pizzip|re2js)[\\/]/.test(id)) {
              return 'vendor-docs';
            }
            if (/[\\/]node_modules[\\/](@pdf-lib|pdf-lib|pako)[\\/]/.test(id)) {
              return 'vendor-pdf';
            }
            if (/[\\/]node_modules[\\/]pptxgenjs[\\/]/.test(id)) {
              return 'vendor-pptx';
            }
            if (/[\\/]node_modules[\\/]lucide-react[\\/]/.test(id)) {
              return 'vendor-icons';
            }
          }
        },
      },
    },
    chunkSizeWarningLimit: 1200,
  },
});