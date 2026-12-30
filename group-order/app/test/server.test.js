import test from 'node:test';
import http from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { strict as a } from 'node:assert';
import { generateKeyPairSync, verify } from 'node:crypto';
import { createApp } from '../server.js';
import { createKcp } from '../kcp.js';
import { at, RULES } from '../public/shared/rules.js';

RULES.transferMax = 2000000; // 닫아 둔 결제창 계좌이체도 계속 시험합니다.
const PW = 'only-for-this-test';
// 시험할 때마다 새로 만드는 열쇠. 실제 인증서나 KCP의 시험용 열쇠는 저장소에 두지 않습니다.
const pair = generateKeyPairSync('rsa', { modulusLength: 2048, publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem', cipher: 'aes-256-cbc', passphrase: 'pass' } });
const CERT = '-----BEGIN CERTIFICATE-----\nTUlJ\nQUJD\n-----END CERTIFICATE-----\n', KEYS = { KCP_SITE_CODE: 'T0000', KCP_CERT: CERT, KCP_KEY: pair.privateKey, KCP_KEY_PASSWORD: 'pass' }, NOKEY = { KCP_SITE_CODE: '', KCP_CERT: '', KCP_KEY: '', KCP_KEY_PASSWORD: '' };
const signed = (b, ...x) => verify('sha256', Buffer.from(['T0000', ...x].join('^')), pair.publicKey, Buffer.from(b.kcp_sign_data, 'base64'));
async function boot(extra = {}) {
  // 결제사 흉내: 실제 주소로는 아무것도 보내지 않습니다.
  const calls = [], act = { pay: null, cancel: null };
  const fake = http.createServer(async (q, s) => {
    let b = ''; for await (const c of q) b += c; b = JSON.parse(b); calls.push({ url: q.url, b });
    const out = j => { s.writeHead(200, { 'content-type': 'application/json' }); s.end(typeof j === 'string' ? j : JSON.stringify(j)); };
    if (q.url === '/std/brpay/treg') return out({ Code: '0000', Message: 'Success', pay_url: 'https://pay.example/x' });
    if (q.url === '/gw/enc/v1/payment') return out(act.pay || (b.enc_data === 'bad' ? { res_cd: '8110', res_msg: '한도를 넘었습니다.' } : { res_cd: '0000', tno: '25536002322422', amount: b.ordr_mony, order_no: b.ordr_no, card_name: '국민카드' }));
    out(act.cancel || { res_cd: '0000', tno: b.tno });
  });
  await new Promise(r => fake.listen(0, r));
  const env = { SHOP_PASSWORD: PW, DB_FILE: ':memory:', ...KEYS, KCP_API: `http://localhost:${fake.address().port}`, ...extra };
  const clock = { t: at('2027-01-13', '08:00') }, app = createApp(env, { now: () => clock.t }); await new Promise(r => app.server.listen(0, r));
  const base = `http://localhost:${app.server.address().port}`;
  const f = async (p, o = {}) => { const r = await fetch(base + p, { redirect: 'manual', ...o, body: o.body && JSON.stringify(o.body), method: o.body ? 'POST' : 'GET', headers: { ...(o.body && { 'content-type': 'application/json' }), ...o.headers } }); return { s: r.status, h: r.headers, j: await r.json().catch(() => null) }; };
  // 결제창을 열고, KCP가 하듯이 다른 사이트에서 폼으로 돌려보냅니다.
  const open = async (o, body = { method: 'CARD', phone: true }) => (await f('/api/mine/pay', { headers: { 'x-order': o.token }, body })).j;
  const make = async () => { const o = (await f('/api/orders', { body: order })).j; await app.core.shop.act(o.id, 'approve'); return o; }; // 접수하고 매장이 확정까지
  const back = async (ref, x) => { const r = await fetch(`${base}/pay/back/${ref}`, { method: 'POST', redirect: 'manual', headers: { origin: 'https://testspay.kcp.co.kr', 'content-type': 'application/x-www-form-urlencoded' }, body: typeof x === 'string' ? x : new URLSearchParams({ res_cd: '0000', enc_data: 'e', enc_info: 'i', tran_cd: '00100000', ...x }) }); return decodeURIComponent(r.headers.get('location') || String(r.status)); };
  const shop = async () => { const h = { cookie: (await f('/api/shop/login', { body: { password: PW } })).h.get('set-cookie').split(';')[0] }; return (id, action, arg) => f(`/api/shop/orders/${id}`, { headers: h, body: { ...arg, action } }); };
  return { f, make, open, back, shop, act, base, clock, calls, app, end: async () => { await app.close(); fake.closeAllConnections(); fake.close(); } };
}
const order = { way: 'pickup', date: '2027-01-13', time: '15:00', qty: { 'ame-ice-cotton': 20 }, name: '홍길동', phone: '01000000000', proof: '카드 영수증' };

test('주문, 결제, 매장 처리, 환불까지', async () => {
  const x = await boot(); try {
    const o = (await x.f('/api/orders', { body: order })).j; a.equal(o.status, 'review'); a.equal((await x.f('/api/mine/pay', { headers: { 'x-order': o.token }, body: { method: 'CARD' } })).s, 409); a.equal((await (await x.shop())(o.id, 'approve')).j.status, 'pay');
    const p = await x.open(o), ref = p.fields.ordr_idxx, t = x.calls.at(-1).b; a.match(ref, new RegExp(`^${o.id}-C[0-9a-f]{8}$`)); a.equal(p.url, 'https://pay.example/x');
    a.equal(t.good_mny, '100000'); a.equal(t.pay_method, 'CARD'); a.equal(t.reg_type, 'mobile'); a.equal(t.kcp_cert_info, '-----BEGIN CERTIFICATE-----TUlJQUJD-----END CERTIFICATE-----'); a.ok(t.ret_URL.endsWith('/pay/back/' + ref)); a.ok(signed(t, '100000', 'CARD', 'mobile', ref));
    let r = await x.back(ref, { enc_data: 'bad' }); a.match(r, /한도/); a.ok(!r.includes(o.token)); a.equal(x.app.store.get(o.id).hold, undefined);
    a.equal(await x.back(ref, {}), `/#${o.token}`); const ap = x.calls.at(-1).b; a.deepEqual([ap.ordr_mony, ap.pay_type, ap.ordr_no, ap.enc_data], ['100000', 'PACA', ref, 'e']);
    const n = x.calls.length; a.equal(await x.back(ref, {}), `/#${o.token}`); a.equal(x.calls.length, n); a.match(await x.back(ref.replace(/.$/, c => c === '0' ? '1' : '0'), {}), /상태라/); a.equal(x.calls.length, n);
    const mine = (await x.f('/api/mine', { headers: { 'x-order': o.token } })).j; a.equal(mine.status, 'paid'); a.equal(mine.payment.key, undefined);
    a.equal((await x.f('/api/shop/orders')).s, 401); a.equal((await x.f('/api/shop/login', { body: { password: 'x' } })).s, 401);
    const c = (await x.f('/api/shop/login', { body: { password: PW } })).h.get('set-cookie'); a.match(c, /HttpOnly; SameSite=Strict/);
    const h = { cookie: c.split(';')[0] }; a.equal((await x.f('/api/shop/orders', { headers: h })).j.length, 1);
    a.equal((await x.f(`/api/shop/orders/${o.id}`, { headers: h, body: { action: 'make' } })).j.status, 'making');
    const z = await x.f('/api/mine/cancel', { headers: { 'x-order': o.token }, body: {} }); a.equal(z.j.status, 'cancelled'); const c1 = x.calls.at(-1).b; a.equal(c1.mod_type, 'STSC'); a.equal(c1.tno, '25536002322422'); a.equal(c1.rem_mny, undefined); a.ok(signed(c1, c1.tno, 'STSC'));
  } finally { await x.end(); } });
test('결제창에서 취소하거나 이상한 값이 오면 승인을 요청하지 않는다', async () => { const x = await boot(); try {
  const o = await x.make(), ref = (await x.open(o)).fields.ordr_idxx, n = x.calls.length;
  a.match(await x.back(ref, { res_cd: '3001', res_msg: '사용자 결제 취소' }), /마치지 않았습니다/); a.match(await x.back(ref, 'res_cd=9999&res_msg=%C7%D1%B5%B5'), /한도/); // EUC-KR
  for (const [k, v] of [[ref, { enc_data: '' }], ['KN000000-ABCDEF-C00000000', {}], ['x', {}], [o.id, {}]]) a.match(await x.back(k, v), /읽지 못했습니다/); a.equal((await x.f('/pay/back/' + ref)).h.get('location'), '/');
  a.equal(x.calls.length, n); a.equal(x.app.store.get(o.id).status, 'pay'); a.equal((await x.f('/api/mine/pay', { headers: { 'x-order': o.token }, body: { method: 'COIN' } })).s, 502); a.equal((await x.f('/api/mine/pay', { headers: { 'x-order': o.token, origin: 'https://evil.example' }, body: { method: 'CARD' } })).s, 403);
  x.clock.t = o.deadline + 1; a.equal((await x.f('/api/mine/pay', { headers: { 'x-order': o.token }, body: { method: 'CARD' } })).s, 409); a.match(await x.back(ref, {}), /시한/); a.equal(x.calls.length, n);
} finally { await x.end(); } });
test('승인 답을 받지 못하면 두 번 결제하지 못하게 막고 매장이 정한다', async () => { const x = await boot(); try {
  const act = await x.shop(), hold = async () => { x.act.pay = '<html>'; const o = await x.make(), ref = (await x.open(o)).fields.ordr_idxx; a.match(await x.back(ref, {}), /다시 결제하지 마시고/); x.act.pay = null; return { o, ref, h: { 'x-order': o.token } }; };
  const { o, ref, h } = await hold(), n = x.calls.length; const seen = (await x.f('/api/mine', { headers: h })).j; a.equal(seen.checking, true); a.equal(seen.hold, undefined);
  a.match(await x.back(ref, {}), /확인하고 있습니다/); a.equal((await x.f('/api/mine/pay', { headers: h, body: { method: 'CARD' } })).s, 409); a.equal((await x.f('/api/mine/cancel', { headers: h, body: {} })).s, 409); a.equal((await act(o.id, 'decline')).s, 409); a.equal(x.calls.length, n);
  x.clock.t = o.deadline + 1; x.app.core.tick(); a.equal(x.app.store.get(o.id).status, 'pay'); x.clock.t = at('2027-01-13', '08:00');
  a.equal((await act(o.id, 'paidyes', { key: '123' })).s, 400); const done = (await act(o.id, 'paidyes', { key: '2553 6002 3224 22' })).j; a.equal(done.status, 'paid'); a.equal(done.payment.key, '25536002322422'); a.equal(done.payment.method, '카드'); a.equal(done.hold, undefined); a.equal((await act(o.id, 'paidno')).s, 409);
  const z = await hold(); a.equal((await act(z.o.id, 'paidno')).j.status, 'pay'); a.equal(await x.back((await x.open(z.o)).fields.ordr_idxx, {}), `/#${z.o.token}`);
  x.act.pay = { res_cd: '0000', tno: '1', amount: '1' }; const w = await x.make(); a.match(await x.back((await x.open(w)).fields.ordr_idxx, {}), /다시 결제하지 마시고/);
} finally { await x.end(); } });
test('환불이 거절되면 금액을 남겨 두고 매장이 마친다', async () => { const x = await boot(); try {
  const act = await x.shop(), pay = async () => { const o = await x.make(); await x.back((await x.open(o, { method: 'TRANSFER' })).fields.ordr_idxx, {}); return { ...o, h: { 'x-order': o.token } }; };
  const o = await pay(); a.equal(x.calls.at(-1).b.pay_type, 'PABK'); x.clock.t = at('2027-01-13', '13:30'); x.act.cancel = { res_cd: '8133', res_msg: '취소 기한이 지났습니다.' };
  const no = await x.f('/api/mine/cancel', { headers: o.h, body: {} }); a.equal(no.s, 502); a.match(no.j.error, /매장에서 확인/); const c = x.calls.at(-1).b; a.deepEqual([c.mod_type, c.mod_mny, c.rem_mny], ['STPC', '80000', '100000']);
  const s = x.app.store.get(o.id); a.equal(s.status, 'paid'); a.equal(s.owed.amount, 80000); a.match(s.owed.error, /기한/); a.equal((await x.f('/api/mine', { headers: o.h })).j.owed, undefined); const n = x.calls.length;
  a.equal((await x.f('/api/mine/cancel', { headers: o.h, body: {} })).s, 409); a.equal((await act(o.id, 'make')).s, 409); a.equal(x.calls.length, n); a.equal((await act(o.id, 'regive')).s, 402);
  const g = (await act(o.id, 'gaveback')).j; a.equal(g.status, 'cancelled'); a.equal(g.payment.refunded, 80000); a.equal(g.owed, undefined); a.equal(x.calls.length, n + 1); a.equal((await act(o.id, 'gaveback')).s, 409);
  x.clock.t = at('2027-01-13', '08:00'); const p = await pay(); a.equal((await act(p.id, 'refund', { amount: 5000, reason: '한 잔 빠짐' })).s, 402); x.act.cancel = null; const q = (await act(p.id, 'regive')).j; a.equal(q.status, 'paid'); a.equal(q.payment.refunded, 5000);
  await act(p.id, 'refund', { amount: 95000, reason: '나머지' }); const l = x.calls.at(-1).b; a.deepEqual([l.mod_type, l.mod_mny, l.rem_mny], ['STPC', '95000', '95000']); a.equal(x.app.store.get(p.id).status, 'cancelled');
} finally { await x.end(); } });
test('KCP 설정: 한 줄로 붙인 키도 읽고, 틀린 값은 켤 때 알려 준다', () => {
  const k = { site: 'A1B2C', cert: CERT.replaceAll('\n', ' '), key: pair.privateKey.replaceAll('\n', '\\n'), password: 'pass' }, live = createKcp(k); a.equal(live.test, false); a.match(live.about('KN270113-ABCDEF-C00000000', '1', 5000).receipt, /^https:\/\/partner\.kcp\.co\.kr\/bill\/card\?cmd=card_bill&tno=1&order_no=KN270113-ABCDEF-C00000000&trade_mony=5000$/);
  for (const [bad, re] of [[{ site: 'abc' }, /SITE_CODE/], [{ cert: 'x' }, /KCP_CERT/], [{ key: CERT }, /KCP_KEY/], [{ password: 'no' }, /PASSWORD/]]) a.throws(() => createKcp({ ...k, ...bad }), re); });
test('다른 사이트 요청, 큰 요청, 바깥 파일, 남의 주문을 막는다', async () => { const x = await boot(); try {
  a.equal((await x.f('/api/orders', { body: order, headers: { origin: 'https://evil.example' } })).s, 403); a.equal((await x.f('/api/orders', { body: { ...order, memo: 'x'.repeat(30000) } })).s, 413);
  a.equal((await x.f('/..%2fserver.js')).s, 404); a.equal((await x.f('/%2e%2e%2fkcp.js')).s, 404); a.equal((await x.f('/api/mine', { headers: { 'x-order': 'no' } })).s, 404); a.equal((await x.f('/api/mine/demo-pay', { body: {} })).s, 404);
  let last; for (let i = 0; i < 9; i++) last = await x.f('/api/shop/login', { body: { password: 'x' } }); a.equal(last.s, 429);
} finally { await x.end(); } });
test('새 메시지가 바로 전달된다', async () => { const x = await boot(); try {
  const o = (await x.f('/api/ask', { body: { text: '배달되나요?' } })).j, r = await fetch(`${x.base}/api/mine/${o.token}/live`), rd = r.body.getReader(), dec = new TextDecoder(); await rd.read(); x.app.core.shop.say(o.id, '네, 됩니다'); a.match(dec.decode((await rd.read()).value), /네, 됩니다/); await rd.cancel();
} finally { await x.end(); } });
test('설정이 위험하면 켜지지 않는다', () => { for (const e of [{}, { SHOP_PASSWORD: 'short' }, { SHOP_PASSWORD: PW, KCP_KEY: 'x' }, { SHOP_PASSWORD: PW, ...KEYS, KCP_SITE_CODE: 'A1B2C' }, { SHOP_PASSWORD: PW, ...KEYS, KCP_KEY_PASSWORD: 'no' }]) a.throws(() => createApp({ DB_FILE: ':memory:', ...e })); });
test('체험 중에 넣은 KCP 키는 읽어 보기만 하고 결제에 쓰지 않는다', async () => {
  for (const [e, re] of [[{}, /시험용 키를 읽었/], [{ KCP_SITE_CODE: 'A1B2C' }, /실제 결제용 키를 읽었/], [{ KCP_KEY: '' }, /빠진 것/], [{ KCP_KEY_PASSWORD: 'no' }, /KCP_KEY_PASSWORD/], [{ KCP_CERT: 'x' }, /KCP_CERT/]]) {
    const x = await boot({ DEMO: '1', ...e }); try {
      a.match(x.app.ready, re); a.equal((await x.f('/api/config')).j.pay, ''); const o = await x.make(), h = { 'x-order': o.token };
      a.equal((await x.f('/api/mine/pay', { headers: h, body: { method: 'CARD' } })).s, 404); a.equal((await x.f('/api/mine/demo-pay', { headers: h, body: {} })).j.status, 'paid'); a.equal((await x.f('/api/mine/cancel', { headers: h, body: {} })).j.status, 'cancelled'); a.equal(x.calls.length, 0);
    } finally { await x.end(); } } });

test('후기를 쓰면 쿠폰이 저장되고 다음 주문에서 깎인다', async () => { const x = await boot(); try {
  const o = (await x.f('/api/orders', { body: order })).j, h = { 'x-order': o.token }, rv = { stars: 5, text: '시간 맞춰 잘 받았습니다.' }; a.equal((await x.f('/api/mine/review', { headers: h, body: rv })).s, 409);
  await x.app.core.shop.act(o.id, 'approve'); await x.app.core.confirmPayment(o.id, o.total, 'k', async () => ({ method: '카드' })); for (const k of ['make', 'ready', 'done']) await x.app.core.shop.act(o.id, k);
  const r = (await x.f('/api/mine/review', { headers: h, body: rv })).j, code = r.review.coupon.code; a.match(code, /^[A-HJ-NP-Z2-9]{8}$/); a.equal((await x.f('/api/coupon', { body: { code } })).j.amount, 5000); a.equal((await x.f('/api/coupon', { body: { code: 'AAAAAAAA' } })).s, 404);
  const n = (await x.f('/api/orders', { body: { ...order, coupon: code } })).j; a.equal(n.total, o.total - 5000); a.equal((await x.f('/api/orders', { body: { ...order, coupon: code } })).s, 409);
} finally { await x.end(); } });

test('포스 확인은 매장만 볼 수 있고, 연결 전에는 그렇게 알린다', async () => { const x = await boot(); try { a.equal((await x.f('/api/shop/pos')).s, 401); const cookie = (await x.f('/api/shop/login', { body: { password: PW } })).h.get('set-cookie').split(';')[0]; a.deepEqual((await x.f('/api/shop/pos', { headers: { cookie } })).j, { on: false }); } finally { await x.end(); } });

test('체험 모드와 시험 키는 검색에 나오지 않게 한다', async () => { const x = await boot({ DEMO: '1', ...NOKEY }), y = await boot({ KCP_SITE_CODE: 'A1B2C', PUBLIC_URL: 'https://order.example.com' }), z = await boot(); try { for (const s of [x, z]) a.match((await s.f('/api/config')).h.get('x-robots-tag'), /noindex/); a.equal((await y.f('/api/config')).h.get('x-robots-tag'), null); } finally { for (const s of [x, y, z]) await s.end(); } });

test('약관, 개인정보, 환불 화면이 열리고 주문 화면과 숫자가 같다', async () => { const x = await boot(); try {
  for (const p of ['terms', 'privacy', 'refund']) { const r = await fetch(x.base + '/' + p); a.equal(r.status, 200); a.match(r.headers.get('content-type'), /html/); }
  const refund = await (await fetch(x.base + '/refund')).text(); for (const n of ['20%', '30%', '40%', '12만원', '2시간 전', '오후 3시']) a.ok(refund.includes(n), n);
} finally { await x.end(); } });
test('결제하지 않은 주문은 90일, 결제한 주문은 5년 뒤에 지운다', async () => { const x = await boot(), D = 86400000, real = x.clock.t, to = d => { x.clock.t = real + d * D; x.app.tidy(); }; try {
  const put = (id, payment) => x.app.store.save({ id, token: 't' + id, status: 'done', messages: [], payment });
  put('A', null); put('B', { amount: 1, refunded: 0, refunds: [] });
  to(89); a.ok(x.app.store.get('A')); to(91); a.equal(x.app.store.get('A'), undefined); a.ok(x.app.store.get('B'));
  to(4.9 * 365); a.ok(x.app.store.get('B')); to(5.1 * 366); a.equal(x.app.store.get('B'), undefined);
} finally { await x.end(); } });
test('서버를 다시 켜도 매장 로그인이 남고, 비밀번호를 바꾸면 풀린다', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'knit-')), DB_FILE = path.join(dir, 'o.db'), on = async (h, e = {}) => { const x = await boot({ DB_FILE, ...e }); try { return await h(x); } finally { await x.end(); } };
  try {
    const cookie = await on(async x => (await x.f('/api/shop/login', { body: { password: PW } })).h.get('set-cookie').split(';')[0]), list = x => x.f('/api/shop/orders', { headers: { cookie } });
    a.equal((await on(list)).s, 200); a.equal((await on(list, { SHOP_PASSWORD: 'another-password' })).s, 401);
    await on(async x => { x.clock.t += 6 * 86400000; a.match((await list(x)).h.get('set-cookie') || '', /Max-Age=604800/); x.clock.t += 6 * 86400000; a.equal((await list(x)).s, 200); await x.f('/api/shop/logout', { headers: { cookie }, body: {} }); a.equal((await list(x)).s, 401); });
  } finally { rmSync(dir, { recursive: true }); }
});
test('매장 화면은 새 주문이 없어도 바로 연결된다', async () => { const x = await boot(); try {
  const cookie = (await x.f('/api/shop/login', { body: { password: PW } })).h.get('set-cookie').split(';')[0], stop = new AbortController(), r = await fetch(`${x.base}/api/shop/live`, { headers: { cookie }, signal: AbortSignal.any([stop.signal, AbortSignal.timeout(3000)]) }); a.equal(r.status, 200); stop.abort();
} finally { await x.end(); } });
test('카드 한도를 넘으면 KCP에 카드 결제를 요청하지 않는다', async () => { const x = await boot(); try {
  const o = (await x.f('/api/orders', { body: { ...order, date: '2027-01-15', qty: { 'ame-ice-cotton': 201 } } })).j; await x.app.core.shop.act(o.id, 'approve');
  const pay = method => x.f('/api/mine/pay', { headers: { 'x-order': o.token }, body: { method } }), n = x.calls.length;
  const r = await pay('CARD'); a.ok(r.s >= 400 && r.s < 500); a.match(r.j.error, /1,000,000원까지/); a.equal(x.calls.length, n);
  a.equal((await pay('TRANSFER')).s, 200); a.equal(x.calls.at(-1).b.pay_method, 'BANK'); } finally { await x.end(); } });
