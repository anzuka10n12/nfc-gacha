// オフライン対応：ページは「ネット優先・つながらなければ保存分」、フォントや画像は「保存分優先」
const CACHE = 'koyomi-v14';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png', './icon-180.png'];

// 見出し用の書体も先にしまっておく（1回開けば、次から電波がなくても同じ見た目で開ける）。取れなくても止めない
async function keepFonts(c){
  try{
    const html = await (await c.match('./index.html')).text();
    for (const m of html.matchAll(/href="(https:\/\/fonts\.googleapis\.com\/css2[^"]+)"/g)){
      const css = await fetch(m[1]); await c.put(m[1], css.clone());
      for (const f of (await css.text()).matchAll(/url\((https:[^)]+)\)/g)) await c.put(f[1], await fetch(f[1]));
    }
  }catch(e){}
}
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE).then(() => keepFonts(c))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (req.mode === 'navigate'){
    e.respondWith(fetch(req).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put('./index.html', copy));
      return res;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  const url = new URL(req.url);
  const cacheable = url.origin === location.origin || /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!cacheable) return;
  e.respondWith(caches.match(req, { ignoreVary: true }).then(hit => hit || fetch(req).then(res => {
    if (res.ok || res.type === 'opaque'){ const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  })));
});
