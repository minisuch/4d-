'use strict';
// 하단 탭으로 화면 전환. 화면이 열릴 때마다 문구와 일러스트가 서서히 나타난다.
(function(){
const $=s=>document.querySelector(s);
const title=$('#title');
const tabs=[...document.querySelectorAll('.tab')];
const slicePlay=$('#slicePlay'),slicePaused=$('#slicePaused');
const indicator=$('#tabIndicator');
let current=null;

// 클래스를 뗐다가 다음 프레임에 다시 붙여야 페이드·깜빡임이 처음부터 재생된다
function replayIntro(screen){screen.classList.remove('shown');requestAnimationFrame(()=>requestAnimationFrame(()=>screen.classList.add('shown')))}

function showSliceView(paused){slicePlay.hidden=paused;slicePaused.hidden=!paused}

function leaveCurrent(){
  const prev=current&&$(`#screen-${current}`);
  if(prev){prev.hidden=true;prev.classList.remove('shown')}
  if(current==='voice')VoiceScene.leave();
  if(current==='slice'){SliceGame.pause();SliceGame.leave()}   // 다른 탭으로 가면 하던 판은 일시정지 상태로 보관
  if(current==='flute')FluteScene.leave();
  if(current==='record')RecordScene.leave();
}

function show(name){
  if(name===current)return;
  leaveCurrent();

  const screen=$(`#screen-${name}`);
  screen.hidden=false;
  title.textContent=screen.dataset.title||'';
  for(const tab of tabs){if(tab.dataset.screen===name)tab.setAttribute('aria-current','page');else tab.removeAttribute('aria-current')}
  // 선택 동그라미 이동 (첫 화면에서는 애니메이션 없이 제자리)
  indicator.classList.toggle('no-anim',current===null);
  indicator.style.setProperty('--tab-index',tabs.findIndex(t=>t.dataset.screen===name));

  if(name==='voice')VoiceScene.enter();
  if(name==='flute')FluteScene.enter();
  if(name==='record')RecordScene.enter();   // 57부터, 개체가 떨어져 담김   // 화면이 다 나타난 뒤 호흡 사이클 시작
  if(name==='slice'){
    // 처음 들어오면 바로 시작, 하던 판이 있으면 일시정지 화면으로
    const started=SliceGame.started;
    showSliceView(started&&SliceGame.paused);
    if(!started||!SliceGame.paused)SliceGame.resume();
    SliceGame.enter();
  }
  replayIntro(screen);
  current=name;
}

// 슬라이스: 일시정지 → iPhone 17 - 83, 계속 → 이어서, 다시 시작 → 처음부터
$('#slicePause').addEventListener('click',()=>{SliceGame.pause();showSliceView(true)});
$('#sliceResume').addEventListener('click',()=>{showSliceView(false);SliceGame.resume()});
$('#sliceRestart').addEventListener('click',()=>{showSliceView(false);SliceGame.restart();replayIntro($('#screen-slice'))});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&current==='slice'&&!SliceGame.paused){SliceGame.pause();showSliceView(true)}});

for(const tab of tabs)tab.addEventListener('click',()=>show(tab.dataset.screen));
// 뒤로가기: 홈 메뉴(1. 홈 화면-3)로
$('.back').addEventListener('click',()=>{leaveCurrent();current=null;Home.open('menu')});
// 홈 메뉴에서 고른 화면으로 들어가기
Home.onEnter(item=>{Home.close();show(item)});
// 앱은 1. 홈 화면-1에서 시작.
// 인터넷으로 받을 때는 폰트·그림이 늦게 도착해 등장 애니메이션 도중 글자가 바뀌거나 그림이 툭 나타날 수 있어서,
// 준비될 때까지(최대 3초) 기다렸다가 시작한다.
const ready=[document.fonts?.load('24px "SANGJU Haerye"','만파식적'),...[...document.querySelectorAll('.home img')].map(img=>img.decode?.())].filter(Boolean).map(p=>p.catch(()=>{}));
Promise.race([Promise.all(ready),new Promise(r=>setTimeout(r,3000))]).then(()=>Home.open('start'));
})();
