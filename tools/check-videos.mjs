// Uso:
//   node tools/check-videos.mjs --check <id>  -> confere work/videos/<id>.json no YouTube (oEmbed), sem gravar
//   node tools/check-videos.mjs <id>          -> grava os vídeos confirmados em data/topics/<id>.json ("videos")
// Formato de work/videos/<id>.json: [ { "url": "https://www.youtube.com/watch?v=XXXXXXXXXXX", "ano": 2024, "nota": "por que vale assistir (até 60 caracteres)" } ]
// Título e canal vêm da resposta do YouTube, não de quem indicou.
import { existsSync, writeFileSync, renameSync } from 'node:fs';
import { P, readJ, topicFile } from './lib.mjs';

const check = process.argv[2] === '--check';
const id = process.argv[check ? 3 : 2];
if (!id) { console.error('uso: node tools/check-videos.mjs [--check] <id>'); process.exit(2); }
const f = P('work', 'videos', id + '.json');
if (!existsSync(f)) { console.log(`${id}: sem work/videos/${id}.json (nenhum vídeo)`); process.exit(0); }
const list = readJ(f);
const out = [];
for (const v of (Array.isArray(list) ? list : []).slice(0, 6)) {
  const m = /(?:v=|youtu\.be\/)([\w-]{11})/.exec(v.url || '');
  if (!m) { console.log(`  descartado (url inválida): ${v.url}`); continue; }
  const url = `https://www.youtube.com/watch?v=${m[1]}`;
  try {
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`);
    if (!r.ok) { console.log(`  descartado (YouTube respondeu ${r.status}): ${url}`); continue; }
    const j = await r.json();
    out.push({ titulo: String(j.title).slice(0, 110), canal: String(j.author_name).slice(0, 60), url, ...(v.ano ? { ano: v.ano } : {}), ...(v.nota ? { nota: String(v.nota).slice(0, 70) } : {}), verificado: true });
    console.log(`  ok: "${j.title}" — ${j.author_name}`);
  } catch (e) { console.log(`  descartado (erro de rede): ${url}`); }
}
const keep = out.slice(0, 4);
console.log(`${id}: ${keep.length} vídeo(s) confirmado(s)`);
if (!check) { const t = readJ(topicFile(id)); if (keep.length) t.videos = keep; else delete t.videos; const tmp = topicFile(id) + '.tmp' + process.pid; writeFileSync(tmp, JSON.stringify(t, null, 1) + '\n', 'utf8'); renameSync(tmp, topicFile(id)); }
