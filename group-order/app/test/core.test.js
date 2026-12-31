import test from 'node:test';
import { strict as a } from 'node:assert';
import { byHand, createCore, FAQ } from '../public/shared/core.js';
import { tidySettings, settingsProblem, DEFAULTS, toLines, MENU } from '../public/shared/menu.js';
import { at, money, phoneOk, RULES } from '../public/shared/rules.js';

const CLOSED = RULES.transferMax; RULES.transferMax = 2000000; // 닫아 둔 결제창 계좌이체도 다시 열 때를 위해 계속 시험합니다.
const WED = '2027-01-13', TUE = '2027-01-12';
function setup(clock = at(WED, '08:00'), more = {}) {
  const m = new Map(), refunds = [], env = { t: clock, fail: false }; let n = 0;
  const store = { get: i => structuredClone(m.get(i)), byToken: t => structuredClone([...m.values()].find(o => o.token === t)), byCoupon: c => structuredClone([...m.values()].find(o => o.review?.coupon?.code === c)), save: o => m.set(o.id, structuredClone(o)), all: () => [...m.values()].map(o => structuredClone(o)) };
  const pay = { off: more.off, refund: async (o, amount) => { await 0; if (env.fail) throw new Error('은행 오류'); refunds.push(amount); } };
  const core = createCore({ ...more, store, pay, now: () => env.t, newId: () => `id${++n}`, newToken: () => `tok${n}`, newCode: () => `CODE${++n}` });
  const input = (x = {}) => ({ way: 'pickup', date: WED, time: '15:00', qty: { 'ame-ice-cotton': 20 }, name: '홍길동', phone: '010-0000-0000', proof: '카드 영수증', ...x });
  const ok = async x => core.shop.act(core.guest.order(input(x)).id, 'approve'); // 접수하고 매장이 확정까지
  const paid = async x => { const o = await ok(x); return core.confirmPayment(o.id, o.total, 'k' + o.id, async () => ({ method: '카드' })); };
  return { core, env, refunds, input, ok, paid, store, pay };
}
const rej = (p, re) => a.rejects(async () => p(), re);

test('작은 픽업도 매장이 확정한 뒤에만 결제할 수 있다', async () => { const { core, input } = setup(); const o = core.guest.order(input()); a.equal(o.status, 'review'); a.deepEqual(o.why, []); a.equal(o.total, 100000); a.throws(() => core.guest.toPay(o.token), /주문 확인 중/); let c = 0; await rej(() => core.confirmPayment(o.id, o.total, 'k', async () => { c++; }), /주문 확인 중/); a.equal(c, 0);
  const p = await core.shop.act(o.id, 'approve'); a.equal(p.status, 'pay'); a.match(p.messages.at(-1).text, /확정되었습니다.*결제해 주세요/); a.equal(core.guest.toPay(o.token).id, o.id); });
test('늦게 확정해도 결제할 시간을 한 시간 드리고, 받기 한 시간 전은 넘기지 않는다', async () => { const s = setup(); for (const [t, d] of [['08:00', '12:00'], ['11:50', '12:50'], ['13:30', '14:00']]) { s.env.t = at(WED, '08:00'); const o = s.core.guest.order(s.input()); s.env.t = at(WED, t); a.equal((await s.core.shop.act(o.id, 'approve')).deadline, at(WED, d)); } });
test('매장이 확인하지 못한 주문은 받기 한 시간 전에 닫는다', () => { const s = setup(), o = s.core.guest.order(s.input()); s.env.t = at(WED, '14:00'); s.core.tick(); a.equal(s.store.get(o.id).status, 'review'); s.env.t++; s.core.tick(); a.equal(s.store.get(o.id).status, 'cancelled'); a.match(s.store.get(o.id).messages.at(-1).text, /전화해/); });
test('손님이 보낸 가격은 쓰지 않는다', () => { const { core, input } = setup(); a.equal(core.guest.order(input({ total: 1, lines: [{ price: 1, qty: 1 }], qty: { 'ame-ice-cotton': 20, 'x': 5, 'lat-hot-cotton': -3 } })).total, 100000); });
test('배달, 바쁜 시간, 100잔 초과, 같은 시간 몰림은 사람이 확인', () => {
  const { core, input } = setup(at(TUE, '09:00')); const why = x => core.guest.order(input(x)).why.join();
  a.match(why({ way: 'delivery', addr: '서울스퀘어', qty: { 'ame-ice-cotton': 24 } }), /배달/); a.match(why({ time: '12:30', qty: { 'ame-ice-cotton': 5 } }), /바쁜/);
  a.match(why({ time: '17:00', qty: { 'ame-ice-cotton': 101 } }), /100잔/); core.guest.order(input({ time: '10:00', qty: { 'ame-ice-cotton': 40 } })); a.match(why({ time: '10:30', qty: { 'ame-ice-cotton': 21 } }), /같은 시간/); });
