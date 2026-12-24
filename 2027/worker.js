/* 2027 계획 · 한자 · 퀴즈의 기록 저장소: Cloudflare Worker `plan2027` + D1 `plan2027`
   화면(index.html)과 share.js가 POST로 부른다. 본문은 JSON 한 덩어리 {key, box, since, quiz, cal, set:[[이름, 값, 바꾼 때], …]}
   · key    열쇠. Worker의 비밀 값 KEY와 같아야 한다. 이 파일 · 깃허브 · 커밋에는 적지 않는다
   · box    퀴즈 기록을 사이트마다 따로 담는 상자 이름(hi · c · a · t · v · w). 없으면 2027 계획과 한자의 기록
   · set    바뀐 기록. 같은 이름은 나중에 바꾼 것이 남고, 값이 빈 글이면 지운 것이다
   · since  이때보다 뒤에 저장된 기록을 돌려준다. 0이면 모두, 없으면 돌려주지 않는다
   · quiz   이때보다 뒤에 퀴즈를 푼 날의 점수를 상자마다 세어 돌려준다(2027 계획이 읽는다). 0이면 모두, 없으면 돌려주지 않는다
   · cal    구글 캘린더 일정 {a: 이날부터, z: 이날까지, add: 연결할 비공개 주소, del: 끊을 것의 id}. 날은 20270101처럼 적는다
   답 {now, rows:[[이름, 값], …], quiz:[[상자, 날, 푼 수, 맞은 수, 문제 수], …], cal:[{id, n 이름, ev 일정들, bad 못 읽은 까닭}, …], err}
   표: CREATE TABLE rec(o TEXT, k TEXT, v TEXT, t INTEGER, u INTEGER, PRIMARY KEY(o,k)) WITHOUT ROWID; CREATE INDEX rec_u ON rec(o,u);
       o: 누구 것(me, 점검용은 test)과 상자(me.hi), k: 이름, v: 값, t: 바꾼 때, u: 저장한 때. me:g는 구글 캘린더 주소라 위의 방법으로는 읽을 수 없다 */
const HOME = 'https://witchveronica88.github.io', FROM = [HOME, ...['art', 'tea-note', 'valley'].map(x => `https://${x}.witchveronica88.workers.dev`)]; // 이 저장소를 부를 수 있는 사이트
const NAME = /^[a-z]{1,8}\|[\w-]{1,16}(\|[\w-]{1,16})?$/, OVERLAP = 10000;
const QUIZ = ['hi', 'c', 'w', 'a', 'v', 't']; // 퀴즈 상자
// 값의 길이: 상자 3000, 다른 기기에 알리는 줄(x) 40000, 일정 · 할 일 · 항목(ev · to · it) 4000, 메모(nt) 2000, 나머지는 체크 하나
const room = (box, k) => box ? 3000 : k.startsWith('x|') ? 40000 : /^(ev|to|it)\|/.test(k) ? 4000 : k.startsWith('nt|') ? 2000 : 20;
// 퀴즈 점수: 바뀐 날을 찾아 그날 답을 모두 센다. 이름 a|날|문제의 값에 ok(맞음)와 n(그날 문제 수)이 있다
const SCORE = `WITH c AS (SELECT DISTINCT r.o AS o, substr(r.k,3,10) AS d FROM json_each(?3) j JOIN rec r ON r.o=?1||'.'||j.value WHERE r.u>?2 AND r.k>='a|' AND r.k<'a}')
  SELECT c.o AS o, c.d AS d, count(*) AS a, coalesce(sum(CASE WHEN json_valid(r.v) THEN coalesce(json_extract(r.v,'$.ok'),0)<>0 ELSE 0 END),0) AS g, coalesce(max(CASE WHEN json_valid(r.v) THEN json_extract(r.v,'$.n') END),0) AS n
  FROM c JOIN rec r ON r.o=c.o AND r.k>='a|'||c.d||'|' AND r.k<'a|'||c.d||'}' WHERE r.v<>'' GROUP BY c.o,c.d`;

async function same(a, b) { // 걸리는 시간으로 열쇠를 짐작하지 못하게 해시끼리 견준다
  if (typeof a !== 'string' || !a || !b) return false;
  const [x, y] = await Promise.all([a, b].map(async s => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))));
  let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return !d;
}

/* 구글 캘린더: 'iCal 형식의 비공개 주소'로 일정을 읽기만 한다. 주소를 아는 사람은 일정을 다 볼 수 있으므로 열쇠로 잠가 me:g 칸에 두고, 화면에는 돌려주지 않는다.
   일정은 저장하지 않고 부를 때마다 구글에서 읽는다. 반복은 화면이 푼다(index.html) */
