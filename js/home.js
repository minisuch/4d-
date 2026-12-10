'use strict';
// 홈 흐름 (Figma)
//   1. 홈 화면-1 닉네임 → 확인 → -3 메뉴
//   -3 메뉴에서 일러스트를 누르면 -7 (이름 아래 점 + 들어가기) → 들어가기로 그 화면에
//   닉네임 확인 후 -3이 다 나타나고 0.7초 뒤 자동으로 -4(대나무 숲 설명)
//   -4 → 다음 -5(슬라이스) → 다음 -6(피리) → 다음 -7(대나무 숲이 골라진 메뉴 + 들어가기)
//   ?를 누르면 언제든 -4부터 다시 볼 수 있고, 설명 중에 ?를 누르면 메뉴로
// 화면 사이 이동은 앱 공통 페이드(--fade, 2.4초)로 교차 전환. 단, 선택 화면(2~7)의 모든 전환은 0.25초.
(function(){
const $=s=>document.querySelector(s);
const app=$('.app'),start=$('#homeStart'),menu=$('#homeMenu'),input=$('#nickname'),helpBtn=$('#helpBtn');
const FADE_MS=2400,STEP_MS=250,HOLD_MS=1250,KEY='manpa-nickname',HELP_ORDER=['voice','slice','flute'];
let currentView=null,onEnter=()=>{},autoHelp=0,speedTimer=0;
const homeEl=$('#home');
// 선택 화면(2~7)의 모든 전환은 0.25초 디졸브. 그 전환 동안만 홈의 --fade를 1초로 바꿨다가 되돌린다.
function quick(fn){clearTimeout(speedTimer);homeEl.style.setProperty('--fade',STEP_MS/1000+'s ease');fn();speedTimer=setTimeout(()=>homeEl.style.removeProperty('--fade'),STEP_MS+50)}
const fadeMs=()=>homeEl.style.getPropertyValue('--fade')?STEP_MS:FADE_MS;

function load(){try{return localStorage.getItem(KEY)||''}catch{return ''}}
function save(v){try{localStorage.setItem(KEY,v)}catch{}}

function fadeOut(view){
  if(!view||view.hidden)return;
  view.classList.remove('shown');view.classList.add('leaving');
  clearTimeout(view._t);view._t=setTimeout(()=>{if(!view.classList.contains('shown')){view.hidden=true;view.classList.remove('leaving')}},fadeMs());
}
function fadeIn(view){
  clearTimeout(view._t);view.hidden=false;view.classList.remove('leaving','shown');
  requestAnimationFrame(()=>requestAnimationFrame(()=>view.classList.add('shown')));
}
function showView(view){if(view===currentView)return;fadeOut(currentView);fadeIn(view);currentView=view}

// ---- 닉네임 입력: 키보드가 올라오면 1. 홈 화면-2 배치로 ----
// 로고+글자 덩어리와 입력칸을 transform으로 한 번에 부드럽게 옮긴다 (따로 움직이거나 두 번 출렁이지 않게).
//   키보드 위 보이는 영역(visualViewport) 기준 Figma 2 좌표(보이는 높이 486): 로고 위 y136→ 로고 높이 70, 입력칸 위 y350
//   키보드가 아직 안 올라온 첫 순간에는 키보드 높이를 미리 짐작해(화면의 42%) 한 번에 목적지로 간다.
const vv=globalThis.visualViewport,brand=start.querySelector('.home-brand'),form=start.querySelector('.home-form');
const unit=()=>parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u'))||1;
function fitToKeyboard(){
  if(!start.classList.contains('typing'))return;
  if(scrollY)scrollTo(0,0);
  const full=app.clientHeight,vh=vv?vv.height:innerHeight,top=vv?vv.offsetTop:0;
  const h=vh<full*.85?vh:full*.58;                       // 보이는 높이 (키보드 전이면 짐작값)
  const k=h/486,ku=Math.min(k,app.clientWidth/402),u=unit();
  const viewTop=start.getBoundingClientRect().top;
  const s=Math.min(1,(70*ku)/(87.8*u));
  const dyB=(top+136*k)-(viewTop+brand.offsetTop),dyF=(top+350*k)-(viewTop+form.offsetTop);
  brand.style.transform=`translateX(-50%) translateY(${dyB}px) scale(${s})`;
  form.style.transform=`translateX(-50%) translateY(${dyF}px)`;
}
input.addEventListener('focus',()=>{start.classList.add('typing');fitToKeyboard()});
input.addEventListener('blur',()=>{start.classList.remove('typing');brand.style.transform='';form.style.transform='';if(scrollY)scrollTo(0,0)});
vv?.addEventListener('resize',fitToKeyboard);vv?.addEventListener('scroll',fitToKeyboard);addEventListener('scroll',fitToKeyboard);

start.addEventListener('submit',e=>{
  e.preventDefault();
  const name=input.value.trim();
  if(!name){start.classList.remove('shake');void start.offsetWidth;start.classList.add('shake');input.focus();return}
  save(name);$('#menuNick').textContent=name;input.blur();
  setHelp(null);setPick(null);quick(()=>showView(menu));
  // -3이 다 나타난 뒤(0.25초) 1.25초 머물렀다가(제목을 읽을 시간) -4로 0.25초 디졸브
  clearTimeout(autoHelp);autoHelp=setTimeout(()=>{if(currentView===menu&&!menu.dataset.help&&!menu.dataset.pick)quick(()=>setHelp(HELP_ORDER[0]))},STEP_MS+HOLD_MS);
});

// ---- 메뉴: 고르기(-7) / 도움말(-4·5·6) ----
function setPick(item){if(item)menu.dataset.pick=item;else delete menu.dataset.pick}
function setHelp(step){
  if(step)menu.dataset.help=step;else delete menu.dataset.help;
  helpBtn.setAttribute('aria-pressed',String(!!step));
}
for(const pick of menu.querySelectorAll('.menu-pick'))pick.addEventListener('click',()=>{clearTimeout(autoHelp);quick(()=>setPick(pick.dataset.item))});
helpBtn.addEventListener('click',()=>{clearTimeout(autoHelp);quick(()=>setHelp(menu.dataset.help?null:HELP_ORDER[0]))});
// 마지막 설명(피리) 다음 → -7: 메뉴로 돌아오며 대나무 숲이 골라진 상태(점 + 들어가기)
$('#menuNext').addEventListener('click',()=>quick(()=>{const next=HELP_ORDER[HELP_ORDER.indexOf(menu.dataset.help)+1];if(next)setHelp(next);else{setPick(HELP_ORDER[0]);setHelp(null)}}));
$('#menuEnter').addEventListener('click',()=>{if(menu.dataset.pick)onEnter(menu.dataset.pick)});

input.value=load();
$('#menuNick').textContent=load()||'지수';

globalThis.Home={
  open(view='start'){
    app.classList.add('home-active');
    setHelp(null);setPick(null);
    currentView=null;start.hidden=true;menu.hidden=true;start.classList.remove('shown');menu.classList.remove('shown');
    // 메뉴로 돌아올 때는 빠르게, 앱 첫 화면(닉네임)은 기본 속도로 서서히
    if(view==='menu')quick(()=>showView(menu));else showView(start);
  },
  close(){clearTimeout(autoHelp);quick(()=>{app.classList.remove('home-active');fadeOut(currentView)});currentView=null},
  onEnter(fn){onEnter=fn}
};
})();
