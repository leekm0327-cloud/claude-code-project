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
// 이름과 설명은 공식몰을 따랐습니다.
export const BEANS = [
  { id: 'cotton', name: '코튼 블렌드', short: '코튼', note: '고소한 견과류, 균형 잡힌 단맛' },
  { id: 'silk', name: '실크 블렌드', short: '실크', note: '열대과일, 과즙의 단맛' },
  { id: 'decaf', name: '디카페인', short: '디카페인', note: '비스킷, 캐러멜, 흑설탕' },
];
// 매장 화면의 설정에서 바꾸는 값. receive(받는 모습)는 포장과 배달 방법을 정한 뒤 채웁니다.
export const DEFAULTS = {
  beans: { cotton: { on: true, extra: 0 }, silk: { on: true, extra: 0 }, decaf: { on: true, extra: 0 } },
  requests: ['컵마다 메뉴 이름을 적어 주세요', '시럽을 따로 챙겨 주세요', '얼음을 적게 넣어 주세요', '빨대를 넉넉히 넣어 주세요', '냅킨을 넉넉히 넣어 주세요', '도착하기 10분 전에 전화해 주세요'],
  receive: [],
};
const words = (v, max, len) => [...new Set((Array.isArray(v) ? v : []).map(s => String(s).trim().slice(0, len)).filter(Boolean))].slice(0, max);
export function tidySettings(x = {}) {
  const beans = Object.fromEntries(BEANS.map(b => { const v = x.beans?.[b.id] ?? DEFAULTS.beans[b.id], extra = Math.floor(Number(v.extra)); return [b.id, { on: !!v.on, extra: extra > 0 && extra <= 10000 ? extra : 0 }]; }));
  if (!Object.values(beans).some(b => b.on)) beans.cotton.on = true;
  return { beans, requests: words(x.requests ?? DEFAULTS.requests, 12, 40), receive: words(x.receive ?? DEFAULTS.receive, 4, 60) };
}
// 고를 수 있는 항목 하나하나. 음료는 온도와 원두로 나뉩니다.
export const itemsOf = set => MENU.flatMap(m => m.kind === 'drink'
  ? BEANS.filter(b => set.beans[b.id].on).flatMap(b => Object.keys(TEMPS).map(t => ({ ...m, price: m.price + set.beans[b.id].extra, key: `${m.id}-${t}-${b.id}`, temp: t, bean: b.id, label: `${m.name} ${TEMPS[t]}, ${b.short}` })))
  : [{ ...m, key: m.id, label: m.name }]);
// { 'ame-ice-cotton': 20 } 를 주문 줄로 바꿉니다. 가격은 항상 여기서 읽습니다.
export const toLines = (qty, set = DEFAULTS) => itemsOf(set).flatMap(i => {
  const n = Math.floor(Number(qty?.[i.key]) || 0);
  return n > 0 ? [{ key: i.key, label: i.label, kind: i.kind, temp: i.temp, bean: i.bean, price: i.price, qty: Math.min(n, 999) }] : [];
});
