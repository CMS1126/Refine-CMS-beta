import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function clinicDataSyncPlugin(): Plugin {
  const dataDir = path.resolve(__dirname, 'data');
  const dataFile = path.join(dataDir, 'clinic-data.json');

  function readData(): Record<string, unknown> {
    try {
      if (!fs.existsSync(dataFile)) return {};
      const raw = fs.readFileSync(dataFile, 'utf-8');
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function writeData(data: Record<string, unknown>): void {
    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(dataFile, JSON.stringify(data, null, 2), 'utf-8');
  }

  return {
    name: 'clinic-data-sync',
    configureServer(server) {
      server.middlewares.use('/api/clinic-data', (req, res, next) => {
        if (req.method === 'GET') {
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(readData()));
          return;
        }
        if (req.method === 'POST') {
          let body = '';
          req.on('data', (chunk: Buffer | string) => {
            body += chunk;
          });
          req.on('end', () => {
            try {
              const { key, items } = JSON.parse(body) as { key: string; items: unknown };
              if (typeof key === 'string') {
                const current = readData();
                current[key] = items;
                writeData(current);
              }
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ ok: true }));
            } catch {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false }));
            }
          });
          return;
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), clinicDataSyncPlugin()],
  server: {
    port: 5173,
    host: true,
  },
});
