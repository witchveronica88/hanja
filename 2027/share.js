/* 2027 계획 · 한자 · 역사 · 클래식 네 화면이 함께 부르는 파일. 2027 계획에 연결한 기기에서만 움직인다(plan2027sync에 열쇠가 있을 때).
   1) 오늘의 퀴즈를 다 푼 날을 저장소(worker.js)에 보낸다: x|기기|hi(역사) · x|기기|c(클래식) = [날, …]
   2) 한자 기록(hanja500v2)을 모든 기기에서 같게 한다. 한자 화면과 2027 계획에서만 한다 */
(()=>{
  const API='https://plan2027.witchveronica88.workers.dev/',SENT='plan2027sent';
  const get=k=>{let o=null;try{o=JSON.parse(localStorage.getItem(k)||'null')}catch(e){}return o&&typeof o==='object'&&!Array.isArray(o)?o:{}};
  const put=(k,v)=>{try{localStorage.setItem(k,typeof v==='string'?v:JSON.stringify(v))}catch(e){}};
  const post=(o,bye)=>{const body=JSON.stringify(o),ab=new AbortController(),t=setTimeout(()=>ab.abort(),15000);return fetch(API,{method:'POST',body,signal:ab.signal,keepalive:!!bye&&body.length<60000}).finally(()=>clearTimeout(t))};

  /* 1) 오늘의 퀴즈. 지난번에 보낸 것과 같으면 보내지 않는다 */
  const hash=s=>{let h=5381;for(let i=0;i<s.length;i++)h=(h*33^s.charCodeAt(i))>>>0;return s.length+'.'+h};
  // 문제를 모두 푼 날 (같은 셈이 index.html의 quizDays에도 있다)
  const quiz=k=>{const g=get(k),a=Object.keys(g).filter(d=>{const x=g[d],n=x&&Array.isArray(x.a)?x.a.filter(Boolean).length:0;return/^\d{4}-\d\d-\d\d$/.test(d)&&n&&n>=(+x.n||n)}).sort();return a.length?JSON.stringify(a):''};
  let busy=false;
  async function send(){
    const s=get('plan2027sync');if(!s.key||s.bad||!s.dev||busy)return;
    const now={hi:quiz('history-quiz-log-v1'),c:quiz('classic-quiz-log-v1')},was=get(SENT);
    const ks=Object.keys(now).filter(n=>(now[n]||was[n])&&was[n]!==hash(now[n]));if(!ks.length)return;
    busy=true;
    try{const t=Math.round(Date.now()+(+s.skew||0)),r=await post({key:s.key,set:ks.map(n=>[`x|${s.dev}|${n}`,now[n],t])},1);
      if(r.ok){const w=get(SENT);for(const n of ks)w[n]=hash(now[n]);put(SENT,w)}}catch(e){}
    busy=false}

  /* 2) 한자 기록. 칸으로 나누어 바뀐 칸만 주고받고, 같은 칸은 나중에 바꾼 것이 남는다. 인터넷이 없으면 모아 두었다가 보낸다
     칸: hl|글자 = 단계.복습한 날.배운 날 · hw|글자 = 틀린 글자 · ha|날 = 공부한 날 · hm|본 때 = 모의고사 날.맞은 수.문항 · hs|n · hs|goal = 하루 글자 수 · 학습 범위(처음 값이면 칸이 없다)
         글자는 유니코드 16진수로 적는다. 마지막으로 고른 연습 범위나 자료 탭(cur · ps · ref · exs)은 기기마다 둔다
     처음 맞출 때는 합친다: 배운 글자는 나중에 복습한 쪽과 먼저 배운 날, 공부한 날과 모의고사는 모두, 틀린 글자와 설정은 저장소에 있으면 저장소 쪽
     배운 글자 · 공부한 날 · 모의고사는 저절로 지워지지 않는다. 한자 화면의 '기록 바꾸기'(rs가 바뀐다)로만 지운다. 옛 화면이 예전 기록으로 덮어써도 되살린다
     hanja500sync — key: 맞춘 열쇠, rev: 마지막으로 받은 때, seen: 지난번에 본 칸, q: 아직 못 보낸 칸 {칸: 바꾼 때}, rs, skew: 시계 차이, at: 마지막으로 맞춘 때, bad: 열쇠가 안 맞음 */
  const HJ='hanja500v2',HS='hanja500sync',DEF={n:10,goal:6},two=location.pathname.startsWith('/hanja/2027/')||!!window.P27hanja;
  const int=x=>Math.max(0,Math.round(+x)||0),arr=a=>Array.isArray(a)?a.filter(Boolean):[],hx=c=>String(c).codePointAt(0).toString(16),size=o=>Object.keys(o).length;
  function flat(o){const m={},same={};
    for(const c in o.L||{})if(Array.isArray(o.L[c]))m['hl|'+hx(c)]=[0,1,2].map(i=>int(o.L[c][i])).join('.');
    for(const c of arr(o.wrong))m['hw|'+hx(c)]='1';
    for(const d of arr(o.act))m['ha|'+int(d)]='1';
    for(const x of arr(o.mk)){const v=[x.d,x.s,x.n].map(int).join('.');m['hm|'+(x.t?int(x.t).toString(36):v.replace(/\./g,'-')+'-'+(same[v]=(same[v]||0)+1))]=v}
    for(const k in DEF)if(o[k]&&o[k]!==DEF[k])m['hs|'+k]=String(o[k]);
    return m}
  function whole(m,o){const L={},wrong=[],act=[],mk=[],s={...DEF};
    for(const k in m){const[p,x]=k.split('|'),n=m[k].split('.').map(Number);
      if(p==='hl')L[String.fromCodePoint(parseInt(x,16))]=n;else if(p==='hw')wrong.push(String.fromCodePoint(parseInt(x,16)));
      else if(p==='ha')act.push(+x);else if(p==='hs')s[x]=n[0];else mk.push({d:n[0],s:n[1],n:n[2],...(x.includes('-')?{}:{t:parseInt(x,36)})})}
    act.sort((a,b)=>a-b);mk.sort((a,b)=>a.d-b.d||(a.t||0)-(b.t||0));
    return JSON.stringify({...o,...s,L,wrong,act,mk})}
  const cell=(k,v)=>/^h([lw]\|[0-9a-f]{4,5}|a\|\d+|m\|[\w-]+|s\|(n|goal))$/.test(k)&&(!v||(/^h[lm]/.test(k)?/^\d+\.\d+\.\d+$/:/^\d+$/).test(v));
  const best=(a,b)=>{if(!b)return a;const x=a.split('.').map(Number),y=b.split('.').map(Number),z=(x[1]-y[1]||x[0]-y[0])>=0?x:y;return[z[0],z[1],Math.min(x[2]||y[2],y[2]||x[2])].join('.')};
  const write=(m,o)=>{const s=whole(m,o),a=localStorage.getItem(HJ);if(s===a||!a&&!size(m))return false;put(HJ,s);return true};
  // 지금 열쇠에 맞는 상태. 열쇠가 바뀌면 처음부터, 연결을 끊었으면 지운다
  function read(){const s=get('plan2027sync'),c=get(HS);
    if(!s.key||s.bad){if(c.key)try{localStorage.removeItem(HS)}catch(e){}return null}
    if(c.key===s.key&&c.seen&&c.q)return c;
    const o=get(HJ);return{key:s.key,rev:0,seen:flat(o),q:{},rs:o.rs||0,skew:0,at:0}}
  // 이 기기에서 바뀐 칸을 찾아 q에. 되살린 것이 있으면 true
  function look(c){const o=get(HJ),now=flat(o),t=Math.round(Date.now()+c.skew),swap=(o.rs||0)!==c.rs,day=v=>+v.split('.')[1];let back=false;
    for(const k in{...c.seen,...now}){const a=c.seen[k]||'',b=now[k]||'';if(a===b)continue;
      if(!swap&&a&&(b?k[1]==='l'&&day(b)<day(a):/^h[lam]/.test(k))){now[k]=a;back=true}else c.q[k]=t}
    c.seen=now;c.rs=o.rs||0;return back&&write(now,o)}
  let net=true,on=false,more=false,timer=0;
  const later=ms=>{clearTimeout(timer);timer=setTimeout(()=>talk(),ms)},see=()=>document.visibilityState==='visible';
  const say=()=>dispatchEvent(new Event('p27')),tell=()=>dispatchEvent(new StorageEvent('storage',{key:HJ})); // tell: 이 화면에게 기록이 바뀌었다고 알린다(다른 탭에서 바꿨을 때와 같은 알림)
  async function talk(all){ // all: 처음부터 모두 견준다(화면을 열 때)
    if(!two)return;clearTimeout(timer);let c=read();if(c&&all)c.bad=0;if(!c||c.bad){say();return}if(on){more=true;return}
    on=true;more=false;let ch=look(c),ok=false;put(HS,c);if(ch)tell();
    const key=c.key,first=!c.rev,since=all||first?0:c.rev,sent={...c.q};ch=false;
    try{
      const r=await post({key,since,set:Object.keys(sent).map(k=>[k,c.seen[k]||'',sent[k]])}),a=r.status===401?null:await r.json();if(a&&!r.ok)throw 0;
      c=read();if(!c||c.key!==key)throw 0;ok=true;ch=look(c);
      if(!a)c.bad=1;
      else{const m=c.seen,q=c.q,had={};for(const k in sent)if(q[k]===sent[k])delete q[k];
        for(const x of a.rows){if(!Array.isArray(x)||!cell(...x))continue;const[k,v]=x,b=m[k]||'';had[k]=1;
          if(first&&b&&k[1]==='l'){m[k]=best(b,v);if(m[k]!==v)q[k]=a.now}
          else if(first&&b&&!v&&/^h[am]/.test(k))q[k]=a.now;
          else if(k in q)continue;
          else if(v)m[k]=v;else delete m[k]}
        if(!since)for(const k in m)if(!had[k]&&!(k in q))q[k]=1; // 저장소에 없는 이 기기의 기록은 올린다
        c.rev=a.now;c.skew=a.now-Date.now();c.at=Date.now();if(write(m,get(HJ)))ch=true}
      put(HS,c)
    }catch(e){}
    on=false;net=ok;if(ch)tell();say();
    if(ok&&!c.bad&&(more||size(c.q)))later(50)}
  // 화면을 떠날 때는 답을 기다리지 않고 보내기만 한다. 다음에 열 때 한 번 더 보내 맞춘다
  function leave(){send();const c=two&&read();if(!c||c.bad||!c.rev)return;look(c);put(HS,c);if(size(c.q))post({key:c.key,set:Object.keys(c.q).map(k=>[k,c.seen[k]||'',c.q[k]])},1).catch(()=>{})}

  window.P27send=()=>{send();if(!on&&!(read()||{rev:1}).rev)talk()}; // 2027 계획을 막 연결했을 때
  window.P27look=()=>{const c=two&&read();if(!c||c.bad)return;const back=look(c);put(HS,c);if(back)tell();if(size(c.q)){say();later(1500)}}; // 한자 화면이 저장할 때마다
  window.P27state=()=>{const c=read();return!c||c.bad?{m:'off',n:0}:{m:net?'ok':'wait',n:size(c.q)}};
  document.addEventListener('visibilitychange',()=>see()?talk():leave());
  addEventListener('pagehide',leave);
  addEventListener('pageshow',e=>{if(e.persisted)talk()});
  addEventListener('online',()=>talk());
  setInterval(()=>{if(see()){send();talk()}},60000);
  send();talk(1);
})();
