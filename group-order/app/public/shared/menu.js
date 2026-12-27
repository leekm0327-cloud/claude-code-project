// 가격을 확인한 메뉴만 있습니다. 메뉴를 더하려면 한 줄을 추가하면 됩니다.
export const MENU = [
  { id: 'ame', name: '아메리카노', price: 5000, kind: 'drink' },
  { id: 'lat', name: '카페라떼', price: 5800, kind: 'drink' },
  { id: 'flw', name: '플랫화이트', price: 5800, kind: 'drink' },
  { id: 'fpl', name: '휘낭시에 플레인', price: 3200, kind: 'dessert' },
  { id: 'fsc', name: '휘낭시에 솔티 카라멜', price: 3600, kind: 'dessert' },
  { id: 'fal', name: '휘낭시에 로스티드 아몬드', price: 3800, kind: 'dessert' },
  { id: 'fac', name: '휘낭시에 애플 시나몬 크럼블', price: 4000, kind: 'dessert' },
];
export const TEMPS = { ice: '차갑게', hot: '따뜻하게' };
// 고를 수 있는 항목 하나하나. 음료는 온도별로 나뉩니다.
export const ITEMS = MENU.flatMap(m => m.kind === 'drink'
  ? Object.keys(TEMPS).map(t => ({ ...m, key: `${m.id}-${t}`, temp: t, label: `${m.name} ${TEMPS[t]}` }))
  : [{ ...m, key: m.id, label: m.name }]);
// { 'ame-ice': 20 } 를 주문 줄로 바꿉니다. 가격은 항상 여기서 읽습니다.
export const toLines = qty => ITEMS.flatMap(i => {
  const n = Math.floor(Number(qty?.[i.key]) || 0);
  return n > 0 ? [{ key: i.key, label: i.label, kind: i.kind, temp: i.temp, price: i.price, qty: Math.min(n, 999) }] : [];
});