test('잘못된 입력은 거절', () => { const { core, input } = setup(); for (const x of [{ name: '' }, { phone: '12' }, { date: 'x' }, { time: '15:05' }, { qty: {} }, { way: 'drone' }, { proof: '세금계산서', bizNo: '1' }, { memo: 'ㄱ'.repeat(301) }]) a.throws(() => core.guest.order(input(x))); });
test('증빙마다 필요한 것만 받는다', () => {
  const { core, input } = setup(), send = x => core.guest.order(input(x)), tax = { proof: '세금계산서', bizNo: '714-21-01743', bizName: '예시 회사', bizCeo: '예시 대표', bizEmail: 'sample@example.com' };
  a.equal(send({ bizNo: '1', cashNo: '1' }).cash, null); a.deepEqual(send({ proof: '현금영수증', cashUse: 'personal', cashNo: '010-0000-0000', bizNo: '1' }).cash, { use: 'personal', no: '01000000000' });
  a.deepEqual(send({ proof: '현금영수증', cashUse: 'business', bizNo: '714-21-01743' }).cash, { use: 'business', no: '7142101743' }); a.deepEqual(send(tax).biz, { no: '7142101743', company: '예시 회사', ceo: '예시 대표', email: 'sample@example.com' });
  for (const x of [{ proof: '현금영수증' }, { proof: '현금영수증', cashUse: 'personal', cashNo: '010' }, { proof: '현금영수증', cashUse: 'business', bizNo: '7142101744' }, { ...tax, bizNo: '7142101744' }, { ...tax, bizName: '' }, { ...tax, bizCeo: ' ' }, { ...tax, bizEmail: 'x' }]) a.throws(() => send(x));
});
test('카드로 결제하면 따로 발행하지 않는다', () => { for (const [proof, method, want] of [['세금계산서', '계좌이체 (예시은행)', true], ['세금계산서', '카드 (예시카드)', false], ['현금영수증', undefined, true], ['카드 영수증', '계좌이체', false]]) a.equal(byHand({ proof, payment: method && { method } }), want); });
test('금액이 다르면 승인 요청도 하지 않는다', async () => { const { core, ok } = setup(); const o = await ok(); let called = 0; await rej(() => core.confirmPayment(o.id, 100, 'k', async () => { called++; }), /금액/); a.equal(called, 0); });
test('시한이 지나면 승인하지 않는다', async () => { const { core, ok, env } = setup(); const o = await ok(); env.t = at(WED, '12:01'); await rej(() => core.confirmPayment(o.id, o.total, 'k', async () => ({})), /시한/); });
test('같은 결제가 두 번 와도 한 번만 승인', async () => { const { core, ok } = setup(); const o = await ok(); let c = 0; const f = () => core.confirmPayment(o.id, o.total, 'k', async () => { c++; await new Promise(r => setTimeout(r, 5)); return { method: '카드' }; }); await Promise.all([f(), f()]); a.equal(c, 1); });
test('승인이 실패하면 확정되지 않는다', async () => { const { core, ok, store } = setup(); const o = await ok(); await rej(() => core.confirmPayment(o.id, o.total, 'k', async () => { throw new Error('한도 초과'); }), /한도/); a.equal(store.get(o.id).status, 'pay'); });
for (const [name, time, qty, refund] of [['2시간 전 정각은 전액', '13:00', { 'ame-ice-cotton': 20 }, 100000], ['그 뒤는 20%', '13:01', { 'ame-ice-cotton': 20 }, 80000], ['1시간 전 정각까지 20%', '14:00', { 'ame-ice-cotton': 20 }, 80000], ['1시간 안은 30%', '14:01', { 'ame-ice-cotton': 20 }, 70000]])
  test(`음료 취소: ${name}`, async () => { const s = setup(); const o = await s.paid({ qty }); s.env.t = at(WED, time); await s.core.guest.cancel(o.token); a.deepEqual(s.refunds, [refund]); });
