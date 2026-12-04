'use strict';
// 피리 화면 배경음: 차분한 명상용 드론 위에 대나무 피리(샤쿠하치 느낌)가 하나의 긴 음을 낸다.
//   - 선율·리듬·타악기·비브라토 없음. 숨결 섞인 부드러운 시작, 천천히 커졌다가 천천히 사라짐
//   - 따뜻하고 자연스러운 잔향
// 녹음 파일 없이 브라우저에서 한 번 합성(OfflineAudioContext)해 두고,
// 들이쉬기·내쉬기 동안만 울린다. 단계가 끝나면 디졸브되며 사라지고, 멈추기(hold) 동안은 조용하다.
(function(){
const LEN=12,RATE=44100;          // 가장 긴 단계(내쉬기 8초) + 사라지는 시간까지 넉넉히
const NOTE=293.66;                 // D4 (샤쿠하치 기본음 D)
let ctx=null,buffer=null,building=null,master=null,current=null;
const VOL=.35,FADE_OUT=1,FADE_TO_IN=.4;   // 멈추기 들어갈 때 1초, 내쉬기 끝→들이쉬기로 넘어갈 때 0.4초      // 전체 크기(이전 .8 → .35), 단계가 끝날 때 사라지는 시간(초)
const playing=new Set();

// 잔향: 소리가 퍼져 천천히 사라지는 방 울림 (스테레오, 약 3.8초)
function impulse(ac,sec=3.8,decay=2.6){
  const n=Math.floor(ac.sampleRate*sec),ir=ac.createBuffer(2,n,ac.sampleRate);
  for(let c=0;c<2;c++){const d=ir.getChannelData(c);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,decay)}
  return ir;
}
function noise(ac,sec){
  const n=Math.floor(ac.sampleRate*sec),b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);
  for(let i=0;i<n;i++)d[i]=Math.random()*2-1;
  return b;
}
// 천천히 커졌다가(약 2.8초) 유지, 끝에서 천천히 사라지는(약 3.2초) 모양
function envelope(g,peak,attack=1.6,release=1.5){
  g.gain.setValueAtTime(0,0);
  g.gain.linearRampToValueAtTime(peak*.15,attack*.25);
  g.gain.linearRampToValueAtTime(peak,attack);
  g.gain.setValueAtTime(peak,LEN-release);
  g.gain.linearRampToValueAtTime(0,LEN-.05);
}
async function build(){
  const oc=new OfflineAudioContext(2,LEN*RATE,RATE);
  const dry=oc.createGain();dry.gain.value=.7;
  const wet=oc.createGain();wet.gain.value=.5;
  const verb=oc.createConvolver();verb.buffer=impulse(oc);
  const out=oc.createGain();out.gain.value=.9;
  dry.connect(out);verb.connect(wet).connect(out);out.connect(oc.destination);
  const send=node=>{node.connect(dry);node.connect(verb)};

  // 피리 음: 기본음 + 약한 배음 (떨림 없이 고정된 높이)
  const flute=oc.createGain();envelope(flute,.32);
  const soft=oc.createBiquadFilter();soft.type='lowpass';soft.frequency.value=2400;soft.Q.value=.3;
  flute.connect(soft);send(soft);
  for(const [mult,amp] of [[1,1],[2,.18],[3,.07],[4,.025]]){
    const o=oc.createOscillator();o.type='sine';o.frequency.value=NOTE*mult;
    const g=oc.createGain();g.gain.value=amp;o.connect(g).connect(flute);o.start(0);o.stop(LEN);
  }
  // 숨결: 음 높이 주변으로 좁게 걸러낸 바람 소리 + 넓게 퍼진 '후' 하는 공기 소리
  const nb=noise(oc,LEN);
  for(const [type,freq,q,amp] of [['bandpass',NOTE,18,.55],['bandpass',NOTE*2,14,.18],['bandpass',1700,.7,.05]]){
    const s=oc.createBufferSource();s.buffer=nb;
    const f=oc.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q;
    const g=oc.createGain();envelope(g,amp,type==='bandpass'&&freq===1700?1:1.6);
    s.connect(f).connect(g);send(g);s.start(0);s.stop(LEN);
  }
  // 낮은 드론: 한 옥타브 아래 D와 그 위 A를 아주 작게
  const drone=oc.createGain();envelope(drone,.11,2.2,1.5);
  const dl=oc.createBiquadFilter();dl.type='lowpass';dl.frequency.value=600;
  drone.connect(dl);send(dl);
  for(const [freq,amp] of [[NOTE/2,1],[NOTE*.75,.45],[NOTE/4,.5]]){
    const o=oc.createOscillator();o.type='sine';o.frequency.value=freq;
    const g=oc.createGain();g.gain.value=amp;o.connect(g).connect(drone);o.start(0);o.stop(LEN);
  }
  return oc.startRendering();
}

globalThis.FluteSound={
  // 화면에 들어올 때(사용자가 누른 순간) 오디오를 깨우고 소리를 미리 만들어 둔다
  prepare(){
    try{
      const AC=globalThis.AudioContext||globalThis.webkitAudioContext;if(!AC||!globalThis.OfflineAudioContext)return;
      if(!ctx){ctx=new AC();master=ctx.createGain();master.gain.value=VOL;master.connect(ctx.destination)}
      if(ctx.state==='suspended')ctx.resume().catch(()=>{});
      master.gain.cancelScheduledValues(ctx.currentTime);master.gain.setValueAtTime(VOL,ctx.currentTime);
      if(!buffer&&!building)building=build().then(b=>{buffer=b}).catch(()=>{building=null});
    }catch{}
  },
  // 들이쉬기·내쉬기가 시작될 때: 한 음이 천천히 나타난다
  play(){
    if(!ctx||!buffer)return;
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
    this.fade(FADE_TO_IN);   // 앞 음(내쉬기)은 빠르게 사라지고 새 음이 나타남
    const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=buffer;s.connect(g).connect(master);s.start();
    current={s,g};playing.add(s);s.onended=()=>playing.delete(s);
  },
  // 단계가 끝날 때: 지금 음을 디졸브로 사라지게
  fade(sec=FADE_OUT){
    if(!ctx||!current)return;
    const {s,g}=current,t=ctx.currentTime;current=null;
    g.gain.cancelScheduledValues(t);g.gain.setValueAtTime(g.gain.value,t);g.gain.linearRampToValueAtTime(0,t+sec);
    try{s.stop(t+sec+.05)}catch{}
  },
  // 다른 화면으로 가면 0.8초 동안 줄이며 멈춤
  stop(){
    if(!ctx)return;
    const t=ctx.currentTime;master.gain.cancelScheduledValues(t);master.gain.setValueAtTime(master.gain.value,t);master.gain.linearRampToValueAtTime(0,t+.8);
    for(const s of playing){try{s.stop(t+.85)}catch{}}playing.clear();current=null;
  }
};
})();
