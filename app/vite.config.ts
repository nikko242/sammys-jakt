import { defineConfig } from 'vite';

export default defineConfig({
  // Relativ bas så att samma bygge fungerar på localhost och under /<repo>/ på GitHub Pages.
  base: './',
  server: { host: true, port: 5173 },
});