test('디저트 취소: 전날 15시까지 전액, 뒤로는 20%', async () => { for (const [t, r] of [['15:00', 64000 - 0], ['15:01', 51200]]) { const s = setup(at(TUE, '09:00')); const o = await s.paid({ qty: { fpl: 20 } }); s.env.t = at(TUE, t); await s.core.guest.cancel(o.token); a.deepEqual(s.refunds, [r]); } });
test('취소를 두 번 눌러도 환불은 한 번', async () => { const s = setup(); const o = await s.paid(); const r = await Promise.allSettled([s.core.guest.cancel(o.token), s.core.guest.cancel(o.token)]); a.deepEqual(s.refunds, [100000]); a.equal(r[1].status, 'rejected'); });
test('환불이 실패하면 주문은 그대로', async () => { const s = setup(); const o = await s.paid(); s.env.fail = true; await rej(() => s.core.guest.cancel(o.token), /매장에서 확인/); a.equal(s.store.get(o.id).owed.error, '은행 오류'); a.equal(s.store.get(o.id).status, 'paid'); a.equal(s.store.get(o.id).payment.refunded, 0); });
test('일부 환불 뒤 취소해도 낸 돈보다 많이 돌려주지 않는다', async () => { const s = setup(); const o = await s.paid(); await s.core.shop.act(o.id, 'refund', { amount: 30000, reason: '두 잔 빠짐' }); await s.core.guest.cancel(o.token); a.equal(s.refunds.reduce((x, y) => x + y), 100000); await rej(() => s.core.shop.act(o.id, 'refund', { amount: 1, reason: 'x' })); });
test('노쇼: 음료는 30분 뒤, 디저트는 영업이 끝난 뒤, 40%', async () => {
  let s = setup(); let o = await s.paid(); await s.core.shop.act(o.id, 'ready'); s.env.t = at(WED, '15:29'); await rej(() => s.core.shop.act(o.id, 'noshow'), /기다려/); s.env.t = at(WED, '15:30'); await s.core.shop.act(o.id, 'noshow'); a.deepEqual(s.refunds, [60000]);
  s = setup(at(TUE, '09:00')); o = await s.paid({ qty: { fpl: 10 } }); await s.core.shop.act(o.id, 'ready'); s.env.t = at(WED, '19:59'); await rej(() => s.core.shop.act(o.id, 'noshow')); s.env.t = at(WED, '20:00'); await s.core.shop.act(o.id, 'noshow'); a.deepEqual(s.refunds, [19200]); });
test('순서를 건너뛸 수 없다', async () => { const s = setup(); const o = await s.ok(); await rej(() => s.core.shop.act(o.id, 'make'), /결제 대기/); await rej(() => s.core.shop.act(o.id, 'done')); });
test('배달 전체 흐름', async () => { const s = setup(); const o = s.core.guest.order(s.input({ way: 'delivery', addr: '서울스퀘어 3층', qty: { 'ame-ice-cotton': 30 } })); a.equal(o.status, 'review'); await s.core.shop.act(o.id, 'approve'); await s.core.confirmPayment(o.id, o.total, 'k', async () => ({ method: '카드' })); for (const x of ['make', 'ready', 'out', 'done']) await s.core.shop.act(o.id, x); a.equal(s.store.get(o.id).status, 'done'); });
test('시한이 지난 주문은 자동으로 정리, 늦은 손님은 한 번만 알림', async () => { const s = setup(); const o = await s.ok(), p = await s.paid({ time: '16:00' }); s.env.t = at(WED, '12:01'); s.core.tick(); a.equal(s.store.get(o.id).status, 'expired'); await s.core.shop.act(p.id, 'ready'); s.env.t = at(WED, '16:10'); s.core.tick(); s.core.tick(); a.equal(s.store.get(p.id).messages.filter(m => /보관합니다/.test(m.text)).length, 1); });
test('문의가 주문으로 이어져도 대화가 남는다', () => { const s = setup(); const q = s.core.guest.ask(null, '배달되나요?'); a.equal(q.messages[1].text, FAQ['배달되나요?']); const o = s.core.guest.order(s.input({ token: q.token })); a.equal(o.id, q.id); a.equal(o.messages.length, 3); });
test('손님에게 결제 키와 내부 메모를 보내지 않는다', async () => { const s = setup(); const g = s.core.forGuest(await s.paid()); a.equal(g.payment.key, undefined); a.equal(g.why, undefined); });

test('원두: 끈 원두는 받지 않고, 추가 금액은 서버 값으로 더한다', () => {
  const settings = () => tidySettings({ beans: { cotton: { on: true, extra: 0 }, silk: { on: false }, decaf: { on: true, extra: 500 } } }), s = setup(undefined, { settings });
  const o = s.core.guest.order(s.input({ qty: { 'ame-ice-cotton': 2, 'ame-ice-silk': 9, 'lat-hot-decaf': 1 } })); a.equal(o.total, 16300); a.equal(o.cups, 3); });
