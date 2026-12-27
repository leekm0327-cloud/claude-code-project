import test from 'node:test';
import http from 'node:http';
import { strict as a } from 'node:assert';
import { createApp } from '../server.js';
import { at } from '../public/shared/rules.js';

const PW = 'only-for-this-test';
async function boot(extra = {}) {
  // 결제사 흉내: 실제 주소로는 아무것도 보내지 않습니다.
  const calls = [], paid = new Map();
  const fake = http.createServer(async (q, s) => {
    let b = ''; for await (const c of q) b += c; b = b && JSON.parse(b); calls.push({ url: q.url, b, once: q.headers['idempotency-key'], auth: q.headers.authorization });
    const out = (c, j) => { s.writeHead(c, { 'content-type': 'application/json' }); s.end(JSON.stringify(j)); };
    if (q.url.endsWith('/confirm')) { if (b.paymentKey === 'bad') return out(400, { code: 'REJECT', message: '한도를 넘었습니다.' }); const p = { paymentKey: b.paymentKey, orderId: b.orderId, status: 'DONE', totalAmount: b.amount, method: '카드', receipt: { url: 'https://example.com/r' } }; paid.set(b.paymentKey, p); return out(200, p); }
    if (q.url.endsWith('/cancel')) return out(200, {});
    const p = paid.get(q.url.split('/').pop()); p ? out(200, p) : out(404, { message: '없음' });
  });
  await new Promise(r => fake.listen(0, r));
  const env = { SHOP_PASSWORD: PW, DB_FILE: ':memory:', TOSS_CLIENT_KEY: 'test_ck_x', TOSS_SECRET_KEY: 'test_sk_x', TOSS_API: `http://localhost:${fake.address().port}`, ...extra };
  const clock = { t: at('2027-01-13', '08:00') }, app = createApp(env, { now: () => clock.t }); await new Promise(r => app.server.listen(0, r));
  const base = `http://localhost:${app.server.address().port}`;
  const f = async (p, o = {}) => { const r = await fetch(base + p, { redirect: 'manual', ...o, body: o.body && JSON.stringify(o.body), method: o.body ? 'POST' : 'GET', headers: { ...(o.body && { 'content-type': 'application/json' }), ...o.headers } }); return { s: r.status, h: r.headers, j: await r.json().catch(() => null) }; };
  return { f, base, clock, calls, paid, app, end: async () => { await app.close(); fake.closeAllConnections(); fake.close(); } };
}
const order = { way: 'pickup', date: '2027-01-13', time: '15:00', qty: { 'ame-ice-cotton': 20 }, name: '홍길동', phone: '01000000000', proof: '카드 영수증' };

test('주문, 결제, 매장 처리, 환불까지', async () => {
  const x = await boot(); try {
    const o = (await x.f('/api/orders', { body: order })).j; a.equal(o.status, 'pay');
    let r = await x.f(`/pay/success?paymentKey=k1&orderId=${o.id}&amount=100`); a.match(decodeURIComponent(r.h.get('location')), /금액/); a.equal(x.calls.length, 0);
    r = await x.f(`/pay/success?paymentKey=bad&orderId=${o.id}&amount=${o.total}`); a.match(decodeURIComponent(r.h.get('location')), /한도/); a.ok(!r.h.get('location').includes(o.token));
    r = await x.f(`/pay/success?paymentKey=k1&orderId=${o.id}&amount=${o.total}`); a.equal(r.h.get('location'), `/#${o.token}`);
    a.equal(Buffer.from(x.calls.at(-1).auth.slice(6), 'base64').toString(), 'test_sk_x:'); a.ok(x.calls.at(-1).once);
    const n = x.calls.length; await x.f(`/pay/success?paymentKey=k1&orderId=${o.id}&amount=${o.total}`); a.equal(x.calls.length, n);
    const mine = (await x.f('/api/mine', { headers: { 'x-order': o.token } })).j; a.equal(mine.status, 'paid'); a.equal(mine.payment.key, undefined);
    a.equal((await x.f('/api/shop/orders')).s, 401); a.equal((await x.f('/api/shop/login', { body: { password: 'x' } })).s, 401);
    const c = (await x.f('/api/shop/login', { body: { password: PW } })).h.get('set-cookie'); a.match(c, /HttpOnly; SameSite=Strict/);
    const h = { cookie: c.split(';')[0] }; a.equal((await x.f('/api/shop/orders', { headers: h })).j.length, 1);
    a.equal((await x.f(`/api/shop/orders/${o.id}`, { headers: h, body: { action: 'make' } })).j.status, 'making');
    const z = await x.f('/api/mine/cancel', { headers: { 'x-order': o.token }, body: {} }); a.equal(z.j.status, 'cancelled'); a.equal(x.calls.at(-1).b.cancelAmount, 100000);
  } finally { await x.end(); } });
