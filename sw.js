/* 가지런 서비스워커 v2 (v23.60) — 앱 화면(index.html)은 폰에 저장해 둔 것으로 바로 열고, 새 버전은 뒤에서 확인한다.
   전(v1)에는 열 때마다 앱 전체(압축 0.8MB)를 새로 받았고, 그게 끝나야 화면이 떴다. 버전 확인용으로 한 번 더 받았고,
   그 확인 요청(index.html?v=시각)까지 주소마다 따로 저장해 저장 공간이 열 때마다 늘었다.
   v2:
   - 앱 화면: 저장본이 있으면 그것으로 바로 연다. 뒤에서 서버에 '바뀌었나'만 묻고(안 바뀌었으면 본문을 받지 않는다 · 304),
     바뀌었으면 새 것을 저장하고 열려 있는 화면에 알린다(gaji-newver). 저장본이 없으면 전처럼 네트워크에서 받는다.
   - 나머지(대회 일정 races.json 등): 전과 같다 — 네트워크 우선, 실패하면 저장본.
   - 신호 없는 곳에서도 앱이 열린다(전과 같다).
   - 외부 호출(api.anthropic.com 등)은 손대지 않는다. */
const CACHE = 'runcoach';
const INDEX = new URL('./index.html', self.location).href;
const ROOT = new URL('./', self.location).href;

self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil((async () => {
  /* v1이 쌓아 둔 버전 확인용 사본(index.html?v=… · ?r=… · ?t=…)을 지운다 — 앱 파일의 복사본일 뿐, 기록·설정이 아니다 */
  try { const c = await caches.open(CACHE); const ks = await c.keys();
    await Promise.all(ks.filter(k => { try { const u = new URL(k.url); const p = u.origin + u.pathname; return (p === INDEX || p === ROOT) && u.search; } catch (err) { return false; } }).map(k => c.delete(k))); } catch (err) {}
  /* v1은 앱 화면을 '폴더 주소'(./) 이름으로 저장했다 — 한 자리(index.html)로 옮기고 옛 자리는 비운다 */
  try { const c = await caches.open(CACHE); const old = await c.match(ROOT); if (old) { if (!(await c.match(INDEX))) await c.put(INDEX, old.clone()); await c.delete(ROOT); } } catch (err) {}
  await self.clients.claim();
})()); });

/* 화면이 '새 방식 서비스워커냐'고 물으면 답한다 — 화면 쪽 옛 버전 확인(전체 내려받기)을 건너뛰게 */
self.addEventListener('message', e => {
  if (e.data === 'gaji-sw?' && e.ports && e.ports[0]) e.ports[0].postMessage('gaji-sw2');
});

async function getIndex() {
  const c = await caches.open(CACHE);
  return (await c.match(INDEX)) || null;
}

/* 뒤에서 새 버전 확인 — 저장본의 꼬리표(ETag·Last-Modified)를 보내 '바뀌었을 때만' 본문을 받는다 */
async function revalidate(hit) {
  try {
    const h = {}, et = hit.headers.get('etag'), lm = hit.headers.get('last-modified');
    if (et) h['If-None-Match'] = et; else if (lm) h['If-Modified-Since'] = lm;
    const net = await fetch(INDEX, { cache: 'no-store', headers: h });
    if (net.status !== 200) return;                       /* 304 = 안 바뀜 */
    const [a, b] = await Promise.all([net.clone().text(), hit.clone().text()]);
    const c = await caches.open(CACHE);
    await c.put(INDEX, net.clone());
    if (a === b) return;                                  /* 내용이 같으면 알리지 않는다 */
    const cl = await self.clients.matchAll({ type: 'window' });
    cl.forEach(x => { try { x.postMessage({ type: 'gaji-newver' }); } catch (err) {} });
  } catch (err) {}
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let u;
  try { u = new URL(req.url); } catch (err) { return; }
  if (u.origin !== self.location.origin) return;
  const path = u.origin + u.pathname, isIdx = path === INDEX || path === ROOT;

  /* 앱 화면 열기(주소에 ?가 없는 평소 열기) — 저장본 먼저 */
  if (isIdx && !u.search && req.mode === 'navigate') {
    e.respondWith((async () => {
      const hit = await getIndex();
      if (hit) { e.waitUntil(revalidate(hit.clone())); return hit; }
      const net = await fetch(req, { cache: 'no-store' });
      if (net && net.ok) { const c = await caches.open(CACHE); c.put(INDEX, net.clone()); }
      return net;
    })());
    return;
  }

  e.respondWith((async () => {
    try {
      const net = await fetch(req, { cache: 'no-store' });
      if (net && net.ok) {
        const c = await caches.open(CACHE);
        /* 앱 화면을 ?v=… 같은 주소로 받은 것(새 버전 적용·재설치)은 주소마다 따로 쌓지 않고 저장본 한 자리에 넣는다 */
        c.put(isIdx ? INDEX : req, net.clone());
      }
      return net;
    } catch (err) {
      const hit = isIdx ? await getIndex() : await caches.match(req);
      if (hit) return hit;
      const idx = await getIndex();
      if (idx && req.mode === 'navigate') return idx;
      throw err;
    }
  })());
});
