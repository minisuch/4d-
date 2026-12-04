'use strict';
// 비율 단위 계산: Figma(폭 402, 상태바 아래 높이 830) 대비 지금 화면 크기.
//   --v 세로 1px, --h 가로 1px, --u 크기 1px(= 둘 중 작은 값)
(function(){
const app=document.querySelector('.app'),root=document.documentElement.style;
function update(){
  const w=app.clientWidth||innerWidth,h=app.clientHeight||innerHeight;
  const v=h/830,hz=w/402,u=Math.min(v,hz);
  root.setProperty('--v',v+'px');root.setProperty('--h',hz+'px');root.setProperty('--u',u+'px');
}
update();
addEventListener('resize',update);
addEventListener('orientationchange',()=>setTimeout(update,200));
})();