test('설정: 이상한 값은 걸러지고, 원두를 모두 끌 수는 없다', () => { const t = tidySettings({ beans: { cotton: { on: false }, silk: { on: false, extra: -5 }, decaf: { on: false, extra: 1e9 } }, requests: [' 가 ', '가', '', ...Array(30).keys()], receive: 'x' }); a.equal(t.beans.cotton.on, true); a.equal(t.beans.silk.extra + t.beans.decaf.extra, 0); a.equal(t.requests.length, 12); a.deepEqual(t.receive, []); });
test('요청 사항은 매장이 정해 둔 것만, 받는 모습은 정해진 뒤에 꼭 고른다', () => {
  const s = setup(undefined, { settings: () => tidySettings({ requests: ['냅킨'], receive: ['상자', '캐리어'] }) });
  a.throws(() => s.core.guest.order(s.input()), /받으실 모습/); const o = s.core.guest.order(s.input({ receive: '상자', requests: ['냅킨', '없는 것'] })); a.deepEqual(o.requests, ['냅킨']); a.equal(o.receive, '상자'); });
const wait = () => new Promise(r => setTimeout(r, 5));
test('토스 포스: 받는 날 문 여는 시간에 한 번만 보내고, 실패하면 간격을 두고 다시 보낸다', async () => {
  const log = []; let bad = true; const pos = { send: async o => { log.push('send ' + o.id); if (bad) throw new Error('끊김'); return 77; }, cancel: async o => { log.push('cancel ' + o.pos.id); } };
  const s = setup(at(TUE, '09:00'), { pos }), o = await s.paid(); await wait(); a.equal(log.length, 0);
  s.env.t = at(WED, '06:59'); s.core.tick(); await wait(); a.equal(log.length, 0); s.env.t = at(WED, '07:00'); s.core.tick(); await wait(); a.equal(log.length, 1); a.equal(s.store.get(o.id).pos.error, '끊김');
  s.env.t += 60000; s.core.tick(); await wait(); a.equal(log.length, 1); bad = false; s.env.t += 60000; s.core.tick(); await wait(); s.core.tick(); await wait(); a.equal(log.length, 2); a.equal(s.store.get(o.id).pos.id, '77');
  await s.core.guest.cancel(o.token); await wait(); a.equal(log.at(-1), 'cancel 77'); a.equal(s.store.get(o.id).pos.cancelled, true); a.equal(s.core.forGuest(s.store.get(o.id)).pos, undefined); });
test('토스 포스: 체험 결제 주문은 저절로 들어가지 않고, 매장이 눌러야 들어간다', async () => {
  let n = 0; const s = setup(undefined, { pos: { send: async () => { n++; return 5; }, cancel: async () => {} } }), o = await s.ok(); await s.core.confirmPayment(o.id, o.total, 'demo-' + o.id, async () => ({ method: '체험 결제' }));
  await wait(); s.env.t += 3600000; s.core.tick(); await wait(); a.equal(n, 0); await s.core.shop.act(o.id, 'pos'); await s.core.shop.act(o.id, 'pos'); a.equal(n, 1); a.equal(s.store.get(o.id).pos.id, '5'); });
test('토스 포스: 결제 번호만 남은 예전 체험 주문도 저절로 들어가지 않는다', async () => {
  let n = 0; const s = setup(at(TUE, '09:00'), { pos: { send: async () => { n++; return 5; }, cancel: async () => {} } }), o = await s.ok(); await s.core.confirmPayment(o.id, o.total, 'demo-' + o.id, async () => ({ method: '체험 결제' }));
  const old = s.store.get(o.id); delete old.payment.ref; s.store.save(old); s.env.t = at(WED, '07:00'); s.core.tick(); await wait(); a.equal(n, 0); });

const done = async (s, x) => { const o = await s.paid(x); for (const k of ['make', 'ready', 'done']) await s.core.shop.act(o.id, k); return o; };
const good = { stars: 2, text: '따뜻하게 잘 도착했습니다.' };
test('후기: 전달을 마친 주문에 한 번만, 별점이 낮아도 같은 쿠폰', async () => {
  const s = setup(), o = await s.paid(); a.throws(() => s.core.guest.review(o.token, good), /상태/); for (const k of ['make', 'ready', 'done']) await s.core.shop.act(o.id, k);
  for (const x of [{ ...good, stars: 0 }, { ...good, stars: 2.5 }, { ...good, text: '짧음' }, { ...good, text: 'ㄱ'.repeat(501) }]) a.throws(() => s.core.guest.review(o.token, x));
  const r = s.core.guest.review(o.token, good); a.equal(r.review.coupon.amount, 5000); a.equal(r.review.open, false); a.throws(() => s.core.guest.review(o.token, good), /이미/); a.equal(s.core.shop.see(o.id).review.seen, true); });
