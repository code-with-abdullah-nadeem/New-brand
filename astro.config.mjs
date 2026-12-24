import { defineConfig } from 'astro/config';

// On Vercel the production address comes from the build environment.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export default defineConfig({
  site: process.env.SITE_URL || (host ? `https://${host}` : 'http://localhost:4321'),
  trailingSlash: 'never',
  // One file per page and nothing inline, so the content policy can stay strict.
  build: { format: 'file', inlineStylesheets: 'never' },
  devToolbar: { enabled: false },
  vite: { build: { assetsInlineLimit: 0, target: 'es2022', chunkSizeWarningLimit: 900 } },
});
