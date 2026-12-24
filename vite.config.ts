import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// Added to the production build only: the dev server needs inline scripts for hot reload.
const csp: Plugin = {
  name: 'csp', apply: 'build',
  transformIndexHtml: () => [{ tag: 'meta', injectTo: 'head-prepend', attrs: { 'http-equiv': 'Content-Security-Policy', content: "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self' data:; worker-src 'self' blob:; connect-src 'self' https://api.anthropic.com https://api.opencaselist.com https://*.workers.dev; object-src 'none'; base-uri 'self'" } }],
}
export default defineConfig({ base: './', plugins: [react(), csp], build: { chunkSizeWarningLimit: 1500 } })
