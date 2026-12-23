// Keeps a copy of the app so it opens without internet. Online, the newest version always wins.
const C='fit-10',F=['./','style.css?10','data.js?10','logic.js?10','sync.js?10','ui.js?10','food.js?10','app.js?10','basic.json?1','icon-2.png','zxing/reader.js','zxing/zxing_reader.wasm',...[400,500,600,700].map(w=>`fonts/barlow-latin-${w}-normal.woff2`),...[600,700].map(w=>`fonts/oxanium-latin-${w}-normal.woff2`)];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'no-cache'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  const old=()=>caches.match(r,{ignoreSearch:r.mode==='navigate'}).then(x=>x||(r.mode==='navigate'?caches.match('./'):undefined));
  if(r.mode!=='navigate'){e.respondWith(old().then(x=>x||fetch(r)));return}
  e.respondWith(new Promise(ok=>{const t=setTimeout(()=>old().then(x=>x&&ok(x)),4000);fetch(r,{cache:'no-cache'}).then(x=>{clearTimeout(t);if(x.ok){const y=x.clone();caches.open(C).then(c=>c.put('./',y))}ok(x)}).catch(()=>{clearTimeout(t);old().then(x=>ok(x||Response.error()))})}));
});
