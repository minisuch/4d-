// 만파식적 서비스 워커: 앱을 기기에 저장해 두어 인터넷이 없어도 열리게 한다.
//   - 화면(HTML)은 인터넷이 되면 항상 최신으로 받고, 안 되면 저장해 둔 것을 쓴다.
//   - 그림·소리·글꼴·코드는 저장해 둔 것을 바로 쓰고(빠름), 뒤에서 새로 받아 갱신한다.
const CACHE='manpa-v2';
const FILES=[
"./",
"art/flute.svg",
"art/logo.svg",
"art/menu-flute.svg",
"art/menu-slice.svg",
"art/menu-voice.svg",
"art/question.svg",
"art/rec/n211_3263.svg",
"art/rec/n211_3268.svg",
"art/rec/n211_3276.svg",
"art/rec/n211_3284.svg",
"art/rec/n211_3289.svg",
"art/rec/n211_3294.svg",
"art/rec/n211_3299.svg",
"art/rec/n211_4127.svg",
"art/rec/n211_4131.svg",
"art/rec/n211_4146.svg",
"art/rec/n211_4149.svg",
"art/rec/n220_6212.svg",
"art/rec/n220_6394.svg",
"art/rec/n242_4291.svg",
"art/rec/n242_4300.svg",
"art/rec/n242_4317.svg",
"art/rec/n251_4967.svg",
"art/rec/n251_4972.svg",
"art/rec/n257_4994.svg",
"art/rec/n257_5005.svg",
"art/rec/n257_5007.svg",
"art/rec/n257_5018.svg",
"art/rec/n257_5019.svg",
"art/rec/n257_5052.svg",
"art/rec/n257_5062.svg",
"art/rec/n257_5072.svg",
"art/rec/n260_5793.svg",
"art/rec/n260_5794.svg",
"art/rec/n260_5795.svg",
"fonts/SANGJUHaerye.otf",
"icons/caret.svg",
"icons/icon-180.png",
"icons/icon-192.png",
"icons/icon-512.png",
"icons/icon-maskable-512.png",
"index.html",
"js/flute-sound.js",
"js/flute.js",
"js/home.js",
"js/main.js",
"js/record.js",
"js/slice.js",
"js/units.js",
"js/voice.js",
"manifest.json",
"sounds/breeze.mp3",
"sounds/slice.mp3",
"style.css"
];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const req=e.request;if(req.method!=='GET'||new URL(req.url).origin!==location.origin)return;
  const isPage=req.mode==='navigate'||req.destination==='document';
  if(isPage){
    // 브라우저의 HTTP 캐시(최대 10분)를 건너뛰고 항상 서버에 최신인지 확인
    e.respondWith(fetch(req,{cache:'no-cache'}).then(r=>{const c=r.clone();caches.open(CACHE).then(x=>x.put(req,c));return r}).catch(()=>caches.match(req,{ignoreSearch:true}).then(r=>r||caches.match('./index.html'))));
    return;
  }
  // 저장본이 있으면 바로 쓰고, 뒤에서 새로 받아 저장본을 갱신 (그림·소리를 바꿔도 다음 실행 때 반영)
  e.respondWith(caches.match(req).then(hit=>{
    const net=fetch(req).then(r=>{if(r.ok){const c=r.clone();caches.open(CACHE).then(x=>x.put(req,c))}return r});
    if(hit){net.catch(()=>{});return hit}
    return net.catch(()=>caches.match(req,{ignoreSearch:true}));
  }));
});
