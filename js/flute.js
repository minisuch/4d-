'use strict';
// 대나무 피리 (Figma iPhone 17 - 59 / 69 / 68 / 67 / 66 / 84)
// 4-7-8 호흡: 4초 들이쉬고 → 7초 멈추고 → 8초 내쉬고, 반복.
//   원 a·b·c·d (가운데부터): 들이쉴 때 a가 1초 동안 커지고, 이어서 1초씩 b → c → d 크기까지 차례로 커진다 (69→68→67→66).
//   7초 그대로 (66). 내쉴 때 d → c → b → a 순서로 2초씩 줄어든다 (66→84→사라짐).
//   배경 나뭇잎: 4초 동안 올라가고, 7초 멈추고(제자리에서 흔들림), 내쉬기 8초 동안 내려와 끝날 때 도착한다(뒤집힘·흔들림 빠르기는 올라갈 때와 같음).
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
// 연두·청록 두 계열 (Figma 배경)
const COLORS=['#8FC587','#93C98B','#86BE80','#5DA88A','#4E9C80'];
function rand(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
// 레퍼런스(나뭇잎 레퍼.mov)의 움직임:
//   멈춰 있을 때는 잎이 넓은 면을 보이며 제자리에 있고,
//   움직이기 시작하면 앞뒤로 뒤집히며(옆면일 때 실처럼 얇아짐) 제자리에서 돌고, 좌우로 지그재그로 흔들리며 퍼진다.
//   다시 돌아오면 원래 배치·각도로 모이며 넓은 면을 보인다.
function makeLeaves(){
  const r=rand(20261204);leaves=[];
  // 크게 올라가도 화면이 비지 않도록 화면 아래쪽 바깥까지 잎을 깔아 둔다
  for(let i=0;i<26;i++){
    const depth=.6+r()*.55;                    // 멀수록 작고 옅고 덜 움직인다
    const upright=-Math.PI/2+(r()-.5)*Math.PI*.67+(r()<.5?Math.PI:0);
    leaves.push({x:r(),y:-.05+r()*1.45,len:(38+r()*34)*depth,angle:upright,depth,color:COLORS[Math.floor(r()*COLORS.length)],alpha:.6+depth*.35,
      // 움직임 성격: 뒤집히는 횟수(정수 → 끝나면 다시 앞면), 도는 양, 옆으로 퍼지는 양, 지그재그
      flips:1+Math.floor(r()*3),spin:(r()-.5)*2.2,scatter:(r()-.5)*120,zig:18+r()*30,zigN:1.5+r()*2,ph:r()*Math.PI*2,wob:.6+r()*.8,
      // 물리: 무게감(용수철 세기 k)과 출렁임(감쇠 zeta), 올라가는 정도
      liftK:.8+r()*.45,k:5+r()*6,zeta:.45+r()*.3,oy:0,vy:0});
  }
}
function leafPath(L){ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(L*.22,-L*.32,L*.7,-L*.28,L,0);ctx.bezierCurveTo(L*.72,L*.08,L*.3,L*.1,0,0)}
// 사이클 안에서 나뭇잎이 올라가 있는 정도 (0 = 제자리, 1 = 다 올라감)
// 올라감 4초 / 멈춤 7초 / 내려옴 8초(내쉬기 내내, 끝날 때 제자리 도착)
function lift(t){if(t<IN)return ease(t/IN);if(t<IN+HOLD)return 1;return 1-ease((t-IN-HOLD)/OUT)}

function units(){const cs=getComputedStyle(document.documentElement);return{v:parseFloat(cs.getPropertyValue('--v'))||1,u:parseFloat(cs.getPropertyValue('--u'))||1}}
function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio||1,2);
  if(!w||!h)return false;
  if(w!==W||h!==H||dpr!==DPR){W=w;H=h;DPR=dpr;canvas.width=Math.round(W*DPR);canvas.height=Math.round(H*DPR)}
  return true;
}
// 물리: 각 잎은 목표 높이(호흡에 따라 오르내림)를 용수철·감쇠로 따라간다 → 살짝 늦게 출발하고, 조금 지나쳤다 돌아와 자리를 잡는다.
// 뒤집힘·회전·지그재그는 잎이 실제로 이동한 정도(q)를 따르므로, 멈추면 같이 멈추고 돌아오면 원래 모습으로 돌아온다.
let clock=0;
function step(dt,L){
  clock+=dt;
  for(let n=Math.ceil(dt/(1/120)),h=dt/Math.max(n,1);n>0;n--){
    for(const l of leaves){
      const target=-L*RISE*l.depth*l.liftK,c=2*Math.sqrt(l.k)*l.zeta;
      l.vy+=(l.k*(target-l.oy)-c*l.vy)*h;l.oy+=l.vy*h;
    }
  }
}
function drawLeaves(t,cycling,dt){
  if(!resize())return;
  const {v,u}=units();
  step(dt,cycling?lift(t):0);
  // 내려오는 8초 동안에도 뒤집힘·지그재그는 올라갈 때(4초)와 같은 빠르기로: 진행도를 OUT/IN(=2)배로 센다
  const falling=cycling&&t>=IN+HOLD,pace=OUT/IN;
  ctx.setTransform(DPR,0,0,DPR,0,0);ctx.clearRect(0,0,W,H);
  for(const l of leaves){
    const q=l.oy/(-RISE*l.depth*l.liftK);           // 0 = 제자리, 1 = 다 올라감 (출렁이면 1을 살짝 넘음)
    const mid=Math.sin(Math.PI*Math.max(0,Math.min(1,q)));   // 이동 중간일수록 1
    // 늘 있는 잔잔한 흔들림 (멈춰 있을 때도 각자 조금씩 돌고 움직임)
    const wx=Math.sin(clock*.7*l.wob+l.ph)*7,wy=Math.cos(clock*.55*l.wob+l.ph)*6,wr=Math.sin(clock*.9*l.wob+l.ph*2)*.2,wf=Math.sin(clock*.6*l.wob+l.ph)*.7;
    const x=l.x*W+(q*l.scatter+Math.sin(m*Math.PI*l.zigN+l.ph)*l.zig*mid+wx)*u;
    const y=l.y*H+(l.oy+wy)*v;
    const m=falling?1+(1-q)*pace:q;                  // 움직임 진행도: 올라갈 때 0→1, 내려올 때 1→3 (같은 빠르기)
    const flip=m*Math.PI*l.flips+wf;                 // 앞뒤 뒤집힘: 옆면일 때 얇은 선 (끝나면 다시 넓은 면)
    const face=Math.abs(Math.cos(flip)),squash=.06+.94*face;
    ctx.save();ctx.translate(x,y);ctx.rotate(l.angle+q*l.spin+wr);ctx.scale(.85+.15*face,squash);
    ctx.globalAlpha=l.alpha*(.45+.55*face);ctx.fillStyle=l.color;leafPath(l.len*u);ctx.fill();ctx.restore();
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
  renderAt(t){makeLeaves();clock=0;for(let x=0;x<t;x+=1/60)step(1/60,lift(x));render(t,true,0)}
};
})();