test('쿠폰: 최소 금액을 넘으면 깎고, 두 번은 못 쓴다', async () => {
  const s = setup(), o = await done(s), code = s.core.guest.review(o.token, good).review.coupon.code; a.throws(() => s.core.guest.order(s.input({ coupon: code, qty: { 'ame-ice-cotton': 9 } })), /50,000원부터/); a.throws(() => s.core.guest.order(s.input({ coupon: 'NOPE' })), /번호/);
  const n = s.core.guest.order(s.input({ coupon: ` ${code.toLowerCase()} ` })); a.equal(n.subtotal, 100000); a.equal(n.total, 95000); a.throws(() => s.core.guest.order(s.input({ coupon: code })), /이미/);
  await s.core.shop.act(n.id, 'approve'); await s.core.confirmPayment(n.id, 95000, 'k2', async () => ({ method: '카드' })); await s.core.guest.cancel(n.token); a.equal(s.refunds.at(-1), 95000); a.equal(s.core.guest.coupon(code).amount, 5000); });
test('쿠폰: 공제하고 취소했거나 기한이 지나면 못 쓴다', async () => {
  const s = setup(), o = await done(s), code = s.core.guest.review(o.token, good).review.coupon.code, n = await s.paid({ coupon: code }); s.env.t = at(WED, '13:30'); await s.core.guest.cancel(n.token); a.throws(() => s.core.guest.coupon(code), /이미/);
  const z = setup(), p = await done(z), c = z.core.guest.review(p.token, good).review.coupon; z.env.t = c.until + 1; a.throws(() => z.core.guest.coupon(c.code), /까지/); });
test('쿠폰을 꺼 두면 후기만 받는다', async () => { const s = setup(undefined, { settings: () => tidySettings({ review: { on: false } }) }), o = await done(s); a.equal(s.core.guest.review(o.token, good).review.coupon, null); });
test('쿠폰 최소 금액은 쿠폰보다 커야 한다', () => { const r = tidySettings({ review: { on: true, amount: 9000, min: 0, days: 9999 } }).review; a.equal(r.min, 10000); a.equal(r.days, 90); });

test('금액은 숫자로 적은 것만 읽는다', () => { a.deepEqual(['5,000', '5000원', ' 12 '].map(money), [5000, 5000, 12]); for (const x of ['5천원', '5만', '-5', '1.5', '', null]) a.ok(Number.isNaN(money(x)), String(x)); });
test('자릿수가 모자란 휴대전화는 받지 않는다', () => { a.ok(phoneOk('010-1234-5678')); a.ok(phoneOk('02-123-4567')); a.ok(!phoneOk('010-1234-567')); a.throws(() => { const s = setup(); s.core.guest.order(s.input({ phone: '0101234567' })); }, /끝까지/); });
test('저장할 수 없는 설정은 이유를 알려 준다', () => { const x = f => { const s = structuredClone(DEFAULTS); f(s); return settingsProblem(s); }; a.equal(x(() => {}), ''); a.match(x(s => { s.beans.silk.extra = 20000; }), /10,000원/); a.match(x(s => { for (const b in s.beans) s.beans[b].on = false; }), /하나 이상/); a.match(x(s => { s.requests = ['ㄱ'.repeat(41)]; }), /40자/); a.match(x(s => { s.review.min = 5000; }), /1,000원/); a.match(x(s => { s.review.amount = NaN; }), /쿠폰 금액/); });

