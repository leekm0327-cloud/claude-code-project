// 주문을 실제 포장 단위로 나눕니다. 손님 화면의 3D와 매장 포장표가 같은 결과를 씁니다.
export const METHODS = {
  carrier: { name: '4구 캐리어', size: 4, cols: 2, hand: 2, cart: 12, note: '지금 쓰는 방식에 가깝습니다. 적은 양에 좋습니다.' },
  box: { name: '12구 손잡이 상자', size: 12, cols: 4, hand: 1, cart: 4, note: '뚜껑을 닫아 쌓을 수 있습니다. 상자 겉면이 곧 간판이 됩니다.' },
  crate: { name: '20구 회수 상자', size: 20, cols: 5, hand: 0.5, cart: 3, note: '매장이 직접 배달하고 다시 가져옵니다. 버리는 포장이 없습니다.' },
};
export const DESSERT_SIZE = 6;
export const SMALL_CUPS = 8; // 여기까지는 캐리어가 낫습니다
export const recommend = cups => cups <= SMALL_CUPS ? 'carrier' : 'box';

export function pack(lines, way = 'pickup', method) {
  const cups = lines.filter(l => l.kind === 'drink').reduce((a, l) => a + l.qty, 0);
  const m = method || recommend(cups), M = METHODS[m], units = [];
  const fill = (type, size, list) => {
    let cur = null;
    for (const l of list) for (let i = 0; i < l.qty; i++) {
      if (!cur || cur.items.length === size) units.push(cur = { type, size, items: [], temp: l.temp });
      cur.items.push(l.key);
    }
  };
  // 차가운 음료와 뜨거운 음료는 한 상자에 섞지 않습니다.
  for (const t of ['ice', 'hot']) fill(m, M.size, lines.filter(l => l.kind === 'drink' && l.temp === t));
  fill('dessert', DESSERT_SIZE, lines.filter(l => l.kind === 'dessert'));
  const names = Object.fromEntries(lines.map(l => [l.key, l.label]));
  for (const u of units) {
    const n = {}; for (const k of u.items) n[k] = (n[k] || 0) + 1;
    u.label = Object.entries(n).map(([k, c]) => `${names[k]} ${c}`).join(', ');
  }
  const drinks = units.filter(u => u.type !== 'dessert').length, sweets = units.length - drinks;
  const hands = drinks / M.hand + sweets / 4;
  return {
    method: m, cups, units, drinks, sweets,
    trips: Math.ceil(hands),                       // 한 사람이 손으로 들 때 오가는 횟수
    carts: way === 'delivery' && units.length ? Math.max(1, Math.ceil(drinks / M.cart)) : 0,
    text: [drinks && `${M.name} ${drinks}개`, sweets && `디저트 상자 ${sweets}개`].filter(Boolean).join(', '),
  };
}
