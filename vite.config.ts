import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  base: './',
  plugins: [
    {
      // Mesh data must be available synchronously during scene construction.
      // Vite 5 otherwise serves an asset URL in dev and a data URL in production.
      name: 'palax-fleet',
      enforce: 'pre',
      load(id) {
        if (!id.endsWith('.bin?base64')) return;
        const path = id.slice(0, -'?base64'.length);
        this.addWatchFile(path);
        return 'export default "' + readFileSync(path, 'base64') + '"';
      },
    },
    viteSingleFile(),
  ],
  build: { target: 'es2020', assetsInlineLimit: 100000000, chunkSizeWarningLimit: 4000 },
});
