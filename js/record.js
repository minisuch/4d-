'use strict';
// 기록 화면 (Figma iPhone 17 - 57 → 78 → 86, 프로토타입 그대로)
//   57 "덜어낸 응어리": 접시(유리 반원)에 개체들이 화면 위에서 떨어져 담긴다.
//   접시를 드래그하면 → 78 "지수의 대나무 밭"(일): Smart animate, ease-out 0.6초
//   78에서 '주' 탭을 누르면 → 86(주): Smart animate, ease-out 0.5초
//   78·86에서 '월' 탭을 누르면 → 87(월): 같은 방식(ease-out 0.5초). 이름이 같은 '땅 · 3 × 4'는 작아지며 이동, 나머지는 디졸브
//   Smart animate: 이름이 같은 개체(새싹1·죽순1·나무1·밭1)는 위치·크기가 이어서 움직이고, 나머지는 디졸브.
(function(){
const root=document.querySelector('#rec'),scene=document.querySelector('#recScene');
const ART='art/rec/';
// 개체 표: 상태별 그림과 위치 [x, y, w, h] (Figma 좌표, 402×874 프레임 기준)
const ITEMS=[
  // 밭 (78·86)
  {id:'base', art:{day:'n257_4994',week:'n257_4994',month:'n257_4994',year:'n257_4994'}, rect:{day:[22,500,358,156],week:[22,500,358,156],month:[22,500,358,156],year:[22,500,358,156]}},
  {id:'top',  art:{day:'n257_5005',week:'n257_5005',month:'n257_5005',year:'n257_5005'}, rect:{day:[21,398,360,207],week:[21,398,360,207],month:[21,398,360,207],year:[21,398,360,207]}},
  // 주의 3×4 칸과 월의 3×4 칸은 따로 둔다 → 주→월은 이동 없이 디졸브
  {id:'grid', art:{week:'n251_4967'}, rect:{week:[21,396,360,215]}},
  {id:'gridm', art:{month:'n257_5018'}, rect:{month:[34,455.9,156,90]}},
  // 87(월)에만 있는 땅·식물
  {id:'m5', art:{month:'n257_5052'}, rect:{month:[210,455.9,156,90]}},
  {id:'m6', art:{month:'n257_5062'}, rect:{month:[123,436,156,59]}},
  {id:'m7', art:{month:'n257_5072'}, rect:{month:[123,505.8,156,59]}},
  {id:'plants', art:{month:'n257_5019'}, rect:{month:[64.5,408,220,149]}},
  {id:'plot', art:{day:'n257_5007',week:'n257_5007'}, rect:{day:[40,409,322,185],week:[150,472,102,58]}},
  // 86에만 있는 새싹들
  {id:'w1', art:{week:'n260_5794'}, rect:{week:[80.5,484.5,38,31]}},
  {id:'w2', art:{week:'n260_5795'}, rect:{week:[47.5,489.5,26,21]}},
  {id:'w3', art:{week:'n220_6394'}, rect:{week:[115,402.1,25,70]}},
  {id:'w4', art:{week:'n260_5793'}, rect:{week:[121.5,519.5,38,31]}},
  // 접시 안 개체 (57) — 새싹1·죽순1·나무1은 78·86으로 이어진다
  {id:'sprout', fall:true, art:{bowl:'n211_3263',day:'n211_4131',week:'n242_4317'}, rect:{bowl:[104,493,95,95],day:[118,474,95,95],week:[162,475.2,49,49]}},
  {id:'shoot',  fall:true, art:{bowl:'n211_3268',day:'n220_6212',week:'n242_4300'}, rect:{bowl:[27.7,396.2,140,141],day:[119.7,392.7,101,101],week:[167,448,46,45]}},
  {id:'f37',    fall:true, art:{bowl:'n211_3276'}, rect:{bowl:[190,464,78,78]}},
  {id:'mb1',    fall:true, art:{bowl:'n211_3284'}, rect:{bowl:[215.9,501.9,104,104]}},
  {id:'tree',   fall:true, art:{bowl:'n211_3289',day:'n211_4127',week:'n242_4291'}, rect:{bowl:[201.9,356.9,118,118],day:[230,373.2,63,175],week:[215,429.4,29,81]}},
  {id:'mb2',    fall:true, art:{bowl:'n211_3294'}, rect:{bowl:[114.2,367.7,118,133]}},
  {id:'f40',    fall:true, art:{bowl:'n211_3299'}, rect:{bowl:[246.5,405.5,120,120]}},
];
const ORDER=['bowl','day','week','month','year'];
const DUR={day:'.6s cubic-bezier(0,0,.58,1)',week:'.5s cubic-bezier(0,0,.58,1)',month:'.5s cubic-bezier(0,0,.58,1)',year:'.5s cubic-bezier(0,0,.58,1)'};   // Figma: ease-out 0.6 / 0.5

// 개체 만들기: 상자(.sc)가 위치·크기를 갖고, 안에 상태별 그림을 겹쳐 두어 바뀔 때 디졸브
const els={};
for(const it of ITEMS){
  const box=document.createElement('div');box.className='sc';box.dataset.id=it.id;
  const fall=document.createElement('div');fall.className='sc-fall';box.appendChild(fall);
  for(const st of Object.keys(it.art)){
    const img=document.createElement('img');img.src=ART+it.art[st]+'.svg';img.alt='';img.draggable=false;img.dataset.st=st;fall.appendChild(img);
  }
  // 접시는 개체들보다 위(유리 너머로 흐리게 보이도록)
  scene.insertBefore(box,scene.querySelector('.sc-bowl'));
  els[it.id]={box,fall,it};
}

function rectFor(it,state){
  if(it.rect[state])return it.rect[state];
  // 이 상태에 없는 개체는 가장 가까운 상태의 자리에서 사라진다(디졸브)
  const i=ORDER.indexOf(state);
  for(let d=1;d<ORDER.length;d++){for(const j of [i-d,i+d]){const s=ORDER[j];if(s&&it.rect[s])return it.rect[s]}}
}
function apply(state){
  root.dataset.state=state;
  for(const {box,fall,it} of Object.values(els)){
    const [x,y,w,h]=rectFor(it,state);
    box.style.setProperty('--X',x);box.style.setProperty('--Y',y);box.style.setProperty('--W',w);box.style.setProperty('--H',h);
    box.style.opacity=it.rect[state]?1:0;
    // 그림: 이 상태의 그림, 없으면 가장 가까운 상태의 그림을 그대로 두고 상자만 사라지게
    const show=it.art[state]?state:ORDER.slice().sort((a,b)=>Math.abs(ORDER.indexOf(a)-ORDER.indexOf(state))-Math.abs(ORDER.indexOf(b)-ORDER.indexOf(state))).find(s=>it.art[s]);
    for(const img of fall.children)img.style.opacity=img.dataset.st===show?1:0;
  }
}
function go(state){
  if(root.dataset.state===state)return;
  // 주→일은 일→주를 거꾸로 (같은 ease-out 0.5초)
  const from=root.dataset.state;
  root.style.setProperty('--rt',from==='week'&&state==='day'?DUR.week:state==='bowl'?DUR.day:(DUR[state]||'.5s ease-out'));
  apply(state);setDates();
}

// 날짜: 고른 날(cur) 기준 — 일 = 그날, 주 = 그날이 있는 일~토, 월 = 그 달, 년 = 그 해. 화살표로 한 칸씩 이동
// 지금 만들어 둔 화면(오늘·이번 주·이번 달)은 예시 데이터. 그 밖의 기간과 '년'은 "기록이 없어요"
let cur=new Date();
function fmt(d,withYear){return (withYear?d.getFullYear()+'년 ':'')+(d.getMonth()+1)+'월 '+d.getDate()+'일'}
function weekStart(d){const s=new Date(d.getFullYear(),d.getMonth(),d.getDate());s.setDate(s.getDate()-s.getDay());return s}
function setDates(){
  const s=weekStart(cur),e=new Date(s);e.setDate(s.getDate()+6);
  document.querySelector('#recDay').textContent=fmt(cur,true);
  document.querySelector('#recMonth').textContent=cur.getFullYear()+'년 '+(cur.getMonth()+1)+'월';
  document.querySelector('#recWeek').textContent=fmt(s,true)+' - '+(e.getFullYear()!==s.getFullYear()?fmt(e,true):fmt(e,false));
  document.querySelector('#recYear').textContent=cur.getFullYear()+'년';
  // 예시 데이터가 있는 기간인가
  const now=new Date(),st=root.dataset.state;
  const same=st==='day'?cur.toDateString()===now.toDateString()
    :st==='week'?weekStart(cur).getTime()===weekStart(now).getTime()
    :st==='month'?cur.getFullYear()===now.getFullYear()&&cur.getMonth()===now.getMonth()
    :st==='year'?false:true;
  root.toggleAttribute('data-empty',!same);
}
function shift(dir){
  const st=root.dataset.state;if(st==='bowl')return;
  cur=new Date(cur);
  if(st==='day')cur.setDate(cur.getDate()+dir);
  else if(st==='week')cur.setDate(cur.getDate()+7*dir);
  else if(st==='month')cur.setMonth(cur.getMonth()+dir,1);
  else cur.setFullYear(cur.getFullYear()+dir);
  root.style.setProperty('--rt','.25s ease');setDates();
}
document.querySelectorAll('.rec-caret').forEach((c,i)=>c.addEventListener('click',()=>shift(i?1:-1)));

// 접시가 화면 위 바깥에서 떨어져 담긴다 (살짝 튕기며 안착, 차례대로)
function drop(){
  const vh=innerHeight;let i=0;
  for(const {fall,it,box} of Object.values(els)){
    if(!it.fall)continue;
    const top=box.getBoundingClientRect().top,dist=top+box.offsetHeight+40+Math.random()*120;
    fall.getAnimations().forEach(a=>a.cancel());
    fall.animate([
      {transform:`translateY(${-dist}px) rotate(${(Math.random()-.5)*40}deg)`,offset:0,easing:'cubic-bezier(.45,0,.9,.6)'},
      {transform:'translateY(0) rotate(0deg)',offset:.72,easing:'cubic-bezier(.2,.6,.4,1)'},
      {transform:`translateY(${-Math.min(18,vh*.02)}px)`,offset:.86,easing:'cubic-bezier(.6,0,.8,.4)'},
      {transform:'translateY(0)',offset:1}
    ],{duration:1100,delay:350+i*130,fill:'backwards'});
    i++;
  }
}

// 접시(57) ↔ 대나무 밭(78·86·87) 왕복 스와이프
//   접시에서 왼쪽으로(또는 아래·위로) 밀면 → 밭(일), 밭에서 오른쪽으로 밀면 → 접시
//   돌아갈 때도 새싹·죽순·나무1이 밭에서 접시 자리로 이어서 움직인다 (ease-out 0.6초)
let start=null;
root.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;start={x:e.clientX,y:e.clientY}});
// 끌 때 브라우저가 글자·그림을 선택하지 않도록
root.addEventListener('selectstart',e=>e.preventDefault());root.addEventListener('dragstart',e=>e.preventDefault());
root.addEventListener('pointermove',e=>{
  if(!start)return;
  const dx=e.clientX-start.x,dy=e.clientY-start.y;
  if(Math.hypot(dx,dy)<30)return;
  const st=root.dataset.state;
  if(st==='bowl'&&!(dx>0&&Math.abs(dx)>Math.abs(dy)))go('day');             // 오른쪽만 빼고 어느 방향이든 → 밭
  else if(st!=='bowl'&&dx>0&&Math.abs(dx)>Math.abs(dy)*1.2)go('bowl');        // 밭에서 오른쪽으로 → 접시
  start=null;
});
addEventListener('pointerup',()=>{start=null});
// 탭: 일 ↔ 주는 개체가 이어서 움직이고(Smart animate), 월·년으로/에서는 디졸브
for(const tab of document.querySelectorAll('.rec-tab'))tab.addEventListener('click',()=>{if(root.dataset.state!=='bowl')go(tab.dataset.tab)});

globalThis.RecordScene={
  enter(){
    cur=new Date();
    try{const n=localStorage.getItem('manpa-nickname');if(n)document.querySelector('.rec-nick').textContent=n}catch{}
    root.style.setProperty('--rt','0s');apply('bowl');setDates();
    requestAnimationFrame(()=>{root.style.removeProperty('--rt');drop()});
  },
  leave(){},
  go
};
})();
