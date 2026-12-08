// Servidor estático local que imita o GitHub Pages de projeto: o site fica em /trilha-guara/
// Uso: node tools/serve.mjs [porta]
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { ROOT } from './lib.mjs';

const PREFIX = '/trilha-guara/';
const PORT = Number(process.argv[2]) || 4173;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const BLOCK = /^(fontes|work|tools|\.git|\.claude|node_modules)(\/|$)/;

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/') { res.writeHead(302, { Location: PREFIX }); return res.end(); }
  if (!url.pathname.startsWith(PREFIX)) { res.writeHead(404); return res.end('fora do escopo'); }
  let rel = decodeURIComponent(url.pathname.slice(PREFIX.length)) || 'index.html';
  rel = normalize(rel).replace(/\\/g, '/');
  if (rel.startsWith('..') || BLOCK.test(rel)) { res.writeHead(403); return res.end('proibido'); }
  try {
    let file = join(ROOT, rel);
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(body);
  } catch (e) { res.writeHead(404); res.end('não encontrado'); }
}).listen(PORT, () => console.log(`http://localhost:${PORT}${PREFIX}`));
