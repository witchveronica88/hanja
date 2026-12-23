/* 한자 · 역사 · 클래식에서 공부한 기록을 2027 계획의 저장소(worker.js)에 보낸다. 네 화면(2027 계획 · 한자 · 역사 · 클래식)이 이 파일을 함께 부른다.
   2027 계획에 연결한 기기에서만 움직이고(plan2027sync에 열쇠가 있을 때), 지난번에 보낸 것과 같으면 보내지 않는다.
   보내는 것: x|기기|h = {L:{글자: 배운 날}, act:[공부한 날]}, x|기기|hi · x|기기|c = [오늘의 퀴즈를 다 푼 날] */
(()=>{
  const API='https://plan2027.witchveronica88.workers.dev/',SENT='plan2027sent';
  const get=k=>{let o=null;try{o=JSON.parse(localStorage.getItem(k)||'null')}catch(e){}return o&&typeof o==='object'&&!Array.isArray(o)?o:{}};
  const hash=s=>{let h=5381;for(let i=0;i<s.length;i++)h=(h*33^s.charCodeAt(i))>>>0;return s.length+'.'+h};
  const list=a=>a.length?JSON.stringify(a):'';
  // 문제를 모두 푼 날 (같은 셈이 index.html의 quizDays에도 있다)
  const quiz=k=>{const g=get(k);return list(Object.keys(g).filter(d=>{const x=g[d],n=x&&Array.isArray(x.a)?x.a.filter(Boolean).length:0;return/^\d{4}-\d\d-\d\d$/.test(d)&&n&&n>=(+x.n||n)}).sort())};
  function hanja(){const o=get('hanja500v2'),L={},act=(Array.isArray(o.act)?o.act:[]).filter(n=>n>0);
    for(const c in o.L)L[c]=+(o.L[c]&&o.L[c][2])||0;return Object.keys(L).length||act.length?JSON.stringify({L,act}):''}
  let busy=false;
  async function send(){
    const s=get('plan2027sync');if(!s.key||s.bad||!s.dev||busy)return;
    const now={h:hanja(),hi:quiz('history-quiz-log-v1'),c:quiz('classic-quiz-log-v1')},was=get(SENT);
    const ks=Object.keys(now).filter(n=>(now[n]||was[n])&&was[n]!==hash(now[n]));if(!ks.length)return;
    busy=true;
    try{const t=Math.round(Date.now()+(+s.skew||0)),r=await fetch(API,{method:'POST',keepalive:true,body:JSON.stringify({key:s.key,set:ks.map(n=>[`x|${s.dev}|${n}`,now[n],t])})});
      if(r.ok){const w=get(SENT);for(const n of ks)w[n]=hash(now[n]);localStorage.setItem(SENT,JSON.stringify(w))}}catch(e){}
    busy=false}
  window.P27send=send;
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')send()});
  addEventListener('pagehide',send);
  setInterval(()=>{if(document.visibilityState==='visible')send()},60000);
  send();
})();