test('결제한 손님의 취소는 매장이 확인할 때까지 표시하고, 환불을 문자로 적어 둔다', async () => {
  const sent = [], s = setup(undefined, { notify: { shops: 1, send: async (k, o, why, amount) => { sent.push([k, amount]); return { by: '알림톡' }; }, alert: async k => { sent.push(k); return { by: '알림톡' }; } } }), rest = () => new Promise(r => setTimeout(r, 10));
  const o = await s.paid(); await s.core.shop.act(o.id, 'make'); await rest(); sent.length = 0; const g = await s.core.guest.cancel(o.token); await rest();
  a.equal(s.store.get(o.id).gone.was, 'making'); a.deepEqual(sent, ['cancel']); a.equal(s.core.forGuest(g).gone, undefined);
  await s.core.shop.act(o.id, 'ack'); a.equal(s.store.get(o.id).gone, undefined); await rej(() => s.core.shop.act(o.id, 'ack'), /없습니다/);
  const w = await s.ok(); await s.core.guest.cancel(w.token); a.equal(s.store.get(w.id).gone, undefined); // 결제 전 취소는 준비한 것이 없어 표시하지 않습니다
  const r = await s.paid(); await rest(); sent.length = 0; await s.core.shop.act(r.id, 'refund', { amount: r.total, reason: '기계 고장' }); await rest(); a.deepEqual([s.store.get(r.id).status, sent], ['cancelled', [['refund', r.total]]]);
});
test('환불을 기다리는 사이에 온 메시지를 잃지 않는다', async () => { const s = setup(), o = await s.paid(), p = s.core.shop.act(o.id, 'refund', { amount: 1000, reason: '빠진 음료' }); await 0; await 0; s.core.guest.ask(o.token, '환불 중에 쓴 말'); await p; a.ok(s.store.get(o.id).messages.some(m => m.text === '환불 중에 쓴 말')); });
test('문자를 보내는 사이에 온 메시지를 잃지 않는다', async () => {
  let s, o; s = setup(undefined, { notify: { send: async () => { s.core.guest.ask(o.token, '보내는 중에 쓴 말'); return { by: '알림톡' }; } } }); o = s.core.guest.order(s.input()); await s.core.shop.act(o.id, 'approve'); await new Promise(r => setTimeout(r, 10));
  const x = s.store.get(o.id); a.ok(x.note.sent); a.ok(x.messages.some(m => m.text === '보내는 중에 쓴 말'));
});
test('임시 휴무일에는 새 주문을 받지 않고, 다른 날은 받는다', () => {
  const s = setup(at(TUE, '08:00'), { settings: () => tidySettings({ closed: [WED, '2027-02-30', 'x', WED] }) }); a.deepEqual(tidySettings({ closed: [WED, '2027-02-30', 'x', WED] }).closed, [WED]);
  a.throws(() => s.core.guest.order(s.input()), /쉽니다/); a.throws(() => s.core.guest.order(s.input({ closed: [] })), /쉽니다/); a.equal(s.core.guest.order(s.input({ date: '2027-01-14' })).status, 'review');
});
test('품절된 메뉴가 담긴 주문은 말없이 빼지 않고 알린다', () => {
  const s = setup(undefined, { settings: () => tidySettings({ soldOut: ['lat', '없는 메뉴'] }) }); a.throws(() => s.core.guest.order(s.input({ qty: { 'ame-ice-cotton': 5, 'lat-hot-silk': 2 } })), /품절.*카페라떼/); a.equal(s.core.guest.order(s.input({ qty: { 'ame-ice-cotton': 5, 'lat-hot-silk': 0 } })).cups, 5);
});
test('휴무일을 넣어도 이미 받은 주문은 그대로 진행된다', async () => { let closed = []; const s = setup(undefined, { settings: () => tidySettings({ closed }) }), o = await s.ok(); closed = [WED]; a.equal((await s.core.confirmPayment(o.id, o.total, 'k', async () => ({ method: '카드' }))).status, 'paid'); });
test('메뉴를 모두 품절로 두거나 이상한 휴무일은 저장하지 않는다', () => { const d = structuredClone(DEFAULTS); a.match(settingsProblem({ ...d, soldOut: MENU.map(m => m.id) }), /모두 품절/); a.match(settingsProblem({ ...d, closed: ['2027-02-30'] }), /휴무일/); a.equal(settingsProblem({ ...d, closed: [WED], soldOut: ['ame'] }), ''); a.deepEqual(tidySettings({}).closed, []); });
test('1인 포장은 하나에 500원, 디저트를 모두 담을 만큼만', () => {
  const n = (desserts, plate) => toLines({ fpl: desserts, plate }).find(l => l.kind === 'plate')?.qty;
  a.equal(n(20, 20), 20); a.equal(n(20, 30), 20); a.equal(n(40, 20), 20); a.equal(n(41, 20), 21); a.equal(n(20, 0), undefined); a.equal(n(0, 20), undefined); a.equal(n(20, -3), undefined); a.equal(n(20, 'x'), undefined);
  const { core, input } = setup(at(TUE, '09:00')), o = core.guest.order(input({ qty: { 'ame-ice-cotton': 20, fpl: 20, teg: 20, plate: 20 } }));
  a.equal(o.total, 100000 + 64000 + 68000 + 10000); a.equal(o.desserts, 40); a.equal(o.cups, 20); a.equal(o.lines.at(-1).label, '디저트 1인 포장');
});

