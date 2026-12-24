/* 2027 계획 · 한자 · 퀴즈의 기록 저장소: Cloudflare Worker `plan2027` + D1 `plan2027`
   화면(index.html)과 share.js가 POST로 부른다. 본문은 JSON 한 덩어리 {key, box, since, set:[[이름, 값, 바꾼 때], …]}
   · key    열쇠. Worker의 비밀 값 KEY와 같아야 한다. 이 파일 · 깃허브 · 커밋에는 적지 않는다
   · box    퀴즈 기록을 사이트마다 따로 담는 상자 이름(hi · c · a · t · v · w). 없으면 2027 계획과 한자의 기록
   · set    바뀐 기록. 같은 이름은 나중에 바꾼 것이 남고, 값이 빈 글이면 지운 것이다
   · since  이때보다 뒤에 저장된 기록을 돌려준다. 0이면 모두, 없으면 돌려주지 않는다
   답 {now, rows:[[이름, 값], …]}
   표: CREATE TABLE rec(o TEXT, k TEXT, v TEXT, t INTEGER, u INTEGER, PRIMARY KEY(o,k)) WITHOUT ROWID; CREATE INDEX rec_u ON rec(o,u);
       o: 누구 것(me, 점검용은 test)과 상자(me.hi), k: 이름, v: 값, t: 바꾼 때, u: 저장한 때 */
const HOME = 'https://witchveronica88.github.io', FROM = [HOME, ...['art', 'tea-note', 'valley'].map(x => `https://${x}.witchveronica88.workers.dev`)]; // 이 저장소를 부를 수 있는 사이트
const NAME = /^[a-z]{1,8}\|[\w-]{1,16}(\|[\w-]{1,16})?$/, OVERLAP = 10000;

async function same(a, b) { // 걸리는 시간으로 열쇠를 짐작하지 못하게 해시끼리 견준다
  if (typeof a !== 'string' || !a || !b) return false;
  const [x, y] = await Promise.all([a, b].map(async s => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))));
  let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return !d;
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
      if (!Array.isArray(x) || typeof x[0] !== 'string' || !NAME.test(x[0]) || typeof x[1] !== 'string' || x[1].length > (b.box ? 3000 : x[0].startsWith('x|') ? 40000 : 20)) continue;
      set.push([x[0], x[1], Math.min(now, Math.max(1, Math.floor(+x[2]) || 1))]);
    }
    const q = [], js = JSON.stringify(set);
    if (set.length) q.push(env.DB.prepare(`INSERT INTO rec(o,k,v,t,u) SELECT ?1,json_extract(value,'$[0]'),json_extract(value,'$[1]'),json_extract(value,'$[2]'),?3 FROM json_each(?2) WHERE true
      ON CONFLICT(o,k) DO UPDATE SET v=excluded.v,t=excluded.t,u=excluded.u WHERE excluded.t>rec.t OR (excluded.t=rec.t AND excluded.v>rec.v)`).bind(who, js, now));
    // 보낸 이름은 저장소에 남은 값을 꼭 돌려준다: 다른 기기가 더 나중에 바꿨으면 그쪽 것이 남기 때문
    const read = Number.isFinite(b.since);
    if (read) q.push(env.DB.prepare(`SELECT k,v FROM rec WHERE o=?1 AND u>?2 UNION SELECT k,v FROM rec WHERE o=?1 AND k IN (SELECT json_extract(value,'$[0]') FROM json_each(?3))`).bind(who, b.since > 0 ? b.since - OVERLAP : 0, js));
    if (!q.length) return out({ now, rows: [] });
    const r = await env.DB.batch(q);
    return out({ now, rows: read ? r[r.length - 1].results.map(x => [x.k, x.v]) : [] });
  }
};
