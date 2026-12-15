import { defineConfig } from 'astro/config';
import { randomUUID } from 'node:crypto';

export default defineConfig({
  // dist/ already holds the shared source of the editor and the offline build.
  outDir: './.web-build',
  devToolbar: { enabled: false },
  vite: { define: { __WORKSHOP_BUILD__: JSON.stringify(randomUUID()) } }
});