test('카드 한도를 넘는 주문은 계좌이체로만 결제한다', async () => {
  const { core, ok } = setup(), many = n => ({ date: '2027-01-15', qty: { 'ame-ice-cotton': n } }), edge = RULES.cardMax / 5000;
  const at0 = await ok(many(edge)); a.equal(at0.total, RULES.cardMax); a.equal(core.guest.toPay(at0.token, 'CARD').id, at0.id);
  const over = await ok(many(edge + 1)); a.throws(() => core.guest.toPay(over.token, 'CARD'), /1,000,000원까지.*계좌이체/); a.equal(core.guest.toPay(over.token, 'TRANSFER').id, over.id); });
test('매장도 결제한 날부터 3개월을 넘겨 시간을 바꿀 수 없다', async () => {
  const { core, env, ok, paid } = setup(), move = (o, date) => core.shop.act(o.id, 'time', { date, time: '15:00' });
  const o = await ok(); await rej(() => move(o, '2027-04-13'), /4월 12일\(월\)까지/); a.equal((await move(o, '2027-04-12')).date, '2027-04-12');
  const p = await paid(); env.t += 86400000 * 0.2; a.equal((await move(p, '2027-04-10')).date, '2027-04-10'); env.t = at('2027-02-20', '08:00'); await rej(() => move(p, '2027-04-13'), /까지의 날짜/); a.equal((await move(p, '2027-04-12')).date, '2027-04-12'); });
test('결제창 한도를 모두 넘는 주문은 매장이 직접 받고 기록한다', async () => {
  const s = setup(), many = n => ({ date: '2027-01-15', qty: { 'ame-ice-cotton': n } }), edge = RULES.transferMax / 5000, act = (o, k, x) => s.core.shop.act(o.id, k, x);
  const at0 = await s.ok(many(edge)); a.equal(s.core.guest.toPay(at0.token, 'TRANSFER').id, at0.id); await rej(() => act(at0, 'paidself', { method: '계좌 입금' }), /화면에서 결제/);
  const o = await s.ok(many(edge + 1)); a.match(o.why.join(), /2,000,000원이 넘어/); a.match(o.messages.at(-1).text, /따로 알려/); for (const w of ['CARD', 'TRANSFER', undefined]) a.throws(() => s.core.guest.toPay(o.token, w), /따로 알려/);
  a.equal(o.deadline, at('2027-01-15', '14:00')); s.env.t = at('2027-01-14', '15:01'); s.core.tick(); a.equal(s.store.get(o.id).status, 'pay'); a.equal(s.store.get(at0.id).status, 'expired');
  await rej(() => act(o, 'paidself', { method: '카드' }), /방법/); const p = await act(o, 'paidself', { method: '계좌 입금' }); a.equal(p.status, 'paid'); a.equal(p.payment.amount, o.total); await rej(() => act(o, 'paidself', { method: '계좌 입금' }), /결제 완료/);
  a.equal(byHand({ proof: '세금계산서', payment: p.payment }), true); a.equal(byHand({ proof: '세금계산서', payment: { method: '카드 (매장 결제)' } }), false);
  const z = await s.core.guest.cancel(o.token); a.equal(z.status, 'cancelled'); a.match(z.messages.at(-1).text, /직접 돌려드립니다/); a.equal(s.core.forGuest(z).owing, o.total); a.deepEqual(s.refunds, []); a.equal(s.store.get(o.id).owed.amount, o.total); await rej(() => s.core.guest.cancel(o.token)); const c = await act(o, 'gaveback'); a.equal(c.status, 'cancelled'); a.equal(c.payment.refunded, o.total); });
test('직접 결제받을 주문은 결제하라는 알림 대신 매장의 답이 있다고 알린다', async () => {
  const sent = [], s = setup(undefined, { notify: { send: async k => { sent.push(k); return { by: '알림톡' }; } } }), o = await s.ok({ date: '2027-01-15', qty: { 'ame-ice-cotton': 401 } });
  await wait(); a.deepEqual(sent, []); s.env.t += 60000; s.core.tick(); await wait(); a.deepEqual(sent, ['say']); a.equal(s.store.get(o.id).status, 'pay'); });
