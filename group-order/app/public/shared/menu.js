// 가격을 확인한 메뉴만 있습니다. 메뉴를 더하려면 한 줄을 추가하면 됩니다.
export const MENU = [
  // temps: 차갑게나 따뜻하게 한쪽만 되는 음료. bean: false는 원두를 고르지 않는 음료
  { id: 'ame', name: '아메리카노', price: 5000, kind: 'drink', group: '커피' },
  { id: 'lat', name: '카페라떼', price: 5800, kind: 'drink', group: '커피' },
  { id: 'flw', name: '플랫화이트', price: 5800, kind: 'drink', group: '커피' },
  { id: 'cap', name: '카푸치노', price: 5800, kind: 'drink', group: '커피', temps: ['hot'] },
  { id: 'van', name: '바닐라빈 라떼', price: 6000, kind: 'drink', group: '커피' },
  { id: 'moc', name: '카페 모카', price: 6500, kind: 'drink', group: '커피' },
  { id: 'esp', name: '에스프레소', price: 5000, kind: 'drink', group: '커피', temps: ['hot'] },
  { id: 'whi', name: '화이트', price: 6500, kind: 'drink', group: '시그니처', temps: ['ice'], bean: false, note: '고소하고 달콤한 쌀 라떼에 에스프레소 크림' },
  { id: 'cin', name: '시나몬 모카', price: 6500, kind: 'drink', group: '시그니처', bean: false, note: '직접 만든 시나몬 우유와 모카 크림' },
  { id: 'bas', name: '바질 레몬 에이드', price: 6000, kind: 'drink', group: '커피가 아닌 음료', temps: ['ice'], bean: false },
  { id: 'mat', name: '말차 라떼', price: 6000, kind: 'drink', group: '커피가 아닌 음료', bean: false },
  { id: 'cho', name: '드링킹 초콜릿', price: 6000, kind: 'drink', group: '커피가 아닌 음료', bean: false },
  { id: 'som', name: '솜', price: 6000, kind: 'drink', group: '차', bean: false, note: '호지차 블렌드' },
  { id: 'mos', name: '모시', price: 6000, kind: 'drink', group: '차', bean: false, note: '캐모마일 블렌드' },
  { id: 'fpl', name: '플레인 휘낭시에', price: 3200, kind: 'dessert', photo: true },
  { id: 'fsc', name: '솔티 카라멜 휘낭시에', price: 3600, kind: 'dessert', photo: true }, // 진열 사진과 매장 설명대로 만든 사진. 실물을 찍으면 img/fsc.webp 를 바꾸고 guest.js의 webp?2 숫자를 올립니다.
  { id: 'fal', name: '로스티드 아몬드 휘낭시에', price: 3800, kind: 'dessert', photo: true },
  { id: 'fac', name: '애플 시나몬 크럼블 휘낭시에', price: 4000, kind: 'dessert', photo: true },
  { id: 'teg', name: '에그 타르트', price: 3400, kind: 'dessert', photo: true },
  { id: 'tcn', name: '콘 타르트', price: 3800, kind: 'dessert', photo: true },
  { id: 'tch', name: '초콜릿 타르트', price: 3800, kind: 'dessert', photo: true },
  { id: 'tpc', name: '피칸 타르트', price: 4000, kind: 'dessert', photo: true },
  { id: 'tbf', name: '비프 타르트', price: 5500, kind: 'dessert', photo: true },
];
// 1인 세트는 음료 하나와 디저트 하나를 인원수만큼 담아 줍니다. 값은 따로 정하지 않고 메뉴 가격을 더해 보여 줍니다.
export const SET_DRINKS = ['ame', 'lat']; // 1인 세트에서 먼저 보여 줄 음료. 나머지는 다른 음료 안에 있습니다.
export const SET_DESSERTS = ['fpl', 'teg']; // 맨 앞이 먼저 담깁니다.
// n명을 지금 비율대로 빠짐없이 나눕니다: share({ a: 1, b: 1 }, 15) 는 { a: 8, b: 7 }
export function share(parts, n) {
  const sum = Object.values(parts).reduce((a, b) => a + b, 0); if (!sum) return {};
  const out = Object.entries(parts).map(([id, p]) => ({ id, n: Math.floor(n * p / sum), rest: n * p % sum }));
  let left = n - out.reduce((a, x) => a + x.n, 0);
  for (const x of [...out].sort((a, b) => b.rest - a.rest)) if (left-- > 0) x.n++;
  return Object.fromEntries(out.map(x => [x.id, x.n]));
}
// 디저트를 한 분씩 담는 포장. 용기 하나에 두 개까지 담고, 하나를 담아도 둘을 담아도 값이 같습니다. 낱개 포장은 돈을 받지 않습니다.
export const PLATE = { price: 500, max: 2, label: '디저트 1인 포장' };
export const UNIT = { drink: '잔', dessert: '개', plate: '개' };
export const TEMPS = { hot: 'HOT', ice: 'ICE' };
export const tempsOf = m => Object.keys(TEMPS).filter(t => !m.temps || m.temps.includes(t));
// 이름은 공식몰을 따랐고, 맛 설명은 매장에서 정한 말입니다.
export const BEANS = [
  { id: 'cotton', name: '코튼 블렌드', short: '코튼', taste: '견과류, 단맛' },
  { id: 'silk', name: '실크 블렌드', short: '실크', taste: '과일 산미' },
  { id: 'decaf', name: '디카페인', short: '디카페인' },
];
// 매장 화면의 설정에서 바꾸는 값. receive(받는 모습)는 포장과 배달 방법을 정한 뒤 채웁니다.
export const DEFAULTS = {
  beans: { cotton: { on: true, extra: 0 }, silk: { on: true, extra: 0 }, decaf: { on: true, extra: 500 } },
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
  if (String(x.payInfo ?? '').trim().length > 300) return '결제 안내는 300자까지 적으실 수 있습니다.';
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
  return { beans, review, closed, soldOut: soldOut.length < MENU.length ? soldOut : [], requests: words(x.requests ?? DEFAULTS.requests, 12, 40), receive: words(x.receive ?? DEFAULTS.receive, 4, 60), payInfo: String(x.payInfo ?? '').replaceAll('\r', '').trim().slice(0, 300) };
}
// 고를 수 있는 항목 하나하나. 음료는 온도와 원두로 나뉩니다.
export const itemsOf = set => MENU.filter(m => !set.soldOut?.includes(m.id)).flatMap(m => {
  if (m.kind !== 'drink') return [{ ...m, key: m.id, label: m.name }];
  if (m.bean === false) return tempsOf(m).map(t => ({ ...m, key: `${m.id}-${t}`, temp: t, bean: null, label: `${m.name} ${TEMPS[t]}` }));
  return BEANS.filter(b => set.beans[b.id].on).flatMap(b => tempsOf(m).map(t => ({ ...m, price: m.price + set.beans[b.id].extra, key: `${m.id}-${t}-${b.id}`, temp: t, bean: b.id, label: `${m.name} ${TEMPS[t]}, ${b.short}` })));
});
// { 'ame-ice-cotton': 20 } 를 주문 줄로 바꿉니다. 가격은 항상 여기서 읽습니다.
const picked = (qty, set) => itemsOf(set).flatMap(i => {
  const n = Math.floor(Number(qty?.[i.key]) || 0);
  return n > 0 ? [{ key: i.key, label: i.label, kind: i.kind, temp: i.temp, bean: i.bean, price: i.price, qty: Math.min(n, 999) }] : [];
});
// 1인 포장 수는 디저트 수를 넘지 않고, 모두 담기에 모자라지 않게 맞춥니다. 화면과 서버가 같은 셈을 씁니다.
export function toLines(qty, set = DEFAULTS) {
  const lines = picked(qty, set), n = lines.reduce((a, l) => a + (l.kind === 'dessert' ? l.qty : 0), 0), want = Math.floor(Number(qty?.plate) || 0);
  if (n && want > 0) lines.push({ key: 'plate', label: PLATE.label, kind: 'plate', price: PLATE.price, qty: Math.min(n, Math.max(want, Math.ceil(n / PLATE.max))) });
  return lines;
}
