// 체험판: 서버 없이 한 화면에서 손님과 매장을 오가며 써 봅니다. 규칙은 실제와 같은 core.js를 씁니다.
import { createCore, couponCode } from '../public/shared/core.js';
import * as R from '../public/shared/rules.js';
import { mountGuest } from '../public/js/guest.js';
import { mountShop } from '../public/js/shop.js';
import { tidySettings, settingsProblem } from '../public/shared/menu.js';
const copy = x => x && JSON.parse(JSON.stringify(x)), rnd = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, '0')).join('');
function start(saved = {}) {
  const m = new Map((saved.orders || []).map(o => [o.id, o])), G = new Set(), S = new Set(), guest = { token: saved.token || null }, shop = { id: saved.id || null }; let look = 'fold', view = saved.view || 'guest', set = tidySettings(saved.set), page;
  const core = createCore({ store: { get: i => copy(m.get(i)), byToken: t => copy([...m.values()].find(o => o.token === t)), byCoupon: c => copy([...m.values()].find(o => o.review?.coupon?.code === c)), save: o => m.set(o.id, copy(o)), all: () => [...m.values()].map(copy) }, pay: { refund: async () => {} }, settings: () => set, pos: { send: async () => 'demo', cancel: async () => {} },
    emit: o => { const c = copy(o); setTimeout(() => { for (const [t, f] of G) if (t === c.token) f(core.forGuest(c)); for (const f of S) f(c); }); }, newId: () => `KN${R.dateOf(Date.now()).slice(2).replaceAll('-', '')}-${rnd(3).toUpperCase()}`, newToken: () => rnd(16), newCode: () => couponCode(crypto.getRandomValues(new Uint8Array(8))) });
  const g = async f => core.forGuest(await f()), now = Date.now, test = o => core.confirmPayment(o.id, o.total, 'demo-' + o.id, async () => ({ method: '체험 결제' }));
  const gapi = { now, findAddress: async () => { throw new Error('체험판에서는 주소 찾기가 열리지 않습니다. 직접 적어 주세요.'); }, settings: () => set, order: x => g(() => core.guest.order(x)), find: (i, p) => g(() => core.guest.find(i, p)), ask: (t, x) => g(() => core.guest.ask(t, x)), see: t => g(() => core.guest.see(t)), quote: async t => core.guest.quote(t), cancel: t => g(() => core.guest.cancel(t)), review: (t, x) => g(() => core.guest.review(t, x)), coupon: async c => core.guest.coupon(c), pay: o => g(() => test(o)), watch: (t, f) => { const e = [t, f]; G.add(e); return () => G.delete(e); } };
  const sapi = { title: false, pos: true, now, posCheck: async () => ({ demo: true }), noteCheck: async () => ({ demo: true }), settings: async () => copy(set), saveSettings: async s => { const bad = settingsProblem(s); if (bad) throw new Error(bad); return set = tidySettings(s); }, list: async () => core.shop.list(), see: async i => core.shop.see(i), say: async (i, t) => core.shop.say(i, t), act: (i, a, x) => core.shop.act(i, a, x), watch: f => { S.add(f); return () => S.delete(f); } };
  const show = v => { view = v; for (const x of ['guest', 'shop']) { document.getElementById(x).hidden = x !== v; document.getElementById('to-' + x).setAttribute('aria-pressed', String(x === v)); } if (v === 'guest') page?.refresh(); scrollTo(0, 0); };
  window.claude?.hot?.snapshot?.(() => ({ orders: [...m.values()], token: guest.token, id: shop.id, view, set }));
  (async () => {
    if (!m.size) {
      let d = R.addDays(R.dateOf(now()), 1); while (R.slots(d).length < 1) d = R.addDays(d, 1); const base = { date: d, phone: '01000000000', proof: '세금계산서', bizNo: '0000000000', bizEmail: 'sample@example.com', memo: '' };
      try { await test(await core.shop.act(core.guest.order({ ...base, way: 'pickup', time: '16:30', qty: { 'ame-ice-cotton': 14, 'lat-hot-silk': 6 }, name: '예시 기획팀' }).id, 'approve')); } catch {}
      try { core.guest.order({ ...base, way: 'delivery', addr: '예시 빌딩 8층', time: '17:00', qty: { 'ame-ice-cotton': 18, 'ame-ice-silk': 6, 'ame-hot-cotton': 8, 'ame-hot-decaf': 2 }, name: '예시 인사팀', proof: '카드 영수증', requests: ['컵마다 메뉴 이름을 적어 주세요'] }); } catch {}
    }
    document.getElementById('to-guest').onclick = () => show('guest'); document.getElementById('to-shop').onclick = () => show('shop');
    // 음료 배치를 바꿔 가며 비교합니다.
    for (const b of document.querySelectorAll('[data-look]')) b.onclick = () => { look = b.dataset.look; for (const x of document.querySelectorAll('[data-look]')) x.setAttribute('aria-pressed', String(x === b)); show('guest'); document.querySelector('[data-mode=menu][aria-pressed=false]')?.click(); document.getElementById('menu')?.scrollIntoView(); scrollBy(0, -110); };
    page = mountGuest(document.getElementById('guest'), gapi, { state: guest, look: () => look }); mountShop(document.getElementById('shop'), sapi, { state: shop }); show(view); setInterval(core.tick, 30000);
  })();
}
const hot = window.claude?.hot; if (hot?.ready) hot.ready(start); else start(hot?.data);
