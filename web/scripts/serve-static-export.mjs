import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = path.resolve(process.cwd(), 'out');
const PORT = Number(process.env.E2E_PORT || 4173);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.woff2': 'font/woff2',
};

function resolveFilePath(reqPath) {
  const clean = decodeURIComponent(reqPath.split('?')[0]);
  const rel = clean === '/' ? 'index.html' : clean.replace(/^\/+/, '');
  const exact = path.resolve(OUT_DIR, rel);
  if (!exact.startsWith(OUT_DIR)) return null;
  if (fs.existsSync(exact) && fs.statSync(exact).isFile()) return exact;
  const htmlCandidate = path.resolve(OUT_DIR, `${rel.replace(/\.html$/, '')}.html`);
  if (htmlCandidate.startsWith(OUT_DIR) && fs.existsSync(htmlCandidate)) return htmlCandidate;
  const dirIndex = path.resolve(exact, 'index.html');
  if (dirIndex.startsWith(OUT_DIR) && fs.existsSync(dirIndex)) return dirIndex;
  if (clean.startsWith('/match/')) {
    const matchShell = path.resolve(OUT_DIR, 'match.html');
    if (fs.existsSync(matchShell)) return matchShell;
  }
  return null;
}

const server = http.createServer((req, res) => {
  const resolved = resolveFilePath(req.url || '/');
  if (!resolved) {
    const notFound = path.resolve(OUT_DIR, '404.html');
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    fs.createReadStream(fs.existsSync(notFound) ? notFound : path.resolve(OUT_DIR, 'index.html')).pipe(res);
    return;
  }
  const ext = path.extname(resolved).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(resolved).pipe(res);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[serve-static-export] serving ${OUT_DIR} at http://127.0.0.1:${PORT}`);
});
