import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build:gas` gera um único HTML (JS e CSS embutidos) para o Google Apps Script.
export default defineConfig(({ mode }) => ({
  plugins: mode === 'gas' ? [react(), viteSingleFile()] : [react()],
  base: './',
  build: mode === 'gas' ? { outDir: 'dist-gas', emptyOutDir: true } : undefined,
}));
