'use strict';
// 슬라이스 화면: bamboo-slice의 베기 동작·대나무 디자인·베는 선 효과를 그대로 옮긴 것.
// 바뀐 점: 폭탄·목숨·게임 오버 없음. 점수 대신 벤 나무 수 / 쌓인 마디 / 콤보를 화면 하단에 표시.
// 일시정지·계속·다시 시작은 앱 화면(Figma iPhone 17 - 62 / 83)에서 제어.
(function(){
const canvas=document.querySelector('#sliceScene'),ctx=canvas.getContext('2d');
const TAU=Math.PI*2,TRAIL_LIFE=.28,TRAIL_OPACITY=.5,COMBO_WINDOW=.45;
const rng=(a,b)=>a+Math.random()*(b-a);
// +1 · N COMBO 글자: 앱의 다른 글자와 같은 상주해례체, 크기는 화면 비율(--u)에 맞춤
const LABEL_FONT='"SANGJU Haerye","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
const U=()=>parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u'))||1;
// 화면에는 Figma대로 '쌓인 마디'만 표시 (벤 나무 수·콤보는 계속 집계)
const ui={trees:document.querySelector('#statTrees'),nodes:document.querySelector('#statNodes'),combo:document.querySelector('#statCombo')};
let W=0,H=0,DPR=1,previous=null,clock=0,nextWave=1.2,running=false,paused=false,raf=0,pointer=null,audio=null;
let combo=0,comboAt=0,comboX=0,comboY=0;
let objects=[],pieces=[],particles=[],trails=[],labels=[];
// 벤 나무 수: 한 번이라도 벤 대나무 수 / 쌓인 마디: 성공한 모든 베기 횟수(조각을 다시 벤 것 포함) / 콤보: 이번 판 최고 연속 베기
const stats={trees:0,nodes:0,combo:0};
let trailCanvas=null;

function trailLayer(){trailCanvas??=document.createElement('canvas');if(trailCanvas.width!==canvas.width||trailCanvas.height!==canvas.height){trailCanvas.width=canvas.width;trailCanvas.height=canvas.height}return trailCanvas}
function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return false;
  const dpr=Math.min(devicePixelRatio||1,2);
  if(w!==W||h!==H||dpr!==DPR){
    if(W&&H)for(const list of [objects,pieces,particles,labels])for(const o of list){o.x*=w/W;o.y*=h/H}
    W=w;H=h;DPR=dpr;canvas.width=Math.round(W*DPR);canvas.height=Math.round(H*DPR);trails=[];
  }
  return true;
}
function syncStats(){for(const k in ui)if(ui[k])ui[k].textContent=stats[k]}
// 벨 때 효과음: sounds/slice.mp3 (칼로 베는 소리). 파일은 미리 받아 두고, 오디오가 깨어나면 디코드한다.
const sliceFile=globalThis.fetch?fetch('sounds/slice.mp3').then(r=>r.ok?r.arrayBuffer():null).catch(()=>null):Promise.resolve(null);
let sliceBuf=null,sliceDecoding=false,lastSlice=0;
function decodeSlice(){
  if(!audio||sliceBuf||sliceDecoding)return;sliceDecoding=true;
  sliceFile.then(ab=>{if(!ab)return;
    // 아이폰 예전 Safari는 콜백 방식만 지원
    const done=b=>{sliceBuf=b},fail=()=>{sliceDecoding=false};
    const p=audio.decodeAudioData(ab.slice(0),done,fail);if(p&&p.then)p.then(done,fail);
  });
}
function sound(){
  if(!audio)return;
  if(sliceBuf){
    const now=audio.currentTime;if(now-lastSlice<.05)return;lastSlice=now;   // 한 번에 여러 개를 베어도 소리가 뭉개지지 않게
    // 음량: 원본의 35%
    try{const s=audio.createBufferSource(),g=audio.createGain();g.gain.value=.35;s.buffer=sliceBuf;s.connect(g).connect(audio.destination);s.start()}catch{}
    return;
  }
  // 파일을 아직 못 불러왔을 때만 예전 합성음
  synthSound();
}
function synthSound(){if(!audio)return;try{const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;o.connect(g);g.connect(audio.destination);o.type='triangle';o.frequency.setValueAtTime(600+combo*90,t);o.frequency.exponentialRampToValueAtTime(140,t+.13);g.gain.setValueAtTime(.035,t);g.gain.exponentialRampToValueAtTime(.0001,t+.2);o.start(t);o.stop(t+.21)}catch{}}
function enableAudio(){try{const AC=globalThis.AudioContext||globalThis.webkitAudioContext;if(!audio&&AC)audio=new AC();if(audio?.state==='suspended')audio.resume().catch(()=>{});decodeSlice()}catch{}}
function bladeLeaf(x,y,length,angle,color){ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(length*.34,-length*.17,length*.78,-length*.12,length,0);ctx.bezierCurveTo(length*.65,length*.14,length*.22,length*.15,0,0);ctx.fill();ctx.restore()}
function bambooArt(){
  ctx.fillStyle='#70A981';
  ctx.beginPath();ctx.roundRect(-12,-61,24,122,[0,0,2,2]);ctx.fill();
  ctx.fillStyle='#C5DAB7';ctx.fillRect(-12,-12,24,6);ctx.fillRect(-12,40,24,5);
  ctx.fillStyle='#283929';ctx.beginPath();ctx.ellipse(0,-61,12,2.6,0,0,TAU);ctx.fill();
  ctx.save();ctx.translate(9,-6);ctx.rotate(-.22);ctx.fillStyle='#8CBB80';ctx.beginPath();ctx.moveTo(0,0);
  ctx.bezierCurveTo(44*.22,-44*.2,44*.68,-44*.2,44,0);ctx.bezierCurveTo(44*.72,44*.12,44*.28,44*.12,0,0);ctx.fill();ctx.restore();
}
function gravity(){return Math.max(450,H*.94)}
function launch(index=0,count=1){
  const size=Math.min(1.25,Math.max(.6,Math.min(W/402,H/830))),x=W*.5+(index-(count-1)/2)*Math.min(W*.18,100)+rng(-W*.14,W*.14);
  // 화면 위쪽~가운데(통계 글자보다 위)에서 정점을 찍도록
  const apex=rng(H*.2,H*.42);
  objects.push({x:Math.max(45,Math.min(W-45,x)),y:H+100*size,vx:rng(-W*.12,W*.12),vy:-Math.sqrt(2*gravity()*(H+100*size-apex)),angle:rng(-.65,.65),spin:rng(-1.9,1.9),scale:size,cut:false,original:true});
}
function wave(){const count=Math.min(5,2+Math.floor(clock/22))+(Math.random()>.6?1:0);for(let i=0;i<count;i++)launch(i,count);nextWave=clock+Math.max(1.25,2.5-clock*.009)+rng(0,.5)}
function localPoint(p,o){const x=(p.x-o.x)/o.scale,y=(p.y-o.y)/o.scale,c=Math.cos(o.angle),s=Math.sin(o.angle);return{x:x*c+y*s,y:-x*s+y*c}}
function polygonArea(poly){let area=0;for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length];area+=p.x*q.y-p.y*q.x}return Math.abs(area)*.5}
function segmentHitsPolygon(p,q,poly){
  if(poly.length<3)return false;let low=0,high=1;
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],ex=b.x-a.x,ey=b.y-a.y;
    const c=ex*(p.y-a.y)-ey*(p.x-a.x),d=ex*(q.y-p.y)-ey*(q.x-p.x);
    if(Math.abs(d)<1e-8){if(c<0)return false}else if(d>0)low=Math.max(low,-c/d);else high=Math.min(high,-c/d);
    if(low>high)return false;
  }
  return true;
}
function hitSegment(a,b,o){const p=localPoint(a,o),q=localPoint(b,o);if(o.hitPoly)return segmentHitsPolygon(p,q,o.hitPoly);let low=0,high=1;for(const [origin,delta,min,max] of [[p.x,q.x-p.x,-15,15],[p.y,q.y-p.y,-62,62]]){if(Math.abs(delta)<1e-8){if(origin<min||origin>max)return false}else{let t1=(min-origin)/delta,t2=(max-origin)/delta;if(t1>t2)[t1,t2]=[t2,t1];low=Math.max(low,t1);high=Math.min(high,t2);if(low>high)return false}}return true}
function clipHalf(poly,a,b,side){const cross=p=>((b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x))*side,result=[];for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length],cp=cross(p),cq=cross(q);if(cp>=0)result.push(p);if((cp>=0)!==(cq>=0)){const t=cp/(cp-cq);result.push({x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t})}}return result}
function finishCombo(){if(combo>=3)labels.push({x:comboX,y:comboY-30,text:`${combo} COMBO`,life:1.1,max:1.1,color:'#585451',big:true});combo=0}
function cutObject(o,a,b){
  if(o.cut)return;
  const p=localPoint(a,o),q=localPoint(b,o),dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1;
  const polygon=o.poly||[{x:-16,y:-65},{x:57,y:-65},{x:57,y:64},{x:-16,y:64}];
  const body=o.hitPoly||[{x:-12,y:-61},{x:12,y:-61},{x:12,y:61},{x:-12,y:61}];
  const halves=[-1,1].map(side=>({side,poly:clipHalf(polygon,p,q,side),hitPoly:clipHalf(body,p,q,side)}));
  if(halves.some(h=>polygonArea(h.hitPoly)<18))return;   // 가장자리를 스치기만 한 건 인정하지 않음
  o.cut=true;
  if(clock-comboAt>COMBO_WINDOW)finishCombo();combo++;comboAt=clock;comboX=(a.x+b.x)*.5;comboY=(a.y+b.y)*.5;sound();
  if(o.original)stats.trees++;
  stats.nodes++;
  if(combo>=2&&combo>stats.combo)stats.combo=combo;
  syncStats();
  for(const {side,poly,hitPoly} of halves){pieces.push({...o,original:false,cut:false,poly,hitPoly,readyAt:clock+.09,vx:o.vx*.65-dy/len*side*75,vy:Math.min(o.vy*.25,-90)+dx/len*side*65,spin:o.spin*.5+side*rng(.7,1.6),life:2.4,max:2.4})}
  const center=body.reduce((sum,v)=>({x:sum.x+v.x/body.length,y:sum.y+v.y/body.length}),{x:0,y:0});
  const x=o.x+(center.x*Math.cos(o.angle)-center.y*Math.sin(o.angle))*o.scale,y=o.y+(center.x*Math.sin(o.angle)+center.y*Math.cos(o.angle))*o.scale;
  burst(x,y,12);labels.push({x,y:y-12,text:'+1',life:.65,max:.65,color:'#a8cf95'});
}
function burst(x,y,count){for(let i=0;i<count;i++)particles.push({x,y,vx:rng(-170,170),vy:rng(-190,65),angle:rng(0,TAU),spin:rng(-4,4),size:rng(3,9),life:rng(.4,1),color:['#8CBB80','#4f9573','#C5DAB7'][i%3]})}
function slice(a,b){
  if(paused||!running||Math.hypot(b.x-a.x,b.y-a.y)<2)return;
  const targets=[...objects,...pieces.filter(p=>p.life>0&&clock>=p.readyAt)];
  for(const o of targets)if(!o.cut&&hitSegment(a,b,o))cutObject(o,a,b);
  pieces=pieces.filter(p=>!p.cut);
}
function update(dt){
  clock+=dt;if(clock>=nextWave)wave();if(combo&&clock-comboAt>COMBO_WINDOW)finishCombo();
  // 놓친 대나무는 그냥 화면 아래로 사라진다(벌점·게임 오버 없음)
  for(const o of objects){o.x+=o.vx*dt;o.y+=o.vy*dt;o.vy+=gravity()*dt;o.angle+=o.spin*dt;if(o.y>H+130&&o.vy>0)o.cut=true}objects=objects.filter(o=>!o.cut);
  for(const p of pieces){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=gravity()*dt;p.angle+=p.spin*dt;p.life-=dt}pieces=pieces.filter(p=>!p.cut&&p.life>0&&p.y<H+200);
  for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=gravity()*.6*dt;p.angle+=p.spin*dt;p.life-=dt}particles=particles.filter(p=>p.life>0);
  for(const t of trails)t.life-=dt;trails=trails.filter(t=>t.life>0);for(const l of labels){l.y-=dt*35;l.life-=dt}labels=labels.filter(l=>l.life>0);
}
function drawObject(o,fragment=false){ctx.save();ctx.translate(o.x,o.y);ctx.rotate(o.angle);ctx.scale(o.scale,o.scale);if(fragment){ctx.globalAlpha=Math.min(1,o.life/.4);ctx.beginPath();o.poly.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.clip()}bambooArt();ctx.restore()}
function draw(){
  if(!resize())return;
  ctx.setTransform(DPR,0,0,DPR,0,0);ctx.clearRect(0,0,W,H);
  for(const p of pieces)drawObject(p,true);for(const o of objects)drawObject(o);
  for(const p of particles){ctx.save();ctx.globalAlpha=Math.min(1,p.life*2);bladeLeaf(p.x,p.y,p.size,p.angle,p.color);ctx.restore()}
  // 베는 선: 꼬리는 연하고 가늘게, 손끝 쪽은 #585451. 별도 레이어에 그린 뒤 50%로 합성.
  const layer=trailLayer(),tc=layer.getContext('2d');
  tc.setTransform(1,0,0,1,0,0);tc.clearRect(0,0,layer.width,layer.height);tc.setTransform(DPR,0,0,DPR,0,0);
  tc.lineCap='round';for(const t of trails){const k=Math.max(0,t.life/TRAIL_LIFE),m=(1-k)**.8,mix=(head,tail)=>Math.round(head+(tail-head)*m);tc.strokeStyle=`rgb(${mix(88,225)},${mix(84,221)},${mix(81,217)})`;tc.globalAlpha=Math.min(1,k*3);tc.lineWidth=.4+1.8*k;tc.beginPath();tc.moveTo(t.a.x,t.a.y);tc.lineTo(t.b.x,t.b.y);tc.stroke()}tc.globalAlpha=1;
  if(trails.length){ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=TRAIL_OPACITY;ctx.drawImage(layer,0,0);ctx.restore()}
  for(const l of labels){ctx.globalAlpha=Math.min(1,l.life/.25)*(l.big?.7:1);ctx.fillStyle=l.color;ctx.textAlign='center';ctx.font=`${(l.big?24:17)*U()}px ${LABEL_FONT}`;ctx.fillText(l.text,l.x,l.y)}ctx.globalAlpha=1;
}
function frame(t){if(!running)return;const dt=previous===null?0:Math.min((t-previous)/1000,.033);previous=t;if(!paused)update(dt);draw();raf=requestAnimationFrame(frame)}