test('온라인 결제가 없으면 모든 주문을 매장이 직접 결제받는다', async () => {
  const sent = [], set = { v: tidySettings({ payInfo: ' 예시은행 000 니트커피 \n입금자는 주문하신 성함으로 ' }) }, s = setup(undefined, { off: true, settings: () => set.v, notify: { send: async k => { sent.push(k); return { by: '알림톡' }; } } });
  const o = await s.ok(); await wait(); a.deepEqual(sent, ['ok']); a.equal(o.direct, true); a.equal(o.deadline, at(WED, '12:00')); a.match(o.messages.at(-1).text, /오후 12시|낮 12시/); a.throws(() => s.core.guest.toPay(o.token, 'CARD'), /따로 알려/);
  a.equal(s.core.forGuest(o).payInfo, '예시은행 000 니트커피 \n입금자는 주문하신 성함으로'); a.equal(s.core.forGuest(o).closeAt, undefined);
  s.env.t = at(WED, '13:59'); s.core.tick(); a.equal(s.store.get(o.id).status, 'pay'); // 마감이 지나도 매장이 누를 수 있게 둡니다.
  const p = await s.core.shop.act(o.id, 'paidself', { method: '계좌 입금' }); a.equal(p.status, 'paid'); a.equal(s.core.forGuest(p).payInfo, undefined);
  s.env.t = at(WED, '08:00'); set.v = tidySettings(); const q = await s.ok(); a.equal(q.deadline, at(WED, '14:00')); a.match(q.messages.at(-1).text, /따로 알려/); s.env.t = at(WED, '14:00') + 1; s.core.tick(); a.equal(s.store.get(q.id).status, 'expired');
  a.match(settingsProblem({ ...DEFAULTS, payInfo: 'ㄱ'.repeat(301) }), /300자/); });
test('결제창 계좌이체를 닫으면 카드만 화면에서 받고, 증빙을 고른 주문은 계좌로 직접 받는다', async () => {
  a.equal(CLOSED, 0); RULES.transferMax = 0; try {
    const tax = { proof: '세금계산서', bizNo: '714-21-01743', bizName: '예시 회사', bizCeo: '예시 대표', bizEmail: 'sample@example.com' }, s = setup(undefined, { settings: () => tidySettings({ payInfo: '예시은행 000' }) });
    for (const x of [{}, { proof: '필요 없음' }]) { const o = await s.ok(x); a.equal(o.direct, undefined); a.equal(s.core.guest.toPay(o.token, 'CARD').id, o.id); a.throws(() => s.core.guest.toPay(o.token, 'TRANSFER'), /카드로만/); }
    for (const x of [tax, { proof: '현금영수증', cashUse: 'personal', cashNo: '01000000000' }, { date: '2027-01-15', qty: { 'ame-ice-cotton': RULES.cardMax / 5000 + 1 } }]) {
      const o = await s.ok(x); a.equal(s.core.forGuest(o).payInfo, '예시은행 000'); a.throws(() => s.core.guest.toPay(o.token, 'CARD'), /따로 알려/); a.equal((await s.core.shop.act(o.id, 'paidself', { method: '계좌 입금' })).status, 'paid'); }
  } finally { RULES.transferMax = 2000000; } });
test('포스에서 접수하면 확정하고 거절하면 닫으며, 체험 중에는 매장이 누를 때만 넣는다', async () => {
  const still = () => new Promise(r => setTimeout(r, 15)), log = []; let say = null;
  const pos = { ask: async o => { log.push('ask ' + o.id); return 1; }, asked: async () => say, askEnd: async o => { log.push('end ' + o.id); }, send: async () => 2, cancel: async () => {} }, s = setup(undefined, { pos }), go = async o => { s.core.tick(); await still(); s.core.tick(); await still(); return s.store.get(o.id); };
  let o = s.core.guest.order(s.input()); a.equal((await go(o)).status, 'review'); a.equal(s.core.forGuest(s.store.get(o.id)).ask, undefined); say = 'yes'; a.equal((await go(o)).status, 'pay'); a.deepEqual(log, ['ask ' + o.id, 'end ' + o.id]);
  say = null; o = s.core.guest.order(s.input()); await go(o); say = 'no'; o = await go(o); a.equal(o.status, 'cancelled'); a.match(o.messages.at(-1).text, /매장 사정으로/);
  say = null; o = s.core.guest.order(s.input()); await go(o); await s.core.guest.cancel(o.token); await still(); a.equal(s.store.get(o.id).ask.end, true);
  log.length = 0; s.pay.trial = true; o = s.core.guest.order(s.input()); await go(o); a.deepEqual(log, []); await s.core.shop.act(o.id, 'pos'); a.deepEqual(log, ['ask ' + o.id]);
});
