import test from 'node:test';
import { strict as a } from 'node:assert';
import { createCore, FAQ } from '../public/shared/core.js';
import { at, RULES } from '../public/shared/rules.js';

const WED = '2027-01-13', TUE = '2027-01-12';
function setup(clock = at(WED, '08:00')) {
  const m = new Map(), refunds = [], env = { t: clock, fail: false }; let n = 0;
  const store = { get: i => structuredClone(m.get(i)), byToken: t => structuredClone([...m.values()].find(o => o.token === t)), save: o => m.set(o.id, structuredClone(o)), all: () => [...m.values()].map(o => structuredClone(o)) };
  const pay = { refund: async (o, amount) => { await 0; if (env.fail) throw new Error('은행 오류'); refunds.push(amount); } };
  const core = createCore({ store, pay, now: () => env.t, newId: () => `id${++n}`, newToken: () => `tok${n}` });
  const input = (x = {}) => ({ way: 'pickup', date: WED, time: '15:00', qty: { 'ame-ice': 20 }, name: '홍길동', phone: '010-0000-0000', proof: '카드 영수증', ...x });
  const paid = async x => { const o = core.guest.order(input(x)); return core.confirmPayment(o.id, o.total, 'k' + o.id, async () => ({ method: '카드' })); };
  return { core, env, refunds, input, paid, store };
}
const rej = (p, re) => a.rejects(async () => p(), re);

test('평범한 픽업은 바로 결제로 간다', () => { const { core, input } = setup(); const o = core.guest.order(input()); a.equal(o.status, 'pay'); a.equal(o.total, 100000); });
test('손님이 보낸 가격은 쓰지 않는다', () => { const { core, input } = setup(); a.equal(core.guest.order(input({ total: 1, lines: [{ price: 1, qty: 1 }], qty: { 'ame-ice': 20, 'x': 5, 'lat-hot': -3 } })).total, 100000); });
test('배달, 바쁜 시간, 100잔 초과, 같은 시간 몰림은 사람이 확인', () => {
  const { core, input } = setup(at(TUE, '09:00')); const why = x => core.guest.order(input(x)).why.join();
  a.match(why({ way: 'delivery', addr: '서울스퀘어', qty: { 'ame-ice': 24 } }), /배달/); a.match(why({ time: '12:30', qty: { 'ame-ice': 5 } }), /바쁜/);
  a.match(why({ time: '17:00', qty: { 'ame-ice': 101 } }), /100잔/); core.guest.order(input({ time: '10:00', qty: { 'ame-ice': 40 } })); a.match(why({ time: '10:30', qty: { 'ame-ice': 21 } }), /같은 시간/); });
test('잘못된 입력은 거절', () => { const { core, input } = setup(); for (const x of [{ name: '' }, { phone: '12' }, { date: 'x' }, { time: '15:10' }, { qty: {} }, { way: 'drone' }, { proof: '세금계산서', bizNo: '1' }, { memo: 'ㄱ'.repeat(301) }]) a.throws(() => core.guest.order(input(x))); });
test('금액이 다르면 승인 요청도 하지 않는다', async () => { const { core, input } = setup(); const o = core.guest.order(input()); let called = 0; await rej(() => core.confirmPayment(o.id, 100, 'k', async () => { called++; }), /금액/); a.equal(called, 0); });
test('시한이 지나면 승인하지 않는다', async () => { const { core, input, env } = setup(); const o = core.guest.order(input()); env.t = at(WED, '12:01'); await rej(() => core.confirmPayment(o.id, o.total, 'k', async () => ({})), /시한/); });
test('같은 결제가 두 번 와도 한 번만 승인', async () => { const { core, input } = setup(); const o = core.guest.order(input()); let c = 0; const f = () => core.confirmPayment(o.id, o.total, 'k', async () => { c++; await new Promise(r => setTimeout(r, 5)); return { method: '카드' }; }); await Promise.all([f(), f()]); a.equal(c, 1); });
test('승인이 실패하면 확정되지 않는다', async () => { const { core, input, store } = setup(); const o = core.guest.order(input()); await rej(() => core.confirmPayment(o.id, o.total, 'k', async () => { throw new Error('한도 초과'); }), /한도/); a.equal(store.get(o.id).status, 'pay'); });
for (const [name, time, qty, refund] of [['2시간 전 정각은 전액', '13:00', { 'ame-ice': 20 }, 100000], ['그 뒤는 20%', '13:01', { 'ame-ice': 20 }, 80000], ['1시간 전 정각까지 20%', '14:00', { 'ame-ice': 20 }, 80000], ['1시간 안은 30%', '14:01', { 'ame-ice': 20 }, 70000]])
  test(`음료 취소: ${name}`, async () => { const s = setup(); const o = await s.paid({ qty }); s.env.t = at(WED, time); await s.core.guest.cancel(o.token); a.deepEqual(s.refunds, [refund]); });
