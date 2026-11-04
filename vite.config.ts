import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const AGENTDESK_PROXY_PATH = '/api/agentdesk';

function buildProxy(env: Record<string, string>, dockerToken = '') {
  const proxy: Record<string, object> = {
    '/api/ics': {
      target: 'https://calendar.google.com',
      changeOrigin: true,
      rewrite: (path: string) => path.replace('/api/ics', '/calendar/ical'),
    },
    '/api/docker': {
      target: 'http://127.0.0.1:8787',
      changeOrigin: false,
      // Solo servidor (dev/preview): el token no se incrusta en el bundle.
      ...(dockerToken ? { headers: { Authorization: `Bearer ${dockerToken}` } } : {}),
    },
  };

  // AgentDesk no envía cabeceras CORS: el navegador habla con Vite (mismo origen).
  if (env.VITE_AGENTDESK_MCP_URL) {
    const target = new URL(env.VITE_AGENTDESK_MCP_URL);
    proxy[AGENTDESK_PROXY_PATH] = {
      target: target.origin,
      changeOrigin: true,
      secure: true,
      rewrite: (path: string) => path.replace(AGENTDESK_PROXY_PATH, target.pathname),
    };
  }
  return proxy;
}

export default defineConfig(({ mode }) => {
  const proxy = buildProxy(loadEnv(mode, '.', 'VITE_'), loadEnv(mode, '.', 'DOCKER_API_').DOCKER_API_TOKEN);
  return {
    plugins: [react(), tailwindcss()],
    server: { host: true, port: 5173, proxy },
    preview: { host: true, proxy },
  };
});
