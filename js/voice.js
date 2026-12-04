'use strict';
// 말하기 화면: layered-wind의 대나무 일러스트·동작을 그대로 옮긴 것.
// 바뀐 점: 마이크 버튼 대신 화면 진입 시 자동으로 마이크를 켜고, 앱 화면에 맞게 대나무 영역을 확대해 배치.
// 배경은 단색 유지(목소리 반응 원형 빛 제거).
(function(){
const canvas=document.querySelector('#voiceScene'),ctx=canvas.getContext('2d'),hint=document.querySelector('#micHint');
const TAU=Math.PI*2,GROUND=445;
// 화면에 보여줄 월드 영역: 세 그루의 대나무와 잎 더미가 꽉 차도록 잘라낸 범위
const VIEW={x:116,y:50,w:280,h:400};
const STEM='#70A981',NODE='#C5DAB7',LEAF='#8cbb81';
const palette=['#4f9573','#69aa7b','#86bd85','#3d8064','#96c38a'];
const mic={active:false,pending:false,request:0,stream:null,context:null,source:null,analyser:null,data:null};
let time=0,last=null,gust=0,voiceLevel=0,effectiveWind=.3,leafCredit=0,layout={s:1,x:0,y:0,dpr:1},running=false,raf=0;
const falling=[],settled=[],detached=new Map(),pile=new Float32Array(52);
let anchors=[];
function rand(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const random=rand(20261106);
function line(x,y,xx,yy,width,color){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(xx,yy);ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke()}
function leafShape(length,color){ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(length*.22,-length*.2,length*.68,-length*.2,length,0);ctx.bezierCurveTo(length*.72,length*.12,length*.28,length*.12,0,0);ctx.fill()}
function attachedLeaf(id,x,y,length,angle,color,phase){
  const since=detached.has(id)?time-detached.get(id):Infinity;
  if(since<90)return;
  const growth=Math.min(1,(since-90)/10);
  if(growth===1)detached.delete(id);
  ctx.save();ctx.translate(x,y);ctx.rotate(angle+(Math.sin(time*7.2+phase)*.14+Math.sin(time*11+phase*2)*.055)*effectiveWind);
  ctx.scale(growth,growth);leafShape(length,color);
  if(growth===1){const m=ctx.getTransform(),unit=layout.s*layout.dpr;anchors.push({id,x:(m.e-layout.x*layout.dpr)/unit,y:(m.f-layout.y*layout.dpr)/unit,length:length*Math.hypot(m.a,m.b)/unit,angle:Math.atan2(m.b,m.a),color})}
  ctx.restore();
}
function bamboo(seed,x,y,scale){
  const r=rand(seed);ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
  const phase=r()*6,lean=(r()-.5)*.18;
  ctx.rotate(lean+Math.sin(time*.9+phase)*.045*effectiveWind+gust*.08);
  const nodes=9,height=310+r()*30,step=height/nodes;
  const bend=Math.sin(time*.9+phase-.6)*effectiveWind*15+gust*23;
  const curve=n=>bend*(n/nodes)**2;
  for(let n=0;n<nodes;n++){
    const thick=8.4-n*.5;ctx.save();ctx.translate(curve(n),-step*n);ctx.rotate(Math.atan2(curve(n+1)-curve(n),step));
    ctx.fillStyle=STEM;
    ctx.fillRect(-thick/2,-step-.5,thick,step+1);
    ctx.restore();
  }
  for(let n=0;n<nodes;n++){
    const thick=8.4-n*.5;ctx.save();ctx.translate(curve(n),-step*n);ctx.rotate(Math.atan2(curve(n+1)-curve(n),step));
    ctx.fillStyle=NODE;ctx.fillRect(-thick*.55,-step-1.6,thick*1.1,3.2);
    ctx.restore();
    if(n<3)continue;
    const side=n%2?1:-1,ang=side*(.9+r()*.5),len=35+r()*35;
    ctx.save();ctx.translate(curve(n),-step*n);ctx.rotate(ang+Math.sin(time*1.5+phase-n*.53)*.10*effectiveWind);
    line(0,0,0,-len,1.4,STEM);
    for(let j=0;j<7;j++){
      const dir=j%2?1:-1,ly=-len*(j+1)/8,lx=dir*(9+r()*12);
      line(0,ly,lx,ly-10,.8,STEM);
      attachedLeaf(`${seed}:${n}:${j}`,lx,ly-10,18+r()*16,-Math.PI/2+dir*(.6+r()*.8),palette[Math.floor(r()*palette.length)],phase+n+j);
      if(j>2)attachedLeaf(`${seed}:${n}:${j}:b`,lx*.4,ly-5,16+r()*13,-Math.PI/2-dir*.6,palette[Math.floor(r()*palette.length)],j*1.7+n);
    }
    attachedLeaf(`${seed}:${n}:tip`,0,-len,24,-Math.PI/2,LEAF,phase+n);ctx.restore();
  }
  ctx.restore();
}
function shedLeaf(){
  const available=anchors.filter(a=>!detached.has(a.id));
  if(!available.length||settled.length+falling.length>=2000)return false;
  const source=available[Math.floor(random()*available.length)];
  detached.set(source.id,time);
  falling.push({...source,age:0,speed:(19+random()*13)*2.5*2,phase:random()*TAU,spin:(random()-.5)*1.2,drift:(random()-.5)*9});
  return true;
}
function emissionRate(level){return level>.10?.22+3*level*level:0}
function updateLeaves(dt){
  // 작게 말하면 가끔, 크게 말하거나 소리 지르면 많이 떨어진다.
  if(mic.active&&voiceLevel>.10){
    leafCredit+=dt*emissionRate(voiceLevel);
    while(leafCredit>=1){if(shedLeaf())leafCredit-=1;else{leafCredit=Math.min(leafCredit,1);break}}
  }
  for(let i=falling.length-1;i>=0;i--){
    const leaf=falling[i];leaf.age+=dt;
    leaf.x+=dt*(leaf.drift+gust*12+Math.sin(leaf.age*2+leaf.phase)*13);
    leaf.x=Math.max(VIEW.x+8,Math.min(VIEW.x+VIEW.w-8,leaf.x));leaf.y+=dt*leaf.speed;leaf.angle+=dt*leaf.spin;
    const bin=Math.max(0,Math.min(51,Math.floor(leaf.x/10))),floor=GROUND-pile[bin];
    if(leaf.y>=floor){leaf.y=floor;leaf.angle=(random()-.5)*.55+(random()>.5?Math.PI:0);settled.push(leaf);pile[bin]=Math.min(60,pile[bin]+1.3);falling.splice(i,1)}
  }
}
function drawFallen(leaf,landed){ctx.save();ctx.translate(leaf.x,leaf.y);ctx.rotate(leaf.angle+(landed?0:Math.sin(leaf.age*2.2+leaf.phase)*.5));ctx.scale(1,landed?.65:.65+Math.abs(Math.sin(leaf.age*2+leaf.phase))*.35);leafShape(leaf.length,leaf.color);ctx.restore()}
function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio||1,2);
  if(!w||!h)return false;
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
  // 영역 전체가 들어가게 맞추고, 땅이 캔버스 아래쪽에 닿도록 정렬
  const s=Math.min(w/VIEW.w,h/VIEW.h);
  layout={s,x:(w-VIEW.w*s)/2-VIEW.x*s,y:h-VIEW.h*s-VIEW.y*s,dpr};
  return true;
}
function render(){
  if(!resize())return;const {s,x,y,dpr}=layout;ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.setTransform(s*dpr,0,0,s*dpr,x*dpr,y*dpr);ctx.lineCap='round';anchors=[];
  bamboo(7,218,GROUND,.83);bamboo(36,283,GROUND,.97);bamboo(15,250,GROUND,1.12);
  for(const leaf of settled)drawFallen(leaf,true);
  for(const leaf of falling)drawFallen(leaf,false);
}
function soundToGust(rms,sensitivity=2){const level=rms*sensitivity;if(level<=.004)return 0;return Math.min(1,Math.max(0,(20*Math.log10(level)+48)/34))}
// 바람 소리: sounds/breeze.mp3를 계속 반복 재생하되, 소리 크기를 대나무가 흔들리는 세기(gust)에 맞춘다.
//   조용하면 들리지 않고, 말하거나 소리칠수록 바람 소리가 커진다. (마이크는 에코 제거가 켜져 있어 이 소리를 목소리로 덜 듣는다)
const BREEZE_VOL=.45;
const breezeFile=globalThis.fetch?fetch('sounds/breeze.mp3').then(r=>r.ok?r.arrayBuffer():null).catch(()=>null):Promise.resolve(null);
const breeze={gain:null,source:null};
function startBreeze(context){
  breezeFile.then(ab=>{
    if(!ab||mic.context!==context||breeze.source)return;
    const go=buf=>{
      if(mic.context!==context||breeze.source)return;
      const g=context.createGain();g.gain.value=0;g.connect(context.destination);
      const s=context.createBufferSource();s.buffer=buf;s.loop=true;s.connect(g);s.start();
      breeze.gain=g;breeze.source=s;
    };
    const p=context.decodeAudioData(ab.slice(0),go,()=>{});if(p&&p.then)p.then(go,()=>{});
  });
}
function updateBreeze(){
  if(!breeze.gain||!mic.context)return;
  const target=Math.min(1,gust*1.4)*BREEZE_VOL;
  breeze.gain.gain.setTargetAtTime(target,mic.context.currentTime,gust>breeze.last?.12:.45);breeze.last=gust;
}
function updateMicrophone(dt){
  voiceLevel=0;
  if(mic.active&&mic.analyser){mic.analyser.getFloatTimeDomainData(mic.data);let mean=0;for(const s of mic.data)mean+=s;mean/=mic.data.length;let energy=0;for(const s of mic.data)energy+=(s-mean)**2;voiceLevel=soundToGust(Math.sqrt(energy/mic.data.length))}
  gust+=(voiceLevel-gust)*(1-Math.exp(-dt/(voiceLevel>gust?.08:.35)));
  effectiveWind=mic.active?gust*3.8:.3+gust*2;
  updateBreeze();
}
function frame(now){
  if(!running)return;
  const dt=last===null?0:Math.min((now-last)/1000,.04);last=now;updateMicrophone(dt);time+=dt*(1+gust*.3);updateLeaves(dt);render();raf=requestAnimationFrame(frame);
}
function showHint(text){hint.textContent=text;hint.hidden=false}
function releaseAudio(){mic.active=false;try{breeze.source?.stop()}catch{}breeze.source=null;breeze.gain=null;if(mic.stream)for(const track of mic.stream.getTracks()){track.onended=null;track.stop()}if(mic.source)mic.source.disconnect();if(mic.context)mic.context.close().catch(()=>{});Object.assign(mic,{stream:null,source:null,context:null,analyser:null,data:null})}
function stopMicrophone(){mic.request++;mic.pending=false;releaseAudio();voiceLevel=0}
async function startMicrophone(){
  if(mic.active||mic.pending)return;
  if(!globalThis.navigator?.mediaDevices?.getUserMedia){showHint('이 브라우저에서는 마이크를 쓸 수 없어요 (HTTPS로 열어 주세요)');return}
  const request=++mic.request;mic.pending=true;
  try{
    const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;if(!Audio)throw new Error('Audio unavailable');
    const context=new Audio();mic.context=context;
    const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:false},video:false});
    if(request!==mic.request){stream.getTracks().forEach(t=>t.stop());return}mic.stream=stream;
    const analyser=context.createAnalyser();analyser.fftSize=1024;const source=context.createMediaStreamSource(stream);source.connect(analyser);
    Object.assign(mic,{source,analyser,data:new Float32Array(analyser.fftSize),active:true,pending:false});
    startBreeze(context);
    for(const track of stream.getTracks())track.onended=()=>{stopMicrophone();showHint('마이크 연결이 끊겼어요 · 눌러서 다시 연결')};
    // 브라우저(특히 iPhone Safari)는 첫 터치 전까지 오디오를 멈춰 둔다. 안내 문구 없이,
    // 화면 어디든(탭 버튼 포함) 처음 누르는 순간 조용히 다시 켠다.
    if(context.state==='suspended')context.resume().catch(()=>{});
    hint.hidden=true;
  }catch(error){
    if(request!==mic.request)return;stopMicrophone();
    showHint(error?.name==='NotAllowedError'?'마이크 권한을 허용해 주세요 · 눌러서 다시 시도':'마이크를 연결하지 못했어요 · 눌러서 다시 시도');
  }
}
function wake(){
  if(mic.context?.state==='suspended')mic.context.resume().then(()=>{if(mic.active)hint.hidden=true}).catch(()=>{});
  else if(!mic.active&&!mic.pending&&running)startMicrophone();
}
hint.addEventListener('click',e=>{e.stopPropagation();hint.hidden=true;if(mic.context?.state==='suspended')wake();else{stopMicrophone();startMicrophone()}});
// iOS는 touchend/click에서만 오디오 재생을 허용하므로 여러 이벤트에서 시도한다
for(const type of ['pointerdown','touchend','click','keydown'])document.addEventListener(type,wake,{capture:true,passive:true});
globalThis.addEventListener('pagehide',stopMicrophone);
document.addEventListener('visibilitychange',()=>{last=null});

globalThis.VoiceScene={
  // 확인용: 지금 바람 소리 크기(없으면 null)
  get breezeLevel(){return breeze.gain?+breeze.gain.gain.value.toFixed(3):null},
  enter(){if(running)return;running=true;last=null;raf=requestAnimationFrame(frame);startMicrophone()},
  // 다른 탭으로 가면 마이크를 끄고 애니메이션을 멈춘다(떨어진 잎은 그대로 남음)
  leave(){running=false;cancelAnimationFrame(raf);stopMicrophone();hint.hidden=true}
};
})();