test('디저트 취소: 전날 15시까지 전액, 뒤로는 20%', async () => { for (const [t, r] of [['15:00', 64000 - 0], ['15:01', 51200]]) { const s = setup(at(TUE, '09:00')); const o = await s.paid({ qty: { fpl: 20 } }); s.env.t = at(TUE, t); await s.core.guest.cancel(o.token); a.deepEqual(s.refunds, [r]); } });
test('취소를 두 번 눌러도 환불은 한 번', async () => { const s = setup(); const o = await s.paid(); const r = await Promise.allSettled([s.core.guest.cancel(o.token), s.core.guest.cancel(o.token)]); a.deepEqual(s.refunds, [100000]); a.equal(r[1].status, 'rejected'); });
test('환불이 실패하면 주문은 그대로', async () => { const s = setup(); const o = await s.paid(); s.env.fail = true; await rej(() => s.core.guest.cancel(o.token), /은행/); a.equal(s.store.get(o.id).status, 'paid'); a.equal(s.store.get(o.id).payment.refunded, 0); });
test('일부 환불 뒤 취소해도 낸 돈보다 많이 돌려주지 않는다', async () => { const s = setup(); const o = await s.paid(); await s.core.shop.act(o.id, 'refund', { amount: 30000, reason: '두 잔 빠짐' }); await s.core.guest.cancel(o.token); a.equal(s.refunds.reduce((x, y) => x + y), 100000); await rej(() => s.core.shop.act(o.id, 'refund', { amount: 1, reason: 'x' })); });
test('노쇼: 음료는 30분 뒤, 디저트는 영업이 끝난 뒤, 40%', async () => {
  let s = setup(); let o = await s.paid(); await s.core.shop.act(o.id, 'ready'); s.env.t = at(WED, '15:29'); await rej(() => s.core.shop.act(o.id, 'noshow'), /기다려/); s.env.t = at(WED, '15:30'); await s.core.shop.act(o.id, 'noshow'); a.deepEqual(s.refunds, [60000]);
  s = setup(at(TUE, '09:00')); o = await s.paid({ qty: { fpl: 10 } }); await s.core.shop.act(o.id, 'ready'); s.env.t = at(WED, '19:59'); await rej(() => s.core.shop.act(o.id, 'noshow')); s.env.t = at(WED, '20:00'); await s.core.shop.act(o.id, 'noshow'); a.deepEqual(s.refunds, [19200]); });
test('순서를 건너뛸 수 없다', async () => { const s = setup(); const o = s.core.guest.order(s.input()); await rej(() => s.core.shop.act(o.id, 'make'), /결제 대기/); await rej(() => s.core.shop.act(o.id, 'done')); });
test('배달 전체 흐름', async () => { const s = setup(); const o = s.core.guest.order(s.input({ way: 'delivery', addr: '서울스퀘어 3층', qty: { 'ame-ice': 30 } })); a.equal(o.status, 'review'); await s.core.shop.act(o.id, 'approve'); await s.core.confirmPayment(o.id, o.total, 'k', async () => ({ method: '카드' })); for (const x of ['make', 'ready', 'out', 'done']) await s.core.shop.act(o.id, x); a.equal(s.store.get(o.id).status, 'done'); });
test('시한이 지난 주문은 자동으로 정리, 늦은 손님은 한 번만 알림', async () => { const s = setup(); const o = s.core.guest.order(s.input()), p = await s.paid({ time: '16:00' }); s.env.t = at(WED, '12:01'); s.core.tick(); a.equal(s.store.get(o.id).status, 'expired'); await s.core.shop.act(p.id, 'ready'); s.env.t = at(WED, '16:10'); s.core.tick(); s.core.tick(); a.equal(s.store.get(p.id).messages.filter(m => /보관합니다/.test(m.text)).length, 1); });
test('문의가 주문으로 이어져도 대화가 남는다', () => { const s = setup(); const q = s.core.guest.ask(null, '배달되나요?'); a.equal(q.messages[1].text, FAQ['배달되나요?']); const o = s.core.guest.order(s.input({ token: q.token })); a.equal(o.id, q.id); a.equal(o.messages.length, 3); });
test('손님에게 결제 키와 내부 메모를 보내지 않는다', async () => { const s = setup(); const g = s.core.forGuest(await s.paid()); a.equal(g.payment.key, undefined); a.equal(g.why, undefined); });

test('결제 알림: 놓친 승인을 살리고, 이미 취소된 주문이면 돌려준다', async () => {
  const s = setup(), o = s.core.guest.order(s.input()), p = { status: 'DONE', amount: o.total, key: 'k', method: '카드', refunded: 0 };
  s.env.t = at(WED, '12:01'); s.core.tick(); await s.core.sync(o.id, p); a.equal(s.store.get(o.id).status, 'paid'); await s.core.sync(o.id, p); a.deepEqual(s.refunds, []);
  await s.core.sync(o.id, { ...p, status: 'PARTIAL_CANCELED', refunded: 5000 }); a.equal(s.store.get(o.id).payment.refunded, 5000);
  const c = s.core.guest.order(s.input({ time: '17:00' })); await s.core.guest.cancel(c.token); await s.core.sync(c.id, { ...p, key: 'k2' }); a.deepEqual(s.refunds, [100000]); a.equal(s.store.get(c.id).status, 'cancelled'); });
