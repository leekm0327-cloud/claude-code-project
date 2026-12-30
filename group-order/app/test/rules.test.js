import test from 'node:test';
import { strict as assert } from 'node:assert';
import * as R from '../public/shared/rules.js';
import { MENU, SET_DRINKS, SET_DESSERTS, share, toLines } from '../public/shared/menu.js';
const eq = assert.equal;
const D = (qty, price = 5000) => ({ kind: 'drink', price, qty }), F = qty => ({ kind: 'dessert', price: 3200, qty });
const run = (date, time, lines, now, way = 'pickup') => R.check({ way, date, time, lines }, R.at(...now));
const codes = r => r.problems.map(p => p.code).join();
const late = (date, time, lines, ok, no) => { eq(codes(run(date, time, lines, ok)), ''); eq(codes(run(date, time, lines, no)), 'late'); };
const WED = '2027-01-13', TUE = '2027-01-12', SAT = '2027-01-16', SUN = '2027-01-17';

test('픽업은 한 잔부터', () => eq(codes(run(WED, '15:00', [D(1)], [WED, '09:00'])), ''));
test('49잔은 3시간 전까지', () => late(WED, '15:00', [D(49)], [WED, '12:00'], [WED, '12:01']));
test('50잔은 전날 15시까지', () => late(WED, '15:00', [D(50)], [TUE, '15:00'], [TUE, '15:01']));
test('디저트는 전날 12시까지', () => late(WED, '15:00', [D(1), F(1)], [TUE, '12:00'], [TUE, '12:01']));
test('디저트만 있어도 전날 12시까지', () => late(WED, '15:00', [F(2)], [TUE, '12:00'], [TUE, '12:01']));
test('이른 시간은 전날 17시까지', () => late(WED, '09:30', [D(5)], [TUE, '17:00'], [TUE, '17:01']));
test('문 열고 3시간 뒤는 당일 가능', () => late(WED, '10:00', [D(5)], [WED, '07:00'], [WED, '07:01']));
test('배달은 12만원부터', () => { eq(codes(run(WED, '15:00', [D(23)], [WED, '09:00'], 'delivery')), 'delivery'); eq(codes(run(WED, '15:00', [D(24)], [WED, '09:00'], 'delivery')), ''); });
test('배달은 16시까지, 픽업은 그대로', () => { const n = [TUE, '09:00'], d = t => codes(run(WED, t, [D(24)], n, 'delivery'));
  eq(d('16:00'), ''); eq(d('16:10'), 'closed'); eq(codes(run(WED, '16:10', [D(24)], n)), ''); eq(R.slots(SUN, 'delivery').at(-1), '16:00'); eq(R.slots(WED).at(-1), '20:00');
  assert.deepEqual(run(SAT, '15:00', [D(30)], n, 'delivery').problems[0].times, ['13:50']); });
test('바쁜 시간 30잔', () => { const n = [WED, '07:00'];
  eq(codes(run(WED, '12:00', [D(30)], n)), 'peak'); eq(codes(run(WED, '13:30', [D(30)], n)), 'peak'); eq(codes(run(WED, '14:00', [D(30)], n)), '');
  eq(codes(run(WED, '12:00', [D(29)], n)), ''); eq(run(WED, '12:00', [D(29)], n).notices.length, 1); });
test('주말 바쁜 시간', () => { eq(codes(run(SAT, '14:00', [D(30)], [SAT, '09:00'])), 'peak'); eq(codes(run(SAT, '12:30', [D(30)], [SAT, '09:00'])), ''); });
test('영업시간', () => { eq(codes(run(SUN, '18:30', [D(1)], [SUN, '09:00'])), 'closed'); eq(R.slots(SUN).at(-1), '18:00'); eq(R.slots(WED)[0], '07:00'); eq(R.slots('2027-02-09')[0], '09:00'); });
test('문 여는 시간 30잔', () => eq(codes(run(WED, '07:00', [D(30)], [TUE, '09:00'])), 'opening'));
test('무료 취소 시한', () => { eq(R.say(run(WED, '15:00', [D(5)], [WED, '09:00']).freeCancel), '1월 13일(수) 오후 1시'); eq(R.say(run(WED, '15:00', [F(5)], [TUE, '09:00']).freeCancel), '1월 12일(화) 오후 3시'); });
test('해가 바뀌는 전날', () => eq(R.say(run('2027-01-01', '15:00', [F(1)], ['2026-12-30', '09:00']).deadline), '12월 31일(목) 낮 12시'));
test('빈 주문', () => eq(codes(run(WED, '15:00', [], [WED, '09:00'])), 'empty'));

test('받는 시간은 10분 간격이고 시와 분으로 나뉜다', () => { const h = R.hoursIn(SUN); assert.deepEqual(h[0], ['09', ['09:00', '09:10', '09:20', '09:30', '09:40', '09:50']]); assert.deepEqual(h.at(-1), ['18', ['18:00']]); assert.deepEqual(h.flatMap(x => x[1]), R.slots(SUN)); });
test('바쁜 시간이면 바로 앞뒤 시간을 권한다', () => { assert.deepEqual(run(WED, '12:10', [D(30)], [TUE, '09:00']).problems.find(x => x.code === 'peak').times, ['11:50', '13:40']); });

test('세트는 인원수만큼 빠짐없이 나뉘고 값은 메뉴 가격의 합입니다', () => {
  for (const parts of [{ a: 1 }, { a: 1, b: 1 }, { a: 7, b: 13 }, { a: 1, b: 1, c: 1, d: 1 }]) for (let n = 1; n <= 200; n++) eq(Object.values(share(parts, n)).reduce((a, b) => a + b, 0), n);
  assert.deepEqual(share({ a: 1, b: 1 }, 15), { a: 8, b: 7 });
  const price = id => MENU.find(m => m.id === id).price;
  assert.deepEqual(SET_DRINKS.flatMap(s => SET_DESSERTS.map(d => price(s) + price(d))), [8200, 8400, 9000, 9200]);
});

test('한쪽 온도만 되는 음료와 원두를 고르지 않는 음료', () => {
  const l = toLines({ 'whi-ice': 2, 'whi-hot': 3, 'som-hot': 1, 'esp-ice-cotton': 4, 'esp-hot-cotton': 1, 'mat-ice-cotton': 5 });
  assert.deepEqual(l.map(x => [x.label, x.qty, x.price]), [['에스프레소 HOT, 코튼', 1, 5000], ['화이트 ICE', 2, 6500], ['솜 HOT', 1, 6000]]);
  eq(new Set(MENU.map(m => m.id)).size, MENU.length);
});