const GOOGLE = /^https:\/\/calendar\.google\.com\/calendar\/ical\/[^\s\/?#]{3,200}\/(?:private-[0-9a-f]{20,64}|public)\/(?:basic|full)\.ics$/;
const lock = async env => crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', new TextEncoder().encode('google ' + env.KEY)), 'AES-GCM', false, ['encrypt', 'decrypt']);
async function hide(env, s) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await lock(env), new TextEncoder().encode(s));
  return btoa(String.fromCharCode(...iv, ...new Uint8Array(c)));
}
async function reveal(env, s) {
  const b = Uint8Array.from(atob(s), c => c.charCodeAt(0));
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, await lock(env), b.slice(12)));
}
const LINE = {}, line = (s, k) => { // 한 줄 찾기: [덧붙임(TZID 등), 값]. 길어서 접힌 줄은 편다
  const m = (LINE[k] || (LINE[k] = new RegExp('\\n' + k + '(;[^:\\r\\n]*)?:([^\\r\\n]*(?:\\r?\\n[ \\t][^\\r\\n]*)*)'))).exec(s);
  return m && [m[1] || '', m[2].replace(/\r?\n[ \t]/g, '')];
};
const zone = x => (/;TZID="?([^";:]+)/.exec(x) || [])[1] || '', plain = (s, n) => s.replace(/\\([nN,;\\])/g, (_, c) => c === 'n' || c === 'N' ? '\n' : c).trim().slice(0, n);
const last8 = (s, k) => { const i = s.indexOf(k); return i < 0 ? '' : s.substr(s.indexOf(':', i) + 1, 8) }; // 그 줄에 적힌 날(없으면 빈 글)
/* 달력 글에서 a ~ z에 걸치는 일정만 고른다. 설명 · 참석자처럼 화면에 쓰지 않는 것은 뺀다
   {u 이름표, n 제목, s 시작, z 시작의 시간대, e 끝, w 끝의 시간대(시작과 다를 때), d 길이, r 반복, x 뺀 날, y 더한 날, i 반복 가운데 고친 날, l 장소, f 한가함, c 취소} */
function choose(t, a, z) {
  const ev = [], name = line(t.slice(0, 3000), 'X-WR-CALNAME'); let p = 0;
  while (ev.length < 4000 && (p = t.indexOf('\nBEGIN:VEVENT', p)) >= 0) {
    let q = t.indexOf('\nEND:VEVENT', p), s = t.slice(p, q < 0 ? t.length : q); p += s.length;
    if (!s.includes('\nRRULE') && last8(s, '\nDTSTART') < a && last8(s, '\nDTEND') < a && last8(s, '\nRECURRENCE-ID') < a) continue; // 지난 일정은 빨리 건너뛴다(셈할 수 있는 시간이 짧다)
    if ((q = s.indexOf('\nBEGIN:VALARM')) > 0) s = s.slice(0, q);
    const S = line(s, 'DTSTART'); if (!S || S[1].slice(0, 8) > z) continue;
    const E = line(s, 'DTEND'), D = E ? null : line(s, 'DURATION'), R = line(s, 'RRULE'), I = line(s, 'RECURRENCE-ID'), last = (E || S)[1].slice(0, 8);
    if (R ? (/UNTIL=(\d{8})/.exec(R[1]) || [, z])[1] < a : I ? I[1].slice(0, 8) < a && last < a : !D && last < a) continue;
    const off = /\nSTATUS:CANCELLED/.test(s); if (off && !I) continue;
    const o = { u: (line(s, 'UID') || ['', ''])[1], n: plain((line(s, 'SUMMARY') || ['', ''])[1], 120), s: S[1] }, more = (k, f) => { const L = s.match(new RegExp('\\n' + k + '[;:][^\\r\\n]*(?:\\r?\\n[ \\t][^\\r\\n]*)*', 'g')); if (L) o[f] = L.flatMap(x => { x = x.replace(/\r?\n[ \t]/g, ''); return x.slice(x.lastIndexOf(':') + 1).split(',') }) };
    const zs = zone(S[0]), ze = E ? zone(E[0]) : '', L = line(s, 'LOCATION');
    if (zs) o.z = zs; if (E) o.e = E[1]; if (ze && ze !== zs) o.w = ze; if (D) o.d = D[1]; if (R) o.r = R[1]; if (I) { o.i = I[1]; const zi = zone(I[0]); if (zi && zi !== zs) o.k = zi }
    if (R) { more('EXDATE', 'x'); more('RDATE', 'y') } if (L && L[1]) o.l = plain(L[1], 120); if (/\nTRANSP:TRANSPARENT/.test(s)) o.f = 1; if (off) o.c = 1;
    ev.push(o);
  }
  return { n: name ? plain(name[1], 60) : '', ev };
}
async function readGoogle(url, a, z) { // bad — gone: 없는 주소, fail: 지금 못 읽음
  try {
    const r = await fetch(url, { headers: { Accept: 'text/calendar' }, signal: AbortSignal.timeout(15000) });
    if (!r.ok) return { bad: r.status >= 400 && r.status < 429 ? 'gone' : 'fail' };
    const t = await r.text(); return t.startsWith('BEGIN:VCALENDAR') ? choose(t, a, z) : { bad: 'gone' };
  } catch (e) { return { bad: 'fail' } }
}
async function google(env, who, c) {
  const o = who + ':g', day = (s, x) => /^\d{8}$/.test(s) ? s : x, a = day(c.a, '20261201'), z = day(c.z, '20271231'); let err = '', made = null;
  if (typeof c.del === 'string') await env.DB.batch([env.DB.prepare('DELETE FROM rec WHERE o=?1 AND k=?2').bind(o, c.del)]);
  const rows = (await env.DB.prepare('SELECT k,v FROM rec WHERE o=?1 ORDER BY t,k').bind(o).all()).results, has = await Promise.all(rows.map(async x => [x.k, await reveal(env, x.v).catch(() => '')]));
  if (typeof c.add === 'string') {
    if (!GOOGLE.test(c.add)) err = 'url'; else if (has.length >= 12) err = 'many';
    else if (!has.some(x => x[1] === c.add)) {
      const r = await readGoogle(c.add, a, z), id = [...crypto.getRandomValues(new Uint8Array(6))].map(x => x.toString(16).padStart(2, '0')).join(''), now = Date.now();
      if (r.bad) err = r.bad; else { await env.DB.batch([env.DB.prepare('INSERT INTO rec(o,k,v,t,u) VALUES(?1,?2,?3,?4,?4)').bind(o, id, await hide(env, c.add), now)]); made = { id, ...r } }
    }
  }
  const cal = await Promise.all(has.map(async ([id, url]) => ({ id, ...(url ? await readGoogle(url, a, z) : { bad: 'gone' }) }))); if (made) cal.push(made);
  return { cal, ...(err ? { err } : {}) };
}

