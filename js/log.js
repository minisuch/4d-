'use strict';
// 활동 기록: 날짜별로 무엇을 했는지 이 기기에 저장한다 (기록 화면에서 사용)
//   voice = 대나무 숲에서 잎을 떨어뜨림, slice = 슬라이스에서 대나무를 벰, flute = 피리 호흡 한 사이클을 마침
(function(){
const KEY='manpa-log';
let data={};
try{data=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch{data={}}
let saveTimer=0;
function save(){clearTimeout(saveTimer);saveTimer=setTimeout(()=>{try{localStorage.setItem(KEY,JSON.stringify(data))}catch{}},500)}
const key=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
globalThis.ActivityLog={
  key,
  add(kind,n=1){const k=key(new Date());(data[k]??={})[kind]=(data[k][kind]||0)+n;save()},
  // from~to(포함) 사이의 합계
  sum(from,to){
    const out={voice:0,slice:0,flute:0},d=new Date(from.getFullYear(),from.getMonth(),from.getDate()),end=new Date(to.getFullYear(),to.getMonth(),to.getDate());
    for(;d<=end;d.setDate(d.getDate()+1)){const v=data[key(d)];if(v)for(const k in out)out[k]+=v[k]||0}
    return out;
  }
};
})();
