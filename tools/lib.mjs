import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const P = (...a) => join(ROOT, ...a);
export const readJ = p => JSON.parse(readFileSync(p, 'utf8').replace(/^﻿/, ''));
export const writeJ = (p, o) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, JSON.stringify(o, null, 1) + '\n', 'utf8'); };
export const sha = s => createHash('sha1').update(s).digest('hex').slice(0, 10);
export const topicFile = id => P('data', 'topics', id + '.json');
export const listTopicIds = () => existsSync(P('data', 'topics')) ? readdirSync(P('data', 'topics')).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).sort() : [];

/* embaralhamento determinístico (mesmo algoritmo em blind/compare) */
export function seeded(seedStr) {
  let a = parseInt(sha(seedStr).slice(0, 8), 16) >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export function perm(n, seedStr) {
  const r = seeded(seedStr), a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export const strip = s => String(s).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
