import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  base: '/enhancr/',
  plugins: [react()],
  optimizeDeps: {
    // The AVIF encoder loads its WebAssembly relative to its own files.
    exclude: ['lucide-react', '@jsquash/avif'],
  },
  worker: {
    format: 'es',
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
  },
});