test('결제 키 없이 열면 매장이 직접 결제받고, 결제 안내는 확정된 손님에게만 보인다', async () => {
  const x = await boot(NOKEY), info = '예시은행 000-000', login = await x.f('/api/shop/login', { body: { password: PW } }), h = { cookie: login.h.get('set-cookie').split(';')[0] };
  const old = (await x.f('/api/config', { headers: h })).j.settings; a.equal((await x.f('/api/shop/settings', { headers: h, body: { ...old, payInfo: info } })).s, 200);
  const c = (await x.f('/api/config')).j; a.equal(c.demo, false); a.equal(c.pay, ''); a.ok(!JSON.stringify(c).includes(info)); a.equal((await x.f('/api/config', { headers: h })).j.settings.payInfo, info);
  const w = (await x.f('/api/orders', { body: order })).j; a.equal(w.payInfo, undefined); const o = await x.make(), me = { 'x-order': o.token }; a.equal((await x.f('/api/mine', { headers: me })).j.payInfo, info);
  a.equal((await x.f('/api/mine/pay', { headers: me, body: { method: 'CARD' } })).s, 404); a.equal((await x.f('/api/mine/demo-pay', { headers: me, body: {} })).s, 404);
  const act = await x.shop(); a.equal((await act(o.id, 'paidself', { method: '계좌 입금' })).j.payment.ref, `direct-${o.id}`); const seen = (await x.f('/api/mine', { headers: me })).j; a.equal(seen.status, 'paid'); a.equal(seen.payInfo, undefined); await x.end(); });
