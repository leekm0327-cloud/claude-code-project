import test from 'node:test';
import { strict as a } from 'node:assert';
import { generateKeyPairSync, sign } from 'node:crypto';
import { createApp } from '../server.js';
import { createHq, totals } from '../hq.js';
import { at } from '../public/shared/rules.js';

const T = at('2027-01-13', '08:00'), pair = () => generateKeyPairSync('ed25519'), jwk = k => k.publicKey.export({ format: 'jwk' });
const seal = (k, t, site = 'group-order') => sign(null, Buffer.from(`${site}\n${t}`), k.privateKey).toString('base64url');

test('본사가 서명한 새 요청만 받고, 본사 열쇠가 바뀌면 다시 받아 온다', async () => {
  let k = pair(), t = T, n = 0, up = true; const other = pair();
  const ok = createHq({ url: 'https://hq.test/key', now: () => t, get: async () => { n++; if (!up) throw new Error('down'); return Response.json(jwk(k)); } });
  a.equal(await ok(undefined, undefined), false); a.equal(await ok(String(t), 'x'), false); a.equal(await ok(String(t - 61000), seal(k, t - 61000)), false); a.equal(n, 0);
  a.equal(await ok(String(t), seal(k, t)), true); a.equal(await ok(String(t), seal(k, t)), true); a.equal(n, 1);
  a.equal(await ok(String(t), seal(other, t)), false); a.equal(await ok(String(t), seal(k, t, 'partner')), false); a.equal(await ok(String(t + 1), seal(k, t)), false); a.equal(n, 1);
  k = other; t += 11000; a.equal(await ok(String(t), seal(k, t)), true); a.equal(n, 2);
  up = false; k = pair(); t += 11000; a.equal(await ok(String(t), seal(k, t)), false); up = true; t += 11000; a.equal(await ok(String(t), seal(k, t)), true);
});
test('최근 7일의 건수와 금액만 센다', () => {
  const o = (status, date, total, x = {}) => ({ status, orderedAt: at(date, '00:10'), total, ...x });
  a.deepEqual(totals([o('review', '2027-01-07', 1000), o('done', '2027-01-13', 2000, { payment: { refunded: 500 } }), o('done', '2027-01-06', 4000), o('cancelled', '2027-01-12', 8000, { gone: { at: 1 } }), o('expired', '2027-01-12', 16000), { status: 'inquiry', createdAt: T }], T), { count: 2, amount: 2500, wait: 2 });
});
test('합계 주소는 서명 없이는 막고, 손님 정보를 보내지 않고, 체험 중에는 0건이다', async () => {
  const k = pair(), get = globalThis.fetch, order = { way: 'pickup', date: '2027-01-13', time: '15:00', qty: { 'ame-ice-cotton': 20 }, name: '홍길동', phone: '01000000000', proof: '카드 영수증' };
  globalThis.fetch = (u, x) => String(u) === 'https://hq.test/key' ? Promise.resolve(Response.json(jwk(k))) : get(u, x);
  try { for (const DEMO of ['', '1']) {
    const app = createApp({ SHOP_PASSWORD: 'only-for-this-test', DB_FILE: ':memory:', HQ_KEY_URL: 'https://hq.test/key', DEMO }, { now: () => T }); await new Promise(r => app.server.listen(0, r));
    const base = `http://localhost:${app.server.address().port}/api/`;
    try {
      const made = await get(base + 'orders', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(order) }); a.equal(made.status, 200); const { total } = await made.json();
      a.equal((await get(base + 'totals')).status, 403);
      const r = await get(base + 'totals', { headers: { 'x-hq-time': String(T), 'x-hq-sign': seal(k, T) } }); a.equal(r.status, 200);
      a.deepEqual(await r.json(), DEMO ? { demo: true, count: 0, amount: 0, wait: 0 } : { demo: false, count: 1, amount: total, wait: 1 });
    } finally { await app.close(); }
  } } finally { globalThis.fetch = get; }
});
