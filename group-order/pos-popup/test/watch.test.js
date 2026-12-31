const test = require('node:test'), assert = require('node:assert/strict');
const { createWatch } = require('../src/watch.js');
const order = (id, more) => ({ id, orderKey: `KN270102-${id}-R`, orderState: 'REQUESTED', memo: '접수 확인용, 아직 만들지 마세요\n이름: 홍길동\n수량: 음료 10잔\n합계: 55,000원\n번호: KN270102-A', lineItems: [{ item: { title: '1/2 14:00 픽업', category: { title: '단체주문 시간' } } }], ...more });

test('접수 전 단체주문만, 한 번만 팝업과 소리로 알린다', async () => {
  let list = [order('A'), order('B', { orderState: 'OPENED' }), order('C', { orderKey: 'POS-1' })], down = true;
  const popups = [], sounds = [];
  const check = createWatch({ order: { getOrders: async () => { if (down) throw new Error('끊김'); return list; } }, alert: { open: p => popups.push(p.message) }, sound: { play: s => sounds.push(s) } });
  const log = console.error; console.error = () => {}; await check(); console.error = log;
  assert.equal(popups.length, 0);
  down = false; await check(); await check();
  assert.deepEqual(popups, ['새 단체주문 1건\n1/2 14:00 픽업, 홍길동, 음료 10잔, 55,000원\n현황에서 접수해 주세요.']);
  list = [order('A'), order('D')]; await check();
  assert.equal(popups.length, 2); assert.equal(sounds.length, 2);
});
