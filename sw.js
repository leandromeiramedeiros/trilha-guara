/* Offline-first simples.
   - Arquivos de conteúdo versionados (?v=hash): cache primeiro (imutáveis), em cache próprio que sobrevive às atualizações do app.
   - Todo o resto (shell, manifest de conteúdo): rede primeiro com retorno ao cache. */
const CACHE = 'trilha-v6';
const DATA = 'trilha-dados';
const SHELL = ['./', 'index.html', 'css/app.css', 'css/mod-mental.css', 'css/mod-imprimir.css', 'js/app.js', 'js/treino.js', 'js/mental.js', 'js/mental-gen.js', 'js/imprimir.js', 'js/util.js', 'js/store.js', 'js/data.js', 'js/plan.js', 'js/quiz.js', 'js/study.js', 'js/home.js', 'js/flow.js', 'js/provas.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'data/manifest.json', 'data/conferir.json'];

self.addEventListener('install', e => {
  // 'reload' ignora o cache HTTP: o shell novo nunca mistura arquivos de versões diferentes
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const data = await caches.open(DATA);
    for (const k of await caches.keys()) {
      if (k === CACHE || k === DATA) continue;
      // conteúdo já baixado nas versões antigas continua disponível offline
      const old = await caches.open(k);
      for (const req of await old.keys()) if (new URL(req.url).searchParams.has('v')) { const res = await old.match(req); if (res) await data.put(req, res); }
      await caches.delete(k);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const versioned = url.searchParams.has('v');
  e.respondWith((async () => {
    if (versioned) {
      const data = await caches.open(DATA);
      const hit = await data.match(req);
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (res.ok) {
          await data.put(req, res.clone());
          // versões antigas do mesmo arquivo saem do cache
          for (const k of await data.keys()) if (k.url !== req.url && new URL(k.url).pathname === url.pathname) data.delete(k);
        }
        return res;
      } catch (err) {
        const old = await data.match(req, { ignoreSearch: true }); // sem rede: a versão anterior é melhor que nada
        if (old) return old;
        throw err;
      }
    }
    const cache = await caches.open(CACHE);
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
