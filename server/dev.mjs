// Tiny local server: serves the site and runs the /api handlers exactly as Vercel would.
// Usage:  node server/dev.mjs [port]        (reads .env in the project folder)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
try { // minimal .env loader (no dependency)
  for (const line of fs.readFileSync(path.join(ROOT, '.env'), 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (m && !line.trim().startsWith('#') && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
} catch { /* no .env yet */ }

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

export function createServer({ deps } = {}) {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    res.status = (c) => { res.statusCode = c; return res; };
    res.json = (o) => { res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(JSON.stringify(o)); return res; };
    try {
      if (url.pathname.startsWith('/api/')) {
        const parts = url.pathname.slice(5).split('/').filter(Boolean);
        let file; const query = Object.fromEntries(url.searchParams);
        if (parts[0] === 'auth' && parts[1]) { file = 'api/auth/[action].js'; query.action = parts[1]; } else if (parts[0] === 'pay' && parts[1]) { file = 'api/pay/[action].js'; query.action = parts[1]; } else if (parts[0] === 'progress') file = 'api/progress.js'; else if (parts[0] === 'leaderboard') file = 'api/leaderboard.js'; else if (parts[0] === 'stats') file = 'api/stats.js'; else if (parts[0] === 'social') file = 'api/social.js'; else if (parts[0] === 'cron') file = 'api/cron.js';
        if (!file) return res.status(404).json({ error: 'not_found' });
        let body = '';
        for await (const c of req) { body += c; if (body.length > 100000) return res.status(413).json({ error: 'too_large' }); }
        req.query = query;
        try { req.body = body && /json/.test(req.headers['content-type'] || '') ? JSON.parse(body) : {}; } catch { return res.status(400).json({ error: 'invalid_input' }); }
        const mod = await import(pathToFileURL(path.join(ROOT, file)).href);
        return await mod.default(req, res);
      }
      let rel = decodeURIComponent(url.pathname); if (rel.endsWith('/')) rel += 'index.html';
      const file = path.normalize(path.join(ROOT, rel));
      if (!file.startsWith(ROOT) || /[\\/](\.env|server|db|api|tests)[\\/]/.test(file.slice(ROOT.length) + '/') || path.basename(file).startsWith('.')) return res.status(404).end('Not found');
      const data = await fs.promises.readFile(file);
      res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.end(data);
    } catch (e) {
      if (e.code === 'ENOENT' || e.code === 'EISDIR') return res.status(404).end('Not found');
      console.error(e); res.status(500).end('Server error');
    }
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const port = Number(process.argv[2]) || 8090;
  createServer().listen(port, '127.0.0.1', () => console.log(`CyberLab dev server: http://localhost:${port}/`));
}