export default {
  async fetch(req, env) {
    const from = req.headers.get('Origin'), HEAD = {
      'Access-Control-Allow-Origin': FROM.includes(from) ? from : HOME, 'Vary': 'Origin',
      'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex'
    };
    const out = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...HEAD, 'Content-Type': 'application/json; charset=utf-8' } });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...HEAD, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Max-Age': '86400' } });
    if (req.method !== 'POST') return out({ error: 'method' }, 405);
    const raw = await req.text(); if (raw.length > 600000) return out({ error: 'size' }, 413);
    let b; try { b = JSON.parse(raw) } catch (e) { }
    if (!b || typeof b !== 'object' || b.box !== undefined && !(typeof b.box === 'string' && /^[a-z]{1,8}$/.test(b.box))) return out({ error: 'body' }, 400);
    let who = await same(b.key, env.KEY) ? 'me' : await same(b.key, env.TEST) ? 'test' : '';
    if (!who) return out({ error: 'key' }, 401);
    if (b.box) who += '.' + b.box;

    const now = Date.now(), set = [];
    for (const x of Array.isArray(b.set) ? b.set.slice(0, 8000) : []) {
      if (!Array.isArray(x) || typeof x[0] !== 'string' || !NAME.test(x[0]) || typeof x[1] !== 'string' || x[1].length > room(b.box, x[0])) continue;
      set.push([x[0], x[1], Math.min(now, Math.max(1, Math.floor(+x[2]) || 1))]);
    }
    const q = [], js = JSON.stringify(set);
    if (set.length) q.push(env.DB.prepare(`INSERT INTO rec(o,k,v,t,u) SELECT ?1,json_extract(value,'$[0]'),json_extract(value,'$[1]'),json_extract(value,'$[2]'),?3 FROM json_each(?2) WHERE true
      ON CONFLICT(o,k) DO UPDATE SET v=excluded.v,t=excluded.t,u=excluded.u WHERE excluded.t>rec.t OR (excluded.t=rec.t AND excluded.v>rec.v)`).bind(who, js, now));
    // 보낸 이름은 저장소에 남은 값을 꼭 돌려준다: 다른 기기가 더 나중에 바꿨으면 그쪽 것이 남기 때문
    const read = Number.isFinite(b.since);
    if (read) q.push(env.DB.prepare(`SELECT k,v FROM rec WHERE o=?1 AND u>?2 UNION SELECT k,v FROM rec WHERE o=?1 AND k IN (SELECT json_extract(value,'$[0]') FROM json_each(?3))`).bind(who, b.since > 0 ? b.since - OVERLAP : 0, js));
    const r = q.length ? await env.DB.batch(q) : [], ans = { now, rows: read ? r[r.length - 1].results.map(x => [x.k, x.v]) : [] };
    if (Number.isFinite(b.quiz) && !b.box) try { // 점수를 못 세어도 기록은 주고받는다
      const s = await env.DB.prepare(SCORE).bind(who, b.quiz > 0 ? b.quiz - OVERLAP : 0, JSON.stringify(QUIZ)).all();
      ans.quiz = s.results.map(x => [x.o.slice(who.length + 1), x.d, x.a, x.g, x.n]);
    } catch (e) { }
    if (b.cal && typeof b.cal === 'object' && !b.box) Object.assign(ans, await google(env, who, b.cal));
    return out(ans);
  }
};
