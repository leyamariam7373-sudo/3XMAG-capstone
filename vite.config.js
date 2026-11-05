import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Rewrite /crm and /crm/ to /crm/index.html so Vite serves the static portal page
const crmFallbackPlugin = () => ({
  name: 'crm-fallback',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const url = req.url ? req.url.split('?')[0] : '';
      if (url === '/crm' || url === '/crm/') {
        req.url = '/crm/index.html' + (req.url.includes('?') ? '?' + req.url.split('?')[1] : '');
      }
      next();
    });
  },
});

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), crmFallbackPlugin()],
})

