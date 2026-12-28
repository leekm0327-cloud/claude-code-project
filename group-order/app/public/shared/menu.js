// 가격을 확인한 메뉴만 있습니다. 메뉴를 더하려면 한 줄을 추가하면 됩니다.
export const MENU = [
  { id: 'ame', name: '아메리카노', price: 5000, kind: 'drink' },
  { id: 'lat', name: '카페라떼', price: 5800, kind: 'drink' },
  { id: 'flw', name: '플랫화이트', price: 5800, kind: 'drink' },
  { id: 'fpl', name: '플레인 휘낭시에', price: 3200, kind: 'dessert', photo: true },
  { id: 'fsc', name: '솔티 카라멜 휘낭시에', price: 3600, kind: 'dessert' }, // 사진을 찍으면 img/fsc.webp 로 넣고 photo: true
  { id: 'fal', name: '로스티드 아몬드 휘낭시에', price: 3800, kind: 'dessert', photo: true },
  { id: 'fac', name: '애플 시나몬 크럼블 휘낭시에', price: 4000, kind: 'dessert', photo: true },
  { id: 'teg', name: '에그 타르트', price: 3400, kind: 'dessert', photo: true },
  { id: 'tcn', name: '콘 타르트', price: 3800, kind: 'dessert', photo: true },
  { id: 'tch', name: '초콜릿 타르트', price: 3800, kind: 'dessert', photo: true },
  { id: 'tpc', name: '피칸 타르트', price: 4000, kind: 'dessert', photo: true },
  { id: 'tbf', name: '비프 타르트', price: 5500, kind: 'dessert', photo: true },
];
// 세트는 음료와 디저트를 인원수만큼 한 번에 담아 주는 단추입니다. 값은 따로 정하지 않고 메뉴 가격을 더해 보여 줍니다.
// mix: 열 분이 드실 때 디저트 개수
export const SETS = [
  { id: 'mix', name: '골고루 세트', note: '고르기 어려우실 때', drink: 'ame', mix: { fpl: 3, teg: 3, fal: 2, tch: 2 } },
  { id: 'fin', name: '휘낭시에 세트', note: '', drink: 'ame', mix: { fpl: 10 } },
  { id: 'tart', name: '타르트 세트', note: '', drink: 'ame', mix: { teg: 10 } },
  { id: 'beef', name: '든든한 세트', note: '아침 회의나 가벼운 식사로', drink: 'ame', mix: { tbf: 10 } },
];
// 품절된 디저트는 빼고 남은 것으로 나눕니다. 하나도 없거나 음료가 품절이면 null
export function shareSet(s, people, soldOut = []) {
  const mix = Object.entries(s.mix).filter(([id]) => !soldOut.includes(id)), sum = mix.reduce((a, [, n]) => a + n, 0);
  if (!sum || soldOut.includes(s.drink)) return null;
  const out = mix.map(([id, n]) => ({ id, n: Math.floor(people * n / sum), rest: people * n % sum }));
  let left = people - out.reduce((a, x) => a + x.n, 0);
  for (const x of [...out].sort((a, b) => b.rest - a.rest)) if (left-- > 0) x.n++;
  return Object.fromEntries(out.map(x => [x.id, x.n]));
}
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
  closed: [],  // 임시 휴무일. 이 날짜에는 주문을 받지 않습니다.
  soldOut: [], // 품절로 둔 메뉴 번호. 다시 풀 때까지 어느 날짜로도 주문을 받지 않습니다.
  // 후기 쿠폰 (제안값). 별점과 관계없이 후기를 쓴 모든 분께 같은 금액을 드립니다.
  review: { on: true, amount: 5000, min: 50000, days: 90 },
};
const words = (v, max, len) => [...new Set((Array.isArray(v) ? v : []).map(s => String(s).trim().slice(0, len)).filter(Boolean))].slice(0, max);
const isDay = d => /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d);
// 저장할 수 없는 값이면 이유를 알려 줍니다. 조용히 고쳐 저장하지 않습니다.
export function settingsProblem(x = {}) {
  const between = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi, w = x.review || {};
  if (!BEANS.some(b => x.beans?.[b.id]?.on)) return '원두는 하나 이상 켜 두셔야 합니다.';
  if (BEANS.some(b => !between(x.beans?.[b.id]?.extra, 0, 10000))) return '더 받을 금액은 10,000원까지 숫자로 적어 주세요.';
  if (MENU.every(m => x.soldOut?.includes?.(m.id))) return '메뉴를 모두 품절로 둘 수는 없습니다. 쉬는 날은 휴무일로 넣어 주세요.';
  if (Array.isArray(x.closed) && (x.closed.length > 100 || !x.closed.every(isDay))) return '휴무일은 100일까지, 날짜로 골라 주세요.';
  const list = v => (Array.isArray(v) ? v : []).map(s => String(s).trim()).filter(Boolean);
  if (list(x.requests).length > 12 || list(x.requests).some(s => s.length > 40)) return '미리 저장해 둔 요청은 12개, 한 줄에 40자까지입니다.';
  if (list(x.receive).length > 4 || list(x.receive).some(s => s.length > 60)) return '받으실 모습은 4개, 한 줄에 60자까지입니다.';
  if (!between(w.amount, 100, 100000)) return '쿠폰 금액은 100원부터 100,000원까지 숫자로 적어 주세요.';
  if (!between(w.min, w.amount + 1000, 10000000)) return '쿠폰을 쓸 수 있는 금액은 쿠폰보다 1,000원 이상 크게 적어 주세요.';
  if (!between(w.days, 1, 365)) return '쿠폰을 쓸 수 있는 날수는 1일부터 365일까지입니다.';
  return '';
}
export function tidySettings(x = {}) {
  const beans = Object.fromEntries(BEANS.map(b => { const v = x.beans?.[b.id] ?? DEFAULTS.beans[b.id], extra = Math.floor(Number(v.extra)); return [b.id, { on: !!v.on, extra: extra > 0 && extra <= 10000 ? extra : 0 }]; }));
  if (!Object.values(beans).some(b => b.on)) beans.cotton.on = true;
  const int = (v, lo, hi, d) => { const n = Math.floor(Number(v)); return n >= lo && n <= hi ? n : d; }, w = x.review ?? DEFAULTS.review, dw = DEFAULTS.review, amount = int(w.amount, 100, 100000, dw.amount);
  const review = { on: !!w.on, amount, min: Math.max(int(w.min, 0, 10000000, dw.min), amount + 1000), days: int(w.days, 1, 365, dw.days) };
  const closed = [...new Set(Array.isArray(x.closed) ? x.closed : [])].filter(isDay).sort().slice(0, 100), soldOut = MENU.map(m => m.id).filter(id => Array.isArray(x.soldOut) && x.soldOut.includes(id));
  return { beans, review, closed, soldOut: soldOut.length < MENU.length ? soldOut : [], requests: words(x.requests ?? DEFAULTS.requests, 12, 40), receive: words(x.receive ?? DEFAULTS.receive, 4, 60) };
}
// 고를 수 있는 항목 하나하나. 음료는 온도와 원두로 나뉩니다.
export const itemsOf = set => MENU.filter(m => !set.soldOut?.includes(m.id)).flatMap(m => m.kind === 'drink'
  ? BEANS.filter(b => set.beans[b.id].on).flatMap(b => Object.keys(TEMPS).map(t => ({ ...m, price: m.price + set.beans[b.id].extra, key: `${m.id}-${t}-${b.id}`, temp: t, bean: b.id, label: `${m.name} ${TEMPS[t]}, ${b.short}` })))
  : [{ ...m, key: m.id, label: m.name }]);
// { 'ame-ice-cotton': 20 } 를 주문 줄로 바꿉니다. 가격은 항상 여기서 읽습니다.
export const toLines = (qty, set = DEFAULTS) => itemsOf(set).flatMap(i => {
  const n = Math.floor(Number(qty?.[i.key]) || 0);
  return n > 0 ? [{ key: i.key, label: i.label, kind: i.kind, temp: i.temp, bean: i.bean, price: i.price, qty: Math.min(n, 999) }] : [];
});
