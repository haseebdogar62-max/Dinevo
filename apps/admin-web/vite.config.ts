import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string;
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  // Fixed port: the Tauri desktop shell loads this dev server (see admin-desktop/tauri.conf.json).
  server: { port: 5173, strictPort: true },
  build: { target: 'es2022', sourcemap: true },
});
