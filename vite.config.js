import { defineConfig, loadEnv } from 'vite';
import { resolve } from 'node:path';
import { rakshCompletion, status } from './server/raksh-core.js';

// Serves /api/raksh during `npm run dev` with the same code Vercel runs in production.
function rakshDevApi(env) {
  return {
    name: 'raksh-dev-api',
    configureServer(server) {
      server.middlewares.use('/api/raksh', async (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        if (req.method === 'GET') return res.end(JSON.stringify(await status(env)));
        let raw = '';
        for await (const chunk of req) raw += chunk;
        let body = {};
        try { body = JSON.parse(raw || '{}'); } catch { res.statusCode = 400; return res.end('{"error":"bad_json"}'); }
        const out = await rakshCompletion(body, env);
        res.statusCode = out.status;
        res.end(JSON.stringify(out.body));
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = { ...process.env, ...loadEnv(mode, process.cwd(), '') };
  return {
    plugins: [rakshDevApi(env)],
    server: { host: true, port: 5173 },
    build: {
      target: 'es2020',
      chunkSizeWarningLimit: 800,
      rollupOptions: {
        input: { main: resolve(import.meta.dirname, 'index.html'), owners: resolve(import.meta.dirname, 'owners.html') },
      },
    },
  };
});