test('결제 알림은 결제사에 다시 확인한 것만 반영', async () => { const x = await boot(); try {
  const o = (await x.f('/api/orders', { body: order })).j; a.equal((await x.f('/api/webhook', { body: { data: { paymentKey: 'fake', orderId: o.id, status: 'DONE' } } })).s, 402); a.equal(x.app.store.get(o.id).status, 'pay');
  x.paid.set('real', { paymentKey: 'real', orderId: o.id, status: 'DONE', totalAmount: o.total, method: '카드' }); await x.f('/api/webhook', { body: { data: { paymentKey: 'real' } } }); a.equal(x.app.store.get(o.id).status, 'paid');
} finally { await x.end(); } });
test('다른 사이트 요청, 큰 요청, 바깥 파일, 남의 주문을 막는다', async () => { const x = await boot(); try {
  a.equal((await x.f('/api/orders', { body: order, headers: { origin: 'https://evil.example' } })).s, 403); a.equal((await x.f('/api/orders', { body: { ...order, memo: 'x'.repeat(30000) } })).s, 413);
  a.equal((await x.f('/..%2fserver.js')).s, 404); a.equal((await x.f('/%2e%2e%2ftoss.js')).s, 404); a.equal((await x.f('/api/mine', { headers: { 'x-order': 'no' } })).s, 404); a.equal((await x.f('/api/mine/demo-pay', { body: {} })).s, 404);
  let last; for (let i = 0; i < 9; i++) last = await x.f('/api/shop/login', { body: { password: 'x' } }); a.equal(last.s, 429);
} finally { await x.end(); } });
test('새 메시지가 바로 전달된다', async () => { const x = await boot(); try {
  const o = (await x.f('/api/ask', { body: { text: '배달되나요?' } })).j, r = await fetch(`${x.base}/api/mine/${o.token}/live`), rd = r.body.getReader(), dec = new TextDecoder(); await rd.read(); x.app.core.shop.say(o.id, '네, 됩니다'); a.match(dec.decode((await rd.read()).value), /네, 됩니다/); await rd.cancel();
} finally { await x.end(); } });
test('설정이 위험하면 켜지지 않는다', () => { for (const e of [{}, { SHOP_PASSWORD: 'short' }, { SHOP_PASSWORD: PW, TOSS_SECRET_KEY: 'x' }, { SHOP_PASSWORD: PW, TOSS_CLIENT_KEY: 'live_ck', TOSS_SECRET_KEY: 'test_sk' }, { SHOP_PASSWORD: PW, DEMO: '1', TOSS_CLIENT_KEY: 'test_ck', TOSS_SECRET_KEY: 'test_sk' }]) a.throws(() => createApp({ DB_FILE: ':memory:', ...e })); });

test('후기를 쓰면 쿠폰이 저장되고 다음 주문에서 깎인다', async () => { const x = await boot(); try {
  const o = (await x.f('/api/orders', { body: order })).j, h = { 'x-order': o.token }, rv = { stars: 5, text: '시간 맞춰 잘 받았습니다.' }; a.equal((await x.f('/api/mine/review', { headers: h, body: rv })).s, 409);
  await x.app.core.confirmPayment(o.id, o.total, 'k', async () => ({ method: '카드' })); for (const k of ['make', 'ready', 'done']) await x.app.core.shop.act(o.id, k);
  const r = (await x.f('/api/mine/review', { headers: h, body: rv })).j, code = r.review.coupon.code; a.match(code, /^[A-HJ-NP-Z2-9]{8}$/); a.equal((await x.f('/api/coupon', { body: { code } })).j.amount, 5000); a.equal((await x.f('/api/coupon', { body: { code: 'AAAAAAAA' } })).s, 404);
  const n = (await x.f('/api/orders', { body: { ...order, coupon: code } })).j; a.equal(n.total, o.total - 5000); a.equal((await x.f('/api/orders', { body: { ...order, coupon: code } })).s, 409);
} finally { await x.end(); } });

test('포스 확인은 매장만 볼 수 있고, 연결 전에는 그렇게 알린다', async () => { const x = await boot(); try { a.equal((await x.f('/api/shop/pos')).s, 401); const cookie = (await x.f('/api/shop/login', { body: { password: PW } })).h.get('set-cookie').split(';')[0]; a.deepEqual((await x.f('/api/shop/pos', { headers: { cookie } })).j, { on: false }); } finally { await x.end(); } });

test('체험 모드와 시험 키는 검색에 나오지 않게 한다', async () => { const x = await boot({ DEMO: '1', TOSS_CLIENT_KEY: '', TOSS_SECRET_KEY: '' }), y = await boot({ TOSS_CLIENT_KEY: 'live_ck_x', TOSS_SECRET_KEY: 'live_sk_x' }), z = await boot(); try { for (const s of [x, z]) a.match((await s.f('/api/config')).h.get('x-robots-tag'), /noindex/); a.equal((await y.f('/api/config')).h.get('x-robots-tag'), null); } finally { for (const s of [x, y, z]) await s.end(); } });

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
