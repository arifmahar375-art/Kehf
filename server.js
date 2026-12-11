import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const distDir = path.resolve(__dirname, 'dist');
const indexHtml = path.join(distDir, 'index.html');
const port = Number(process.env.PORT) || 3000;

app.disable('x-powered-by');

app.use(
  express.static(distDir, {
    setHeaders(res, filePath) {
      const base = path.basename(filePath);
      if (base === 'manifest.webmanifest') {
        res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        return;
      }
      if (base === 'sw.js' || base.startsWith('workbox-')) {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Service-Worker-Allowed', '/');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        return;
      }
      if (base === 'index.html') {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      } else {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      }
    },
  })
);

app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    next();
    return;
  }
  if (fs.existsSync(indexHtml)) {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.sendFile(indexHtml);
    return;
  }
  res.status(404).send('Build output not found. Run "npm run build" first.');
});

app.listen(port, '0.0.0.0', () => {
  console.log(`Kahf Traders POS & ERP server listening on http://0.0.0.0:${port}`);
});
