import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { mkdirSync, rmSync } from 'node:fs';
import { randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCore, couponCode, isTrial, Stop } from './public/shared/core.js';
import { dateOf } from './public/shared/rules.js';
import { tidySettings, settingsProblem } from './public/shared/menu.js';
import { createKcp } from './kcp.js';
import { createPlace } from './tossplace.js';
import { createNotify, TEMPLATES } from './notify.js';
import { createHq, totals } from './hq.js';

const DAY = 86400000, PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };

export function createApp(env = process.env, { now = Date.now } = {}) {
  const demo = env.DEMO === '1', keys = [env.KCP_SITE_CODE, env.KCP_CERT, env.KCP_KEY, env.KCP_KEY_PASSWORD];
  if (!env.SHOP_PASSWORD || env.SHOP_PASSWORD.length < 10) throw new Error('SHOP_PASSWORD를 10자 이상으로 정해 주세요.');
  if (!demo && keys.some(Boolean) && !keys.every(Boolean)) throw new Error('결제에는 KCP_SITE_CODE, KCP_CERT, KCP_KEY, KCP_KEY_PASSWORD가 모두 필요합니다.');
  const origin = (env.PUBLIC_URL || '').replace(/\/$/, ''), https = origin.startsWith('https:');
  const gate = () => createKcp({ site: keys[0], cert: keys[1], key: keys[2], password: keys[3], base: env.KCP_API });
  const kcp = !demo && keys[0] ? gate() : null;
  // 체험 중에는 키를 미리 넣어도 결제에 쓰지 않고, 읽을 수 있는지만 봅니다. 잘못 넣어도 사이트는 그대로 돌아갑니다.
  let ready = ''; if (demo && keys.some(Boolean)) try { ready = keys.every(Boolean) ? gate().test ? 'KCP 시험용 키를 읽었습니다.' : 'KCP 실제 결제용 키를 읽었습니다.' : 'KCP 키 네 개 가운데 빠진 것이 있습니다.'; } catch (e) { ready = e.message; }
  if (kcp && !kcp.test && !https) throw new Error('실제 결제에는 https로 시작하는 PUBLIC_URL이 필요합니다.');

  const place = [env.TOSSPLACE_ACCESS_KEY, env.TOSSPLACE_SECRET_KEY, env.TOSSPLACE_MERCHANT_ID];
  if (place.some(Boolean) && !(place.every(Boolean) && /^\d+$/.test(place[2]))) throw new Error('토스 포스 연결에는 TOSSPLACE_ACCESS_KEY, TOSSPLACE_SECRET_KEY, 숫자로 된 TOSSPLACE_MERCHANT_ID가 모두 필요합니다.');
  const pos = place[0] ? createPlace({ accessKey: place[0], secretKey: place[1], merchantId: place[2], base: env.TOSSPLACE_API }) : null;

  const sms = [env.SOLAPI_API_KEY, env.SOLAPI_API_SECRET, env.SOLAPI_FROM];
  if (sms.some(Boolean) && !(sms.every(Boolean) && /^\d{8,12}$/.test(sms[2]) && https)) throw new Error('손님 알림에는 SOLAPI_API_KEY, SOLAPI_API_SECRET, 숫자만 적은 SOLAPI_FROM과 https로 시작하는 PUBLIC_URL이 모두 필요합니다.');
  const phones = (env.SHOP_ALERT_TO || '').split(',').map(p => p.replace(/[\s-]/g, '')).filter(Boolean);
  if (phones.length && !(sms[0] && phones.length <= 5 && phones.every(p => /^01\d{8,9}$/.test(p)))) throw new Error('SHOP_ALERT_TO에는 휴대전화 번호를 쉼표로 나눠 다섯 개까지 적습니다. SOLAPI 설정도 필요합니다.');
  const note = sms[0] ? createNotify({ key: sms[0], secret: sms[1], from: sms[2], pf: env.KAKAO_PF_ID, templates: { ok: env.KAKAO_T_OK, no: env.KAKAO_T_NO, ready: env.KAKAO_T_READY, out: env.KAKAO_T_OUT, time: env.KAKAO_T_TIME, refund: env.KAKAO_T_REFUND, say: env.KAKAO_T_SAY, shop: env.KAKAO_T_SHOP }, shops: phones, base: env.SOLAPI_API }) : null;
  const notify = demo ? null : note; // 체험 서버에서는 남의 번호를 적을 수 있으므로 매장의 시험 발송만 나갑니다.

  const file = env.DB_FILE || './data/orders.db'; if (file !== ':memory:') mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY, token TEXT UNIQUE NOT NULL, updated INTEGER NOT NULL, body TEXT NOT NULL); CREATE INDEX IF NOT EXISTS updated ON orders(updated); CREATE INDEX IF NOT EXISTS coupon ON orders(json_extract(body,\'$.review.coupon.code\')); CREATE TABLE IF NOT EXISTS settings(id INTEGER PRIMARY KEY CHECK(id=1), body TEXT NOT NULL); CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, until INTEGER NOT NULL)');
  // 열기 전에 체험 주문을 한 번 비웁니다. 같은 이름으로는 한 번만 하고, 비우기 전 파일을 옆에 남깁니다. 매장 설정과 로그인은 그대로입니다.
  function emptyTrial(name) {
    if (!demo) return '체험용이 아니라서 주문을 비우지 않았습니다. EMPTY_TRIAL을 지워 주세요.';
    if (!/^[\w-]{1,30}$/.test(name) || file === ':memory:') return 'EMPTY_TRIAL에는 영문, 숫자, -만 적습니다. 주문을 비우지 않았습니다.';
    db.exec('CREATE TABLE IF NOT EXISTS emptied(name TEXT PRIMARY KEY, at INTEGER NOT NULL)');
    if (db.prepare('SELECT 1 FROM emptied WHERE name=?').get(name)) return `체험 주문은 이미 비웠습니다(${name}).`;
    const all = db.prepare('SELECT body FROM orders').all().map(r => JSON.parse(r.body)), real = all.filter(o => o.hold || (o.payment && !isTrial(o)));
    if (real.length) return `실제 결제로 보이는 주문이 ${real.length}건 있어 비우지 않았습니다: ${real.map(o => o.id).join(', ')}`;
    const copy = `${file}.before-${name}`, left = all.filter(o => (o.pos?.id && !o.pos.cancelled) || (o.ask?.id && !o.ask.end)).map(o => o.id);
    rmSync(copy, { force: true }); db.prepare('VACUUM INTO ?').run(copy);
    db.exec('BEGIN IMMEDIATE'); try { db.exec('DELETE FROM orders'); db.prepare('INSERT INTO emptied VALUES(?,?)').run(name, now()); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
    return `체험 주문 ${all.length}건을 비웠습니다. 비우기 전 파일: ${copy}${left.length ? `. 토스 포스에서 취소를 확인하지 못한 주문: ${left.join(', ')}` : ''}`;
  }
  let emptied = ''; if (env.EMPTY_TRIAL) try { emptied = emptyTrial(env.EMPTY_TRIAL); } catch (e) { emptied = `체험 주문을 비우지 못했습니다: ${e.message}`; }
  let settings = tidySettings(JSON.parse(db.prepare('SELECT body FROM settings WHERE id=1').get()?.body || '{}'));
  const q = { id: db.prepare('SELECT body FROM orders WHERE id=?'), token: db.prepare('SELECT body FROM orders WHERE token=?'), all: db.prepare('SELECT body FROM orders WHERE updated>? OR json_extract(body,\'$.review.at\') IS NOT NULL ORDER BY updated DESC'),
    coupon: db.prepare('SELECT body FROM orders WHERE json_extract(body,\'$.review.coupon.code\')=?'),
    save: db.prepare('INSERT INTO orders VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET updated=excluded.updated, body=excluded.body') };
  const read = r => r && JSON.parse(r.body);
  const store = { get: id => read(q.id.get(String(id))), byToken: t => read(q.token.get(String(t))), byCoupon: c => read(q.coupon.get(String(c))), all: () => q.all.all(now() - 90 * DAY).map(read), save: o => q.save.run(o.id, o.token, now(), JSON.stringify(o)) };

  // 개인정보 처리방침에 적은 보관 기간: 결제하지 않은 주문과 문의는 90일, 결제한 주문은 5년
  const old = [db.prepare("DELETE FROM orders WHERE updated<? AND json_extract(body,'$.payment') IS NULL"), db.prepare('DELETE FROM orders WHERE updated<?')];
  const tidy = () => { old[0].run(now() - 90 * DAY); old[1].run(now() - 5 * 366 * DAY); db.prepare('DELETE FROM sessions WHERE until<?').run(now()); };
  tidy();

  const guests = new Map(), shops = new Set();
  const send = (res, data) => res.write(`data: ${JSON.stringify(data)}\n\n`);
  const core = createCore({
    store, now, pos, notify, settings: () => settings,
    pay: kcp || { trial: demo, off: !demo, refund: async () => { if (!demo) throw new Stop('결제가 연결되어 있지 않습니다.', 503); } },
    emit: o => { for (const r of guests.get(o.token) || []) send(r, core.forGuest(o)); for (const r of shops) send(r, o); },
    newId: () => { for (;;) { const id = `KN${dateOf(now()).slice(2).replaceAll('-', '')}-${randomBytes(3).toString('hex').toUpperCase()}`; if (!store.get(id)) return id; } },
    newToken: () => randomBytes(24).toString('base64url'), newCode: () => couponCode(randomBytes(8)),
  });

  const fromHq = createHq({ url: env.HQ_KEY_URL || 'https://hq.knitcoffee.co.kr/api/site-key', now });

  // 너무 잦은 요청 막기
  const hits = new Map();
  const limit = (key, max, ms) => { const t = now(), h = hits.get(key); if (!h || h.until < t) hits.set(key, { n: 1, until: t + ms }); else if (++h.n > max) throw new Stop('요청이 너무 잦습니다. 잠시 뒤 다시 해 주세요.', 429); };
  // 앞에 프록시가 하나 있을 때 그 프록시가 마지막에 붙인 주소만 믿습니다.
  const ipOf = req => (env.TRUST_PROXY === '1' && String(req.headers['x-forwarded-for'] || '').split(',').at(-1).trim()) || req.socket.remoteAddress;
  const hash = s => createHash('sha256').update(String(s)).digest();
  const cookie = req => /(?:^|; )shop=([\w-]+)/.exec(req.headers.cookie || '')?.[1];
  // 매장 로그인. 서버를 다시 켜도 남도록 파일에 두고, 열쇠는 바꿔서 적습니다. 비밀번호를 바꾸면 모두 풀립니다.
  const seal = c => hash(`${c}\n${env.SHOP_PASSWORD}`).toString('hex'), WEEK = 7 * DAY;
  const until = c => c ? db.prepare('SELECT until FROM sessions WHERE id=?').get(seal(c))?.until || 0 : 0, isShop = req => until(cookie(req)) > now();
  const admit = (res, c) => { db.prepare('INSERT INTO sessions VALUES(?,?) ON CONFLICT(id) DO UPDATE SET until=excluded.until').run(seal(c), now() + WEEK); res.setHeader('Set-Cookie', `shop=${c}; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800${https ? '; Secure' : ''}`); };
  const body = async req => {
    if (!/^application\/json/.test(req.headers['content-type'] || '')) throw new Stop('요청 형식이 다릅니다.', 415);
    let s = '', n = 0; for await (const c of req) { n += c.length; if (n > 20000) throw new Stop('보내신 내용이 너무 깁니다.', 413); s += c; }
    try { return JSON.parse(s) || {}; } catch { throw new Stop('요청을 읽지 못했습니다.'); }
  };
  // KCP 결제창이 돌려보내는 값. 안내 글은 창에 따라 UTF-8이나 EUC-KR로 옵니다.
  const form = async req => {
    const parts = []; let n = 0; for await (const c of req) { n += c.length; if (n > 100000) throw new Stop('보내신 내용이 너무 깁니다.', 413); parts.push(c); }
    const read = s => { const b = Buffer.from(s.replaceAll('+', ' ').replace(/%([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))), 'latin1'); try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('euc-kr').decode(b); } };
    return Object.fromEntries(Buffer.concat(parts).toString('latin1').split('&').map(p => { const i = p.indexOf('='); return i < 0 ? [p, ''] : [p.slice(0, i), read(p.slice(i + 1))]; }));
  };
  const json = (res, data, code = 200) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(data)); };
  const go = (res, to) => { res.writeHead(303, { Location: to, 'Cache-Control': 'no-store' }); res.end(); };
  const stream = (req, res, set, first) => {
    if (set.size >= 20) throw new Stop('열어 둔 화면이 너무 많습니다.', 429);
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' }); res.flushHeaders(); set.add(res); if (first) send(res, first);
    req.on('close', () => set.delete(res));
  };

  async function api(req, res, url) {
    const [, , area, a, b] = url.pathname.split('/'), ip = ipOf(req), route = `${req.method} ${area}`;
    if (req.method === 'POST') { // 다른 사이트에서 대신 보내는 요청 막기
      const from = req.headers.origin; if (from && from !== (origin || `http://${req.headers.host}`)) throw new Stop('허용하지 않는 요청입니다.', 403);
    }
    if (route === 'GET config') return json(res, { pay: kcp ? kcp.test ? 'test' : 'live' : '', demo, now: now(), settings: isShop(req) ? settings : { ...settings, payInfo: undefined }, pos: !!pos, notify: !!notify?.kinds.includes('ok') });
    if (route === 'POST orders') { limit('o' + ip, 20, 600000); return json(res, core.forGuest(core.guest.order(await body(req)))); }
    if (route === 'POST ask') { limit('m' + ip, 40, 600000); const x = await body(req); return json(res, core.forGuest(core.guest.ask(x.token, x.text))); }
    if (route === 'POST find') { limit('f' + ip, 10, 600000); const x = await body(req); return json(res, core.forGuest(core.guest.find(x.id, x.phone))); }
    if (route === 'POST coupon') { limit('k' + ip, 20, 600000); return json(res, core.guest.coupon((await body(req)).code)); }
    if (route === 'GET totals') { // 본사 사이트 화면이 읽는 합계
      limit('h' + ip, 30, 60000);
      if (!await fromHq(req.headers['x-hq-time'], req.headers['x-hq-sign'])) throw new Stop('허용하지 않는 요청입니다.', 403);
      return json(res, { demo, ...totals(demo ? [] : store.all().filter(o => !isTrial(o)), now()) });
    }
    if (area === 'mine') {
      const t = String(req.headers['x-order'] || (b === 'live' ? a : ''));
      if (req.method === 'GET' && b === 'live') { const o = core.guest.see(t); if (!guests.has(o.token)) guests.set(o.token, new Set()); const set = guests.get(o.token); stream(req, res, set, core.forGuest(o)); req.on('close', () => set.size || guests.delete(o.token)); return; }
      if (req.method === 'GET' && !a) return json(res, core.forGuest(core.guest.see(t)));
      if (req.method === 'GET' && a === 'peek') return json(res, core.forGuest(core.guest.peek(t)));
      if (req.method === 'GET' && a === 'quote') return json(res, core.guest.quote(t));
      if (req.method === 'POST' && a === 'cancel') { limit('c' + ip, 10, 600000); return json(res, core.forGuest(await core.guest.cancel(t))); }
      if (req.method === 'POST' && a === 'review') { limit('r' + ip, 10, 600000); return json(res, core.forGuest(core.guest.review(t, await body(req)))); }
      if (req.method === 'POST' && a === 'pay' && kcp) {
        limit('p' + ip, 30, 600000); const x = await body(req), o = core.guest.toPay(t, x.method);
        return json(res, await kcp.open(o, x.method, x.phone === true, origin || `http://${req.headers.host}`).catch(e => { console.error('KCP 거래등록', e.message, e.cause?.message || ''); throw new Stop('결제창을 열지 못했습니다. 잠시 뒤 다시 눌러 주세요.', 502); }));
      }
      if (req.method === 'POST' && a === 'demo-pay' && demo) { const o = core.guest.see(t); return json(res, core.forGuest(await core.confirmPayment(o.id, o.total, 'demo-' + o.id, async () => ({ method: '체험 결제' })))); }
    }
    if (area === 'shop') {
      if (req.method === 'POST' && a === 'login') {
        limit('l' + ip, 8, 900000); const x = await body(req);
        if (!timingSafeEqual(hash(x.password), hash(env.SHOP_PASSWORD))) throw new Stop('비밀번호가 다릅니다.', 401);
        admit(res, randomBytes(32).toString('base64url')); return json(res, { ok: true });
      }
      if (!isShop(req)) throw new Stop('매장 비밀번호로 들어와 주세요.', 401);
      if (req.method === 'POST' && a === 'logout') { db.prepare('DELETE FROM sessions WHERE id=?').run(seal(cookie(req))); return json(res, { ok: true }); }
      if (req.method === 'GET' && a === 'orders') { const c = cookie(req); if (until(c) < now() + WEEK - DAY) admit(res, c); return json(res, core.shop.list()); } // 켜 둔 매장 화면은 로그인이 풀리지 않게 날마다 늘립니다.
      if (req.method === 'GET' && a === 'live') return stream(req, res, shops);
      if (a === 'pos' && !b) { // 토스 포스 연결 확인과 시험 주문서
        if (!pos) return json(res, { on: false });
        if (req.method === 'POST') { limit('pos', 5, 600000); try { return json(res, await pos.sample(now())); } catch (e) { throw new Stop(e.message, 502); } }
        try { return json(res, { on: true, ok: true, ...await pos.check() }); } catch (e) { return json(res, { on: true, ok: false, error: e.message }); }
      }
      if (a === 'note' && !b) { // 손님 알림 연결 확인과 시험 발송
        if (!note) return json(res, { on: false });
        if (req.method !== 'POST') { try { return json(res, { on: true, ok: true, live: !!notify, shops: phones.length, ...await note.check() }); } catch (e) { return json(res, { on: true, ok: false, error: e.message }); } }
        limit('note', 10, 600000); const x = await body(req); if (!Object.hasOwn(TEMPLATES, x.kind) || (x.kind === 'shop' && !phones.length)) throw new Stop('보낼 안내를 골라 주세요.');
        const t = now() + DAY, eg = { id: 'KN000000-000000', name: '시험 발송', phone: x.phone, way: x.kind === 'out' ? 'delivery' : 'pickup', addr: '예시 빌딩 8층', date: dateOf(t), time: '15:00', total: 73200, deadline: t, token: '0'.repeat(32), lines: [{ label: '아메리카노 차갑게, 코튼' }, {}] };
        try { const s = x.kind === 'shop' ? await note.alert('new', eg) : await note.send(x.kind, eg, '시험으로 보내는 안내입니다.', 1000); return json(res, { by: s.by, ...(x.kind === 'shop' && { shops: `${s.count}/${phones.length}` }) }); } catch (e) { throw new Stop(e.message, 502); }
      }
      if (req.method === 'POST' && a === 'settings') { const x = await body(req), bad = settingsProblem(x); if (bad) throw new Stop(bad); settings = tidySettings(x); db.prepare('INSERT INTO settings VALUES(1,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body').run(JSON.stringify(settings)); return json(res, settings); }
      if (req.method === 'POST' && a === 'orders' && b) {
        const x = await body(req);
        return json(res, x.action === 'see' ? core.shop.see(b) : x.action === 'say' ? core.shop.say(b, x.text) : await core.shop.act(b, x.action, x));
      }
    }
    throw new Stop('찾을 수 없습니다.', 404);
  }

  async function handle(req, res) {
    res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'no-referrer'); res.setHeader('X-Frame-Options', 'DENY'); if (demo || kcp?.test) res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    if (https) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    const url = new URL(req.url, 'http://x');
    try {
      if (url.pathname === '/health') return json(res, { ok: true });
      if (url.pathname.startsWith('/api/')) return await api(req, res, url);
      if (kcp && url.pathname.startsWith('/pay/back/')) { // KCP 결제창에서 돌아오는 곳
        if (req.method !== 'POST') return go(res, '/');
        limit('p' + ipOf(req), 30, 600000);
        const ref = url.pathname.slice(10), x = await form(req), sorry = m => go(res, `/?pay=${encodeURIComponent(m)}`);
        if (x.res_cd !== '0000') return sorry(x.res_cd === '3001' || !x.res_cd ? '결제를 마치지 않았습니다. 다시 누르시면 이어집니다.' : `결제를 마치지 못했습니다. ${String(x.res_msg || '').slice(0, 100)}`);
        try {
          const o = store.get(kcp.link(ref)); if (!o || !x.enc_data || !x.enc_info || !x.tran_cd) throw new Stop('결제 정보를 읽지 못했습니다.');
          const done = await core.confirmPayment(o.id, o.total, ref, () => kcp.approve(ref, o.total, x));
          return go(res, `/#${done.token}`);
        } catch (e) { if (!e.status) console.error(e); return sorry(e.status ? e.message : '결제를 확인하지 못했습니다. 잠시 뒤 주문 상태를 봐 주세요.'); }
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') throw new Stop('찾을 수 없습니다.', 404);
      const name = { '/': '/index.html', '/shop': '/shop.html', '/terms': '/terms.html', '/privacy': '/privacy.html', '/refund': '/refund.html' }[url.pathname] || decodeURIComponent(url.pathname), full = path.join(PUBLIC, path.normalize(name));
      if (!full.startsWith(PUBLIC + path.sep) || !TYPES[path.extname(full)]) throw new Stop('찾을 수 없습니다.', 404);
      const data = await readFile(full).catch(() => { throw new Stop('찾을 수 없습니다.', 404); });
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(full)], 'Cache-Control': /^\/(font|img)\//.test(name) ? 'public, max-age=604800' : 'no-cache' }); res.end(req.method === 'HEAD' ? undefined : data);
    } catch (e) {
      const status = e.status || (e instanceof URIError ? 400 : 500); if (status === 500) console.error(e);
      if (res.headersSent) return res.end();
      json(res, { error: status === 500 ? '처리하지 못했습니다. 잠시 뒤 다시 해 주세요.' : e.message }, status);
    }
  }
  const server = http.createServer(handle);
  const timers = [setInterval(core.tick, 60000), setInterval(tidy, 6 * 3600000), setInterval(() => { for (const set of [shops, ...guests.values()]) for (const r of set) r.write(': \n\n'); for (const [k, h] of hits) if (h.until < now()) hits.delete(k); }, 25000)];
  for (const t of timers) t.unref();
  return { server, core, store, tidy, ready, emptied, close: () => { timers.forEach(clearInterval); server.closeAllConnections(); return new Promise(r => server.close(() => { db.close(); r(); })); } };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 3000, app = createApp();
  if (app.ready) console.log(`${app.ready} 체험용이라 아직 쓰지 않습니다.`);
  if (app.emptied) console.log(app.emptied);
  app.server.listen(port, () => console.log(`http://localhost:${port} (매장 화면은 /shop)${process.env.DEMO === '1' ? ', 체험용이라 실제 결제는 없습니다' : process.env.KCP_SITE_CODE ? '' : ', 결제 키가 없어 매장이 직접 결제받습니다'}`));
  for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => app.close().then(() => process.exit(0)));
}