// 입력: 드래그로 베기. 짧게 탭해도 그 자리를 짧게 벤다.
function point(e){const r=canvas.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}}
canvas.addEventListener('pointerdown',e=>{if(paused||!running||pointer||e.button>0)return;enableAudio();finishCombo();const p=point(e);pointer={id:e.pointerId,x:p.x,y:p.y,sx:p.x,sy:p.y,startX:p.x,startY:p.y,moved:0,at:performance.now()};canvas.setPointerCapture(e.pointerId)});
canvas.addEventListener('pointermove',e=>{if(!pointer||e.pointerId!==pointer.id)return;for(const ev of e.getCoalescedEvents?.()||[e]){if(!pointer)break;const next=point(ev);pointer.moved=Math.max(pointer.moved,Math.hypot(next.x-pointer.startX,next.y-pointer.startY));slice(pointer,next);if(pointer){pointer.x=next.x;pointer.y=next.y;smoothTrail(next)}}});
// 선 흔들림 보정: 그려지는 선만 부드럽게(판정은 실제 손 위치 그대로)
function smoothTrail(next){const dist=Math.hypot(next.x-pointer.sx,next.y-pointer.sy),a=Math.min(.85,.22+dist/90)*.8,prev={x:pointer.sx,y:pointer.sy};pointer.sx+=(next.x-pointer.sx)*a;pointer.sy+=(next.y-pointer.sy)*a;if(!paused&&Math.hypot(pointer.sx-prev.x,pointer.sy-prev.y)>=.5)trails.push({a:prev,b:{x:pointer.sx,y:pointer.sy},life:TRAIL_LIFE})}
function tapCut(p){const ang=-Math.PI/5,dx=Math.cos(ang)*36,dy=Math.sin(ang)*36,a={x:p.x-dx,y:p.y-dy},b={x:p.x+dx,y:p.y+dy};slice(a,b);trails.push({a,b,life:TRAIL_LIFE})}
function endPointer(e){if(pointer?.id!==e.pointerId)return;if(e.type==='pointerup'&&pointer.moved<8&&performance.now()-pointer.at<350)tapCut({x:pointer.startX,y:pointer.startY});pointer=null;finishCombo()}
canvas.addEventListener('pointerup',endPointer);canvas.addEventListener('pointercancel',endPointer);canvas.addEventListener('lostpointercapture',endPointer);

function reset(){objects=[];pieces=[];particles=[];trails=[];labels=[];clock=0;nextWave=1.2;combo=0;pointer=null;previous=null;stats.trees=0;stats.nodes=0;stats.combo=0;syncStats()}

let started=false;
globalThis.SliceGame={
  enter(){if(running)return;running=true;started=true;enableAudio();previous=null;raf=requestAnimationFrame(frame)},
  get started(){return started},
  leave(){running=false;cancelAnimationFrame(raf);pointer=null;finishCombo()},
  pause(){paused=true;pointer=null;finishCombo()},
  resume(){paused=false;previous=null},
  restart(){reset();paused=false},
  get paused(){return paused},
  get soundReady(){return !!sliceBuf}
};
syncStats();
})();
