'use strict';
// 대나무 피리 (Figma iPhone 17 - 59 / 69 / 68 / 67 / 66 / 84)
// 4-7-8 호흡: 4초 들이쉬고 → 7초 멈추고 → 8초 내쉬고, 반복.
//   원 a·b·c·d (가운데부터): 들이쉴 때 a가 1초 동안 커지고, 이어서 1초씩 b → c → d 크기까지 차례로 커진다 (69→68→67→66).
//   7초 그대로 (66). 내쉴 때 d → c → b → a 순서로 2초씩 줄어든다 (66→84→사라짐).
//   배경 나뭇잎: 4초 동안 올라가고, 7초 멈추고, 8초 동안 내려온다.
(function(){
const canvas=document.querySelector('#fluteLeaves'),ctx=canvas.getContext('2d');
const rings=['a','b','c','d'].map(r=>document.querySelector(`#screen-flute .ring[data-r=${r}]`));
const text=document.querySelector('#breathText'),sec=document.querySelector('#breathSec'),word=document.querySelector('#breathWord');

const IN=4,HOLD=7,OUT=8,CYCLE=IN+HOLD+OUT;
const START_DELAY=2.4;                       // 화면이 다 나타난 뒤(공통 페이드) 시작
const SIZE=[119,167,216,263];                // a b c d 지름 (Figma)
const RISE=260;                              // 나뭇잎이 올라가는 거리 (Figma 높이 830 기준, 잎마다 깊이에 따라 다름)
const LABEL={in:['4초','들이쉬고'],hold:['7초','멈추고'],out:['8초','내쉬고']};

const clamp01=x=>Math.max(0,Math.min(1,x));
const ease=x=>{x=clamp01(x);return x*x*(3-2*x)};   // 자연스럽게 가속·감속
let running=false,raf=0,t0=0,last=0,W=0,H=0,DPR=1,leaves=[],shownLabel='';

// ---------- 원 ----------
// 시간 t(초, 한 사이클 안)에서 각 원의 지름과 보이는 정도(0~1)
function ringState(t){
  const s=SIZE,d=[0,0,0,0],k=[0,0,0,0];
  if(t<IN){                                   // 들이쉬기: 1초씩
    d[0]=s[0]*ease(t);k[0]=ease(t*2);
    for(let i=1;i<4;i++){const p=ease(t-i);d[i]=s[i-1]+(s[i]-s[i-1])*p;k[i]=t>i?p:0}
  }else if(t<IN+HOLD){                        // 멈추기
    for(let i=0;i<4;i++){d[i]=s[i];k[i]=1}
  }else{                                      // 내쉬기: 2초씩, 바깥(d)부터
    const u=t-IN-HOLD;
    for(let i=3;i>=1;i--){const p=ease((u-(3-i)*2)/2);d[i]=s[i]-(s[i]-s[i-1])*p;k[i]=1-p}
    const p=ease((u-6)/2);d[0]=s[0]*(1-p);k[0]=1-ease((u-6.6)/1.4);
  }
  return{d,k};
}
// 문구: 단계가 바뀌는 순간에는 살짝 사라졌다가 새 문구로
function label(t){
  if(t<IN)return['in',ease(t*1.5)*clamp01((IN-t)/.25)];
  if(t<IN+HOLD)return['hold',clamp01((t-IN)/.25)*clamp01((IN+HOLD-t)/.25)];
  const u=t-IN-HOLD;return['out',clamp01(u/.25)*(1-ease((u-6.4)/1.4))];
}

// ---------- 나뭇잎 ----------
// 연두·청록 두 계열 (Figma 배경). 일부는 옆으로 돌아 얇게 보인다.
const COLORS=['#8FC587','#93C98B','#86BE80','#5DA88A','#4E9C80'];
function rand(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function makeLeaves(){
  const r=rand(20261204);leaves=[];
  // 크게 올라가도 화면이 비지 않도록 화면 아래쪽 바깥까지 잎을 깔아 둔다
  for(let i=0;i<26;i++){
    const depth=.6+r()*.55;                    // 멀수록 작고 옅고 덜 움직인다
    // Figma처럼 대부분 세로로 비스듬히 선 잎 (위·아래 방향 ±60°)
    const upright=-Math.PI/2+(r()-.5)*Math.PI*.67+(r()<.5?Math.PI:0);
    leaves.push({x:r(),y:-.05+r()*1.45,len:(38+r()*34)*depth,angle:upright,flip:r()*Math.PI*2,flipSpeed:(r()-.5)*2,depth,color:COLORS[Math.floor(r()*COLORS.length)],alpha:.55+depth*.4,
      // 물리: 잎마다 무게감(용수철 세기 k)과 출렁임(감쇠 zeta), 올라가는 정도가 조금씩 다르다
      liftK:.8+r()*.45,k:5+r()*6,zeta:.45+r()*.3,ph:r()*Math.PI*2,wob:.6+r()*.8,
      oy:0,vy:0,ox:0,vx:0,tilt:0,vt:0});
  }
}
function leafPath(L){ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(L*.22,-L*.32,L*.7,-L*.28,L,0);ctx.bezierCurveTo(L*.72,L*.08,L*.3,L*.1,0,0)}
// 사이클 안에서 나뭇잎이 올라가 있는 정도 (0 = 제자리, 1 = 다 올라감)
function lift(t){if(t<IN)return ease(t/IN);if(t<IN+HOLD)return 1;return 1-ease((t-IN-HOLD)/OUT)}

function units(){const cs=getComputedStyle(document.documentElement);return{v:parseFloat(cs.getPropertyValue('--v'))||1,u:parseFloat(cs.getPropertyValue('--u'))||1}}
function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio||1,2);
  if(!w||!h)return false;
  if(w!==W||h!==H||dpr!==DPR){W=w;H=h;DPR=dpr;canvas.width=Math.round(W*DPR);canvas.height=Math.round(H*DPR)}
  return true;
}
// 물리: 각 잎은 목표 높이(호흡에 따라 오르내림)를 용수철·감쇠로 따라간다.
//   → 살짝 늦게 출발하고, 조금 지나쳤다가 되돌아와 자리를 잡는다.
//   움직이는 동안은 공기 저항처럼 좌우로 펄럭이며 기울고 빠르게 뒤집힌다.
//   멈춤(7초) 동안 목표 높이는 고정 → 잎의 자리는 그대로, 각자 잔잔하게 흔들리고 돈다.
let clock=0;
function step(dt,L){
  clock+=dt;
  // 큰 프레임 간격에도 안정적으로: 1/120초 단위로 나눠 계산
  for(let n=Math.ceil(dt/(1/120)),h=dt/Math.max(n,1);n>0;n--){
    for(const l of leaves){
      const target=-L*RISE*l.depth*l.liftK,c=2*Math.sqrt(l.k)*l.zeta;
      l.vy+=(l.k*(target-l.oy)-c*l.vy)*h;l.oy+=l.vy*h;
      const flutter=Math.sin(clock*2.2*l.wob+l.ph)*Math.abs(l.vy)*.9;
      l.vx+=(-3*l.ox-2.2*l.vx+flutter)*h;l.ox+=l.vx*h;
      l.vt+=(6*(l.vx*.012-l.tilt)-3*l.vt)*h;l.tilt+=l.vt*h;
      l.flip+=h*l.flipSpeed*(.25+Math.abs(l.vy)/60);
    }
  }
}
function drawLeaves(t,cycling,dt){
  if(!resize())return;
  const {v,u}=units();
  step(dt,cycling?lift(t):0);
  ctx.setTransform(DPR,0,0,DPR,0,0);ctx.clearRect(0,0,W,H);
  for(const l of leaves){
    // 늘 있는 잔잔한 흔들림 (자리는 그대로)
    const wx=Math.sin(clock*.7*l.wob+l.ph)*3,wy=Math.cos(clock*.55*l.wob+l.ph)*2.5,wr=Math.sin(clock*.9*l.wob+l.ph*2)*.12;
    const x=l.x*W+(l.ox+wx)*u,y=l.y*H+(l.oy+wy)*v;
    const squash=.18+.82*Math.abs(Math.cos(l.flip));
    ctx.save();ctx.translate(x,y);ctx.rotate(l.angle+l.tilt+wr);ctx.scale(1,squash);
    ctx.globalAlpha=l.alpha*(.55+.45*squash);ctx.fillStyle=l.color;leafPath(l.len*u);ctx.fill();ctx.restore();
  }
  ctx.globalAlpha=1;
}

function frame(now){
  if(!running)return;
  const dt=last?Math.min((now-last)/1000,.05):0;last=now;
  const elapsed=(now-t0)/1000-START_DELAY,cycling=elapsed>=0;
  render(cycling?elapsed%CYCLE:0,cycling,dt);
  raf=requestAnimationFrame(frame);
}
// 한 순간(t초)의 화면: 나뭇잎·원·문구
function render(t,cycling,dt){
  drawLeaves(t,cycling,dt);
  const {d,k}=cycling?ringState(t):{d:[0,0,0,0],k:[0,0,0,0]};
  rings.forEach((el,i)=>{el.style.transform=`translate(-50%,-50%) scale(${d[i]/SIZE[3]})`;el.style.opacity=k[i]});
  const [phase,op]=cycling?label(t):['in',0];
  if(phase!==shownLabel){sec.textContent=LABEL[phase][0];word.textContent=LABEL[phase][1];shownLabel=phase}
  text.style.opacity=op;
}

makeLeaves();
globalThis.FluteScene={
  enter(){if(running)return;running=true;t0=performance.now();last=0;shownLabel='';makeLeaves();raf=requestAnimationFrame(frame)},
  leave(){running=false;cancelAnimationFrame(raf)},
  // 확인용: 사이클의 t초 순간을 그린다
  renderAt(t){render(t,true,0)}
};
})();
