import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/** Content-Security-Policy for the built page only; the dev server needs its own inline scripts. */
const csp = (apiUrl: string): Plugin => ({
  name: 'admin-csp',
  apply: 'build',
  transformIndexHtml: () => [{
    tag: 'meta', injectTo: 'head-prepend',
    attrs: {
      'http-equiv': 'Content-Security-Policy',
      content: [
        "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", "font-src 'self' https://fonts.gstatic.com",
        "img-src 'self' data: https:", "media-src https:", `connect-src 'self' ${new URL(apiUrl).origin}`, "frame-src 'none'", "object-src 'none'", "base-uri 'none'", "form-action 'self'",
      ].join('; '),
    },
  }],
});

export default defineConfig(({ mode }) => ({
  plugins: [react(), csp(loadEnv(mode, process.cwd(), 'VITE_').VITE_API_URL ?? 'http://localhost:4000/api/v1')],
  server: { port: 5174, strictPort: true },
}));
