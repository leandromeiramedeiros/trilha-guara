/* Offline-first simples.
   - Arquivos de conteúdo versionados (?v=hash): cache primeiro (imutáveis).
   - Todo o resto (shell, manifest de conteúdo): rede primeiro com retorno ao cache. */
const CACHE = 'trilha-v6';
const SHELL = ['./', 'index.html', 'css/app.css', 'css/mod-mental.css', 'css/mod-imprimir.css', 'js/app.js', 'js/treino.js', 'js/mental.js', 'js/mental-gen.js', 'js/imprimir.js', 'js/util.js', 'js/store.js', 'js/data.js', 'js/plan.js', 'js/quiz.js', 'js/study.js', 'js/home.js', 'js/flow.js', 'js/provas.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'data/manifest.json', 'data/conferir.json'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const versioned = url.searchParams.has('v');
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (versioned) {
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone());
      return res;
    }
    try {
      const res = await fetch(req, { cache: 'no-cache' });
      if (res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) {
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      if (req.mode === 'navigate') { const idx = await cache.match('index.html'); if (idx) return idx; }
      throw err;
    }
  })());
});
