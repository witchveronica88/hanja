/* 2027 계획 · 한자 · 퀴즈 사이트 일곱(역사 · 클래식 · 와인 · 아트 · 경제노트 · 차 노트 · 티룸)이 함께 부르는 파일. 연결한 기기에서만 움직인다(plan2027sync에 열쇠가 있을 때).
   1) 역사 · 클래식에서 오늘의 퀴즈를 다 푼 날을 저장소(worker.js)에 보낸다: x|기기|hi(역사) · x|기기|c(클래식) = [날, …]. 2027 계획이 읽는다
   2) 한자 기록(hanja500v2)을 모든 기기에서 같게 한다. 한자 화면과 2027 계획에서만 한다
   3) 퀴즈 기록을 모든 기기에서 같게 한다. 퀴즈 사이트에서만 한다. 아트의 찜한 그림과 전시 기록도 함께 맞춘다 */
(()=>{
  const API='https://plan2027.witchveronica88.workers.dev/',SENT='plan2027sent';
  const get=k=>{let o=null;try{o=JSON.parse(localStorage.getItem(k)||'null')}catch(e){}return o&&typeof o==='object'&&!Array.isArray(o)?o:{}};
  const put=(k,v)=>{try{localStorage.setItem(k,typeof v==='string'?v:JSON.stringify(v))}catch(e){}};
  const post=(o,bye)=>{const body=JSON.stringify(o),ab=new AbortController(),t=setTimeout(()=>ab.abort(),15000);return fetch(API,{method:'POST',body,signal:ab.signal,keepalive:!!bye&&body.length<60000}).finally(()=>clearTimeout(t))};

  /* 1) 오늘의 퀴즈. 지난번에 보낸 것과 같으면 보내지 않는다 */
  const hash=s=>{let h=5381;for(let i=0;i<s.length;i++)h=(h*33^s.charCodeAt(i))>>>0;return s.length+'.'+h};
  // 문제를 모두 푼 날. 퀴즈 기록에서 더 푼 답(x)은 세지 않는다 (같은 셈이 index.html의 quizDays에도 있다)
  const quiz=k=>{const g=get(k),a=Object.keys(g).filter(d=>{const x=g[d],n=x&&Array.isArray(x.a)?x.a.filter(e=>e&&!e.x).length:0;return/^\d{4}-\d\d-\d\d$/.test(d)&&n&&n>=(+x.n||n)}).sort();return a.length?JSON.stringify(a):''};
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

  /* 3) 퀴즈 기록. 기기마다 푼 답을 모두 모은다. 답은 지우지 않으므로 어느 기기에서나 같은 기록이 된다
     사이트마다 저장소의 상자(box)가 따로 있고, 칸은 다섯이다
       a|날|문제 = 그날 그 문제의 답. 화면이 날짜별 기록에 적은 그대로에 n(오늘의 퀴즈 문제 수)을 더한다. x가 1이면 오늘의 퀴즈가 아니라 퀴즈 기록에서 더 푼 것이라 다시 나올 날을 셀 때만 쓴다
       b|문제 = 날짜별 기록에 없는 몫 {k, r}. 날짜별 기록이 생기기 전에 푼 것
       s|set = 오늘의 문제 {day, items}. 먼저 연 기기의 것을 모두 쓴다
       l|사진 = 찜한 그림(아트). 담은 때, 뺐으면 뺀 때에 빼기 부호를 붙인 것. 같은 그림은 나중에 누른 쪽이 남는다
       r|기록 = 통째로 맞추는 기록(아트의 전시 기록) {id, at: 저장한 때, …}, 지웠으면 {id, at: 지운 때, x: 1}. 같은 기록은 나중에 저장한 쪽이 남는다
                저장소의 한 칸은 3000자까지라 긴 기록은 나눈다: r|기록 = {id, at, n: 조각 수}, r|기록|0 · r|기록|1 … = 저장한 때:조각
     문제별 기록(다시 나올 날 · 틀린 횟수)은 답을 날짜 차례로 다시 세어 만든다. 오늘의 문제는 푼 것을 앞에, 남은 것을 뒤에 놓는다
     사이트는 window.P27quiz를 알려 준다
       box: 상자 이름(역사 hi · 클래식 c · 와인 w · 아트 a · 경제노트 v · 차 노트 t · 티룸 tearoom), today(): 오늘, has(문제): 화면에 있는 문제인지
       keys: 저장 이름 [문제별, 오늘, 날짜별, 순서 문제]. 모양이 다른 사이트(와인)는 load() · save(기록)도 준다. save는 바뀐 것이 있으면 true
       gaps: 단계마다 다시 나올 때까지의 날 수, first: 처음 보고 맞히면 가는 단계. 없으면 GAP과 1단계(기기에 남은 옛 화면)
       likes: 찜한 그림의 저장 이름(아트만). 모양은 {사진: 담은 때, 뺐으면 빼기 부호를 붙인 뺀 때}
       notes: 통째로 맞추는 기록(아트만). get()은 이 기기의 기록 {id: {id, at, …}}, put({id: 기록})은 다른 기기에서 온 더 새것을 적고 바뀐 것이 있으면 true
       busy(): 풀이를 보는 중처럼 지금 바꾸면 안 될 때 true, again(): 바뀐 기록을 읽어 다시 그린다, quiet: 연결 단추를 보이지 않는다(여럿이 보는 사이트)
     사이트는 기록을 적을 때와 창을 닫을 때 P27look()을 부르고, 기록 창 제목 줄에 P27cloud()를 넣는다 */
  const GAP=[1,3,7,21,60],HOME='https://witchveronica88.github.io/hanja/2027/',isDay=d=>/^\d{4}-\d\d-\d\d$/.test(d);
  const parse=s=>{try{return JSON.parse(s)}catch(e){return null}},plus=(d,n)=>new Date(Date.parse(d)+n*864e5).toISOString().slice(0,10);
  const same=(a,b)=>{const f=o=>JSON.stringify(o,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort((x,y)=>x[0]<y[0]?-1:1)):v);return f(a)===f(b)};
  // 문제 이름을 칸 이름에 쓸 짧은 글로
  const short=s=>{let a=0xdeadbeef,b=0x41c6ce57;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677)}
    a=Math.imul(a^a>>>16,2246822507)^Math.imul(b^b>>>13,3266489909);b=Math.imul(b^b>>>16,2246822507)^Math.imul(a^a>>>13,3266489909);return(4294967296*(2097151&b)+(a>>>0)).toString(36)};
  // 문제 하나를 가리키는 말. 순서 문제(t가 o)는 세 사건 글, 나머지는 번호. 경제노트의 오늘 문제는 [번호, 복습] 꼴
  const isOrd=x=>!Array.isArray(x)&&x.t==='o',events=x=>(x.s||x.e).map(y=>Array.isArray(y)?y.join('|'):y);
  const name=x=>Array.isArray(x)?String(x[0]):isOrd(x)?events(x).sort().join('\n'):String(x.id);
  const good=e=>!!e&&typeof e==='object'&&(e.t==='o'?Array.isArray(e.e)&&e.e.length===3&&e.e.every(Array.isArray):e.id!==undefined);
  let Z=null,M=null,qrev=0,pend={},sent={},qkey='',qbad=false,qnet=true,qon=false,qmore=false,inside=false,t0=0,t1=0; // M: 저장소의 칸, pend: 보낼 칸, sent: 보낸 칸

  // 통째로 맞추는 기록 하나 → 칸들, 칸들 → 기록(조각이 다 모이지 않았으면 null)
  const cut=o=>{const k='r|'+(/^[\w-]{1,16}$/.test(o.id)?o.id:short(o.id)),s=JSON.stringify(o);if(s.length<2900)return[[k,s]];
    const a=s.match(/[^]{1,1400}/gu);return[[k,JSON.stringify({id:o.id,at:o.at,n:a.length})],...a.map((x,i)=>[k+'|'+i,o.at.toString(36)+':'+x])]};
  const glue=k=>{const o=parse(M[k]);if(!o||!o.id||!(o.at>0))return null;let s='';for(let i=0;i<(o.n||0);i++){const x=M[k+'|'+i]||'',j=x.indexOf(':');if(x.slice(0,j)!==o.at.toString(36))return null;s+=x.slice(j+1)}return o.n?parse(s):o};

  function merge(L){ // 이 기기의 기록 L과 저장소의 칸 M을 합친다
    const up={},mine={},days={},log={},rec={},ord={},base={},told={},now=Z.today(),gap=Z.gaps||GAP,bare=v=>{const{i,n,...o}=parse(v)||{};return JSON.stringify(o)};
    const list=d=>arr(L.log[d]&&L.log[d].a).filter(good),key=e=>isOrd(e)?'o'+events(e).join('\n'):'c'+e.id;
    // 답: 같은 날 같은 문제의 답이 다르면 큰 글이 남는다(저장소와 같은 규칙)
    for(const d in L.log)if(isDay(d)){const a=list(d);for(const e of a){mine[`a|${d}|${short(name(e))}`]=JSON.stringify({...e,n:+L.log[d].n||a.length});(told[key(e)]=told[key(e)]||[]).push(e)}}
    for(const k of new Set([...Object.keys(mine),...Object.keys(M)])){if(k[0]!=='a')continue;let v=M[k];const w=mine[k];
      if(w&&(v===undefined||w>v&&bare(w)!==bare(v))){const old=sent[k]===w;if(!old)up[k]=w;if(!old||v===undefined)v=w}
      const e=parse(v),d=k.split('|')[1];if(good(e)&&isDay(d))(days[d]=days[d]||[]).push([e,k])}
    for(const d of Object.keys(days).sort()){const a=days[d].sort(([x,p],[y,q])=>(x.i||0)-(y.i||0)||(p<q?-1:1)).map(x=>x[0]);
      log[d]={n:Math.max(a.filter(e=>!e.x).length,...a.map(e=>+e.n||0)),a:a.map(({n,...e},i)=>({...e,i}))}}
    // 날짜별 기록에 없는 몫: 많이 푼 쪽
    for(const k in M)if(k[0]==='b'){const o=parse(M[k]);if(o&&o.k&&o.r)base[o.k]=o.r}
    for(const[p,all]of[['c',L.rec],['o',L.ord]])for(const k in all){const r=all[k],a=told[p+k]||[];if(!r||typeof r!=='object')continue;
      const n=(+r.n||1)-a.length;if(n<1||base[p+k]&&base[p+k].n>=n)continue;
      const w=r.w===undefined?(r.n>r.b&&r.b<4?1:0):+r.w||0,bad=a.filter(e=>!e.ok).length,x={...r,n,w:Math.max(0,w-bad)};
      if(p==='c')x.b=bad?0:Math.max(0,(+r.b||0)-a.length);
      const c='b|'+short(p+k),v=JSON.stringify({k:p+k,r:x});if(sent[c]!==v)up[c]=v;base[p+k]=x}
    // 문제별 기록
    for(const k in base)(k[0]==='o'?ord:rec)[k.slice(1)]={...base[k]};
    for(const d in log)for(const e of log[d].a){const g=e.ok?1:0;let r;
      if(isOrd(e)){const k=events(e).join('\n');r=ord[k]=ord[k]||{e:e.e,n:0,w:0};r.ok=g;if(g)delete r.d;else r.d=plus(d,1)}
      else{r=rec[e.id]=rec[e.id]||{b:0,n:0,w:0};r.b=g?Math.min(r.n?r.b+1:Z.first||1,gap.length-1):0;r.d=plus(d,gap[r.b])}
      r.n++;if(!g)r.w++}
    // 오늘의 문제
    let day=L.day;const st=parse(M['s|set']),own=L.day&&L.day.day===now?arr(L.day.items):[],their=st&&st.day===now?arr(st.items):[],set=their.length?their:own;
    if(!their.length&&own.length&&!(st&&st.day>now)){const v=JSON.stringify({day:now,items:own});if(sent['s|set']!==v)up['s|set']=v}
    if(set.length){const by=new Map(set.map(x=>[name(x),x])),all=log[now]?log[now].a:[];for(const e of all)if(by.has(name(e)))delete e.x; // 다른 기기의 오늘의 문제를 여기서 더 풀었던 것이면 오늘의 문제로 센다
      const a=all.filter(e=>!e.x),done=new Set(a.map(name));
      const item=e=>by.get(name(e))||(Array.isArray(set[0])?[e.id,0]:isOrd(e)?{t:'o',s:events(e),r:0}:{...(e.t&&{t:e.t}),id:e.id,r:0}),got=a.filter(e=>Z.has(item(e)));
      const items=got.map(item).concat(set.filter(x=>!done.has(name(x))&&Z.has(x)).slice(0,Math.max(0,set.length-a.length)));
      if(items.length)day={...(own.length&&L.day),day:now,i:got.length,right:got.filter(e=>e.ok).length,items}}
    // 찜한 그림: 그림마다 나중에 누른 쪽. 이미 보낸 뒤에는 저장소에 있는 것을 따른다(기기마다 시계가 달라도 끝에는 모두 같아진다)
    const like={...L.like},when=v=>Math.abs(+v)||0;
    if(Z.likes){for(const k in M)if(k[0]==='l'&&when(M[k])){const n=k.slice(2);if(when(M[k])>=when(like[n])||sent[k]===String(like[n]))like[n]=+M[k]}
      for(const n in like){const c='l|'+n,v=String(like[n]);if(when(v)&&M[c]!==v&&sent[c]!==v)up[c]=v}}
    // 통째로 맞추는 기록: 기록마다 나중에 저장한 쪽, 이미 보낸 뒤에는 저장소에 있는 것. note는 다른 기기에서 온 새것
    const note={},far={},at=o=>o?o.at:0,twin=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
    if(Z.notes){for(const k in M)if(/^r\|[^|]+$/.test(k)){const o=glue(k);if(o)far[o.id]=o}
      for(const id in far){const d=at(far[id])-at(L.note[id]);if(d>0||!d&&!twin(far[id],L.note[id]))note[id]=far[id]} // 때가 같은데 내용이 다르면 저장소에 있는 것
      for(const id in L.note)if(at(L.note[id])>at(far[id])){const c=cut(L.note[id]).filter(([k,v])=>sent[k]!==v);for(const[k,v]of c)up[k]=v;if(!c.length&&far[id])note[id]=far[id]}}
    return{rec,ord,log,day,like,note,up}}

  const PART=['rec','day','log','ord'];
  function load(){const L=Z.load?Z.load():{};if(!Z.load)PART.forEach((p,i)=>{L[p]=Z.keys[i]?get(Z.keys[i]):{}});if(Z.likes)L.like=get(Z.likes);if(Z.notes)L.note=Z.notes.get();return L}
  function save(L,N){let ch=false;if(Z.likes&&!same(L.like,N.like)){put(Z.likes,N.like);ch=true}if(size(N.note)&&Z.notes.put(N.note))ch=true;if(Z.save)return Z.save(N)||ch;PART.forEach((p,i)=>{if(Z.keys[i]&&!same(L[p],N[p])){put(Z.keys[i],N[p]);ch=true}});return ch}
  function apply(){if(!Z||!M||inside)return;const L=load(),N=merge(L);pend=N.up;if(Z.busy())return;inside=true;try{if(save(L,N))Z.again()}finally{inside=false}}

  const row=([k,v])=>[k,v,k[0]==='a'?1:k[0]==='b'?parse(v).r.n:k[0]==='l'?Math.abs(v):k[0]==='r'?v[0]==='{'?parse(v).at:parseInt(v,36):Math.round(Date.parse(parse(v).day)/864e5)]; // 바꾼 때 자리에 넣는 수: 답은 늘 같고, 나머지는 클수록 새것
  const some=a=>{let n=0;return a.filter(x=>(n+=JSON.stringify(x).length+20)<4e5)}; // 한 번에 보낼 만큼(저장소는 한 번에 60만 자까지 받는다). 남은 것은 이어서 보낸다
  const soon=ms=>{clearTimeout(t1);t1=setTimeout(()=>sync(),ms)},myKey=()=>{const s=get('plan2027sync');return s.bad?'':s.key||''};
  async function sync(all){ // all: 저장소의 칸을 모두 다시 받는다(화면을 열 때)
    if(!Z)return;clearTimeout(t1);const key=myKey();if(key!==qkey){qkey=key;M=null;pend={};sent={};qbad=false}
    if(!key||qbad&&!all){paint();return}if(qon){qmore=true;return}
    qon=true;qmore=false;apply();const full=all||!M,set=some(Object.entries(pend));let ok=false;
    try{const r=await post({key,box:Z.box,since:full?0:qrev,set:set.map(row)});
      if(r.status===401){ok=true;qbad=true}
      else{const a=await r.json();if(!r.ok)throw 0;ok=true;
        if(qkey===key){qbad=false;if(full)M={};for(const x of a.rows)M[x[0]]=x[1];for(const[k,v]of set)sent[k]=v;qrev=a.now}}
    }catch(e){}
    qon=false;qnet=ok;apply();paint();if(ok&&!qbad&&(qmore||size(pend)))soon(50)}
  // 화면을 떠날 때. 아직 저장소를 못 받았으면 오늘 답만 보낸다
  function go(){if(!Z||!qkey||qbad)return;const m=M;if(!m)M={};const up=Object.entries(merge(load()).up).filter(([k])=>m||k.startsWith('a|'+Z.today()));M=m;
    if(up.length)post({key:qkey,box:Z.box,set:up.map(row)},1).catch(()=>{})}
  function start(){Z=window.P27quiz;const s=document.createElement('style');
    s.textContent='.p27c{position:relative;display:inline-flex;align-items:center;justify-content:center;flex:none;min-width:24px;height:36px;color:inherit;font-weight:700;text-decoration:none;white-space:nowrap}.p27c svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}a.p27c{padding:0 12px;border:1px solid;border-radius:18px}a.p27c::after{content:"";position:absolute;inset:-5px 0}';
    document.head.appendChild(s);sync(1)}
  // 기록 창 제목 줄의 구름(한자 사이트와 같은 그림). 연결하지 않은 기기에서는 연결 단추
  function mark(){const n=size(pend),off=!myKey()||qbad,tx=off?'연결':qnet?'모두 저장됨':n?`저장 대기 ${n}개`:'연결 끊김';
    if(off)return Z&&Z.quiet?'':`<a class="p27c" data-s="${tx}" href="${HOME}#link${HOME.startsWith(location.origin)?'':'='+(Z?Z.box:'')}">${tx}</a>`;
    return`<span class="p27c" data-s="${tx}" role="img" aria-label="${tx}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.6 18.5h9a4.3 4.3 0 0 0 .6-8.56A5.6 5.6 0 0 0 6.5 9.9a4.35 4.35 0 0 0 1.1 8.6Z${qnet?'m2.1-4.7 1.7 1.7 3.2-3.4':'m4.4-1.9v-4.6m-2 2 2-2 2 2'}"/></svg></span>`}
  function paint(){for(const e of document.querySelectorAll('.p27c')){const h=mark();if(!h.includes(`data-s="${e.dataset.s}"`))e.outerHTML=h||'<span class="p27c" data-s=""></span>'}}
  function quizLook(){if(!Z){if(window.P27quiz)start();return}if(inside)return;clearTimeout(t0);t0=setTimeout(()=>{apply();if(size(pend))soon(1200)},0)}

  window.P27cloud=mark;
  window.P27send=()=>{send();if(!on&&!(read()||{rev:1}).rev)talk()}; // 2027 계획을 막 연결했을 때
  window.P27look=()=>{quizLook();const c=two&&read();if(!c||c.bad)return;const back=look(c);put(HS,c);if(back)tell();if(size(c.q)){say();later(1500)}}; // 한자 화면과 퀴즈 사이트가 저장할 때마다
  window.P27state=()=>{const c=read();return!c||c.bad?{m:'off',n:0}:{m:net?'ok':'wait',n:size(c.q)}};
  const both=()=>{talk();sync()},off=()=>{leave();go()};
  const wake=()=>{if(Z&&qkey&&!qbad&&!Z.busy())Z.again();both()}; // 숨어 있던 동안 다른 탭에서 바뀐 것을 놓쳤을 수 있어 기록부터 새로 읽는다
  document.addEventListener('visibilitychange',()=>see()?wake():off());
  addEventListener('pagehide',off);
  addEventListener('pageshow',e=>{if(e.persisted)wake()});
  addEventListener('online',both);
  addEventListener('storage',e=>{if(!Z)return;if(!e.key||e.key==='plan2027sync'){if(myKey()!==qkey)sync(1)}else if(qkey&&Z.keys.includes(e.key)){if(!Z.busy())Z.again();quizLook()}}); // 같은 기기의 다른 탭에서 바뀐 때
  setInterval(()=>{if(see()){send();both()}},60000);
  send();talk(1);if(window.P27quiz)start();
})();