test('앞 주문의 상태만 볼 때는 매장의 답을 읽은 것으로 적지 않는다', async () => {
  const x = await boot(); try {
    const o = await x.make(), h = { 'x-order': o.token }; await (await x.shop())(o.id, 'say', { text: '확인했습니다.' });
    const p = (await x.f('/api/mine/peek', { headers: h })).j; a.equal(p.status, 'pay'); a.ok(p.seenGuest < p.messages.length); a.equal(p.why, undefined); a.ok(x.app.store.get(o.id).seenGuest < p.messages.length);
    const q = (await x.f('/api/orders', { body: order })).j; a.notEqual(q.id, o.id); a.equal((await x.f('/api/mine/peek', { headers: h })).j.status, 'pay'); a.equal((await x.f('/api/mine/peek', { headers: { 'x-order': 'nope' } })).s, 404);
  } finally { await x.end(); }
});
test('KCP가 현금영수증을 이미 발행했으면 매장이 또 발행하지 못한다', async () => { const x = await boot(); try {
  const act = await x.shop(), ok = { res_cd: '0000', tno: '25536002322422', amount: '100000', bank_name: '예시은행' };
  const pay = async (proof, res, form = {}, method = 'TRANSFER') => { const o = (await x.f('/api/orders', { body: { ...order, ...proof } })).j; await act(o.id, 'approve'); x.act.pay = res; await x.back((await x.open(o, { method })).fields.ordr_idxx, form); x.act.pay = null; return x.app.store.get(o.id); };
  const cash = { proof: '현금영수증', cashUse: 'personal', cashNo: '01000000000' };
  for (const proof of [cash, { proof: '필요 없음' }]) { const o = await pay(proof, { ...ok, cash_authno: '123456789', cash_no: '9' }, { cash_yn: 'Y' }); a.deepEqual(o.payment.cash, { no: '123456789' }); a.match(o.messages.at(-1).text, /현금영수증도 발행/); a.equal((await act(o.id, 'proof')).s, 409); }
  const plain = await pay(cash, ok); a.equal(plain.payment.cash, undefined); a.equal((await act(plain.id, 'proof')).j.proofDone, true); a.equal((await act(plain.id, 'proof')).s, 409); // 두 번 눌러도 한 번
  const asked = await pay(cash, ok, { cash_yn: 'Y' }); a.deepEqual(asked.payment.cash, {}); a.equal((await act(asked.id, 'proof')).s, 200); // 신청만 하고 번호가 없으면 확인한 뒤 발행
  const lost = await pay(cash, '<html>'); a.ok(lost.hold); a.deepEqual((await act(lost.id, 'paidyes', { key: '25536002322422' })).j.payment.cash, {});
  const card = await pay(cash, { ...ok, bank_name: '', card_name: '국민카드' }, {}, 'CARD'); a.equal(card.payment.cash, undefined); a.equal((await act(card.id, 'proof')).s, 409);
} finally { await x.end(); } });
test('체험 주문은 체험 중에만 한 번 비우고 설정과 이전 파일은 남긴다', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'empty-')), DB_FILE = path.join(dir, 'orders.db'), run = async (extra, fn) => { const app = createApp({ SHOP_PASSWORD: PW, DB_FILE, DEMO: '1', ...extra }, { now: () => at('2027-01-13', '08:00') }); try { return await fn(app); } finally { await app.close(); } };
  const count = f => { const d = new DatabaseSync(f); try { return d.prepare('SELECT count(*) n FROM orders').get().n; } finally { d.close(); } }, put = async app => { const o = app.core.guest.order(order); await app.core.shop.act(o.id, 'approve'); return o; };
  try {
    await run({}, async app => { await put(app); const o = await put(app); await app.core.confirmPayment(o.id, o.total, `demo-${o.id}`, async () => ({ method: '카드 (체험)' })); a.equal(app.store.get(o.id).status, 'paid'); const d = new DatabaseSync(DB_FILE); d.prepare('INSERT INTO settings VALUES(1,?)').run(JSON.stringify({ payInfo: '남길 설정' })); d.close(); });
    await run({ DEMO: '', EMPTY_TRIAL: 'open' }, app => a.match(app.emptied, /체험용이 아니라서/)); await run({ EMPTY_TRIAL: '../x' }, app => a.match(app.emptied, /비우지 않았습니다/)); a.equal(count(DB_FILE), 2);
    await run({ EMPTY_TRIAL: 'open' }, async app => { a.match(app.emptied, /2건을 비웠습니다/); a.equal(count(DB_FILE), 0); a.equal(count(`${DB_FILE}.before-open`), 2); await put(app); });
    await run({ EMPTY_TRIAL: 'open' }, app => a.match(app.emptied, /이미 비웠습니다/)); a.equal(count(DB_FILE), 1); a.equal(count(`${DB_FILE}.before-open`), 2);
    const d = new DatabaseSync(DB_FILE); a.match(d.prepare('SELECT body FROM settings').get().body, /남길 설정/); d.prepare("UPDATE orders SET body=json_set(body,'$.payment',json('{\"ref\":\"KN-C1\",\"key\":\"25536002322422\"}'))").run(); d.close();
    await run({ EMPTY_TRIAL: 'again' }, app => a.match(app.emptied, /실제 결제로 보이는 주문이 1건/)); a.equal(count(DB_FILE), 1);
  } finally { rmSync(dir, { recursive: true, force: true }); } });
