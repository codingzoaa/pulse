/* 마킨뷰 서비스 워커: 앱 설치와 오프라인 첫 화면용.
   - 페이지(index.html)와 data/*.json은 네트워크 우선, 끊겼을 때만 저장본을 씁니다(새 배포가 바로 반영됨).
   - 아이콘·매니페스트는 저장본 우선.
   - 마켓노트 서버 등 다른 주소 요청은 건드리지 않습니다(페이지가 직접 캐시 관리). */
const V='pulse-shell-v3';
const SHELL=['./','./index.html','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png','./icons/apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('pulse-shell-')&&k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);if(u.origin!==location.origin)return;
  const scope=new URL(self.registration.scope).pathname;if(!u.pathname.startsWith(scope))return;
  const net=r.mode==='navigate'||u.pathname.endsWith('.html')||u.pathname.endsWith('/')||u.pathname.includes('/data/');
  if(net){e.respondWith(fetch(r).then(res=>{if(res.ok){const c=res.clone();caches.open(V).then(x=>x.put(r.mode==='navigate'?'./index.html':r,c))}return res}).catch(()=>caches.match(r.mode==='navigate'?'./index.html':r,{ignoreSearch:r.mode==='navigate'}).then(m=>m||caches.match('./index.html'))));return}
  e.respondWith(caches.match(r).then(m=>m||fetch(r)))});
