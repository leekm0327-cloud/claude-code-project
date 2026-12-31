import { isTrial } from './public/shared/core.js';
import { MENU, TEMPS } from './public/shared/menu.js';
// 토스 포스에 주문을 넣고 주문서를 뽑습니다. (토스플레이스 Open API)
// 메뉴는 포스에 등록된 상품과 묶지 않고 '임의 상품'으로 보냅니다.
// 매장 프린터의 주문서는 메뉴 이름이 한글 9자쯤(반각 19칸)에서 넘어갑니다. 한 줄에 들어가게 줄여 적고 온도를 맨 앞에 둡니다.
const SHORT = { bas: '바질레몬 에이드', van: '바닐라라떼', fsc: '솔티카라멜 휘낭시에', fal: '아몬드 휘낭시에', fac: '애플크럼블 휘낭시에' }, BEAN = { cotton: '코튼', silk: '실크', decaf: '디카' };
export const sheetName = l => { const m = MENU.find(x => x.id === String(l.key).split('-')[0]); return m ? [TEMPS[l.temp], SHORT[m.id] || m.name, BEAN[l.bean]].filter(Boolean).join(' ') : l.label; };
// 주문서 맨 위 '주문번호' 칸에 받는 날과 시각, 이름을 적습니다. 사이트의 주문 번호는 요청 칸에 있습니다.
export const sheetTitle = o => `${+o.date.slice(5, 7)}/${+o.date.slice(8)}(${'일월화수목금토'[new Date(o.date).getUTCDay()]}) ${o.time} ${o.way === 'delivery' ? '배달' : '픽업'} ${o.name}`.slice(0, 64);
// 주문서에서 큰 글자로 나오는 곳은 메뉴뿐이라, 받는 시각과 이름, 주소를 0원짜리 줄로 먼저 넣습니다. 총주문은 그만큼 늘어나니 실제 수량은 요청 칸에 적습니다.
// 며칠 뒤 주문도 있는 접수용 주문서에는 날짜도 넣습니다.
const BIG = 60, when = o => `${o.time} ${o.way === 'delivery' ? '배달' : '픽업'}`, askHead = o => `${+o.date.slice(5, 7)}/${+o.date.slice(8)} ${when(o)}`;
const heads = (o, time) => [time, `이름 ${o.name}`, o.way === 'delivery' && `주소 ${o.addr}`.slice(0, BIG)].filter(Boolean).map(label => ({ key: '', label, kind: 'head', price: 0, qty: 1 }));
const rows = (o, time, free) => [...heads(o, time), ...o.lines].map(l => ({
  diningOption: o.way === 'delivery' ? 'DELIVERY' : 'PICKUP', targetType: 'AD_HOC', quantity: l.qty,
  item: { title: sheetName(l), category: { title: { head: '단체주문 시간', drink: '단체주문 음료', plate: '단체주문 포장' }[l.kind] || '단체주문 디저트' } },
  itemPrice: { title: '기본', priceType: 'FIXED', priceUnit: 1, priceValue: free ? 0 : l.price, isTaxFree: false, taxInclusive: true },
}));
const ZERO = { listPrice: 0, discountAmount: 0, serviceChargeAmount: 0, tipAmount: 0, taxAmount: 0, supplyAmount: 0, taxExemptAmount: 0, totalAmount: 0 };
const askKey = o => `${o.id}-R`;
const cups = o => ['drink', 'dessert'].map(k => [k, o.lines.reduce((n, l) => n + (l.kind === k ? l.qty : 0), 0)]).filter(x => x[1]).map(([k, n]) => k === 'drink' ? `음료 ${n}잔` : `디저트 ${n}개`).join(', ');
const asks = o => [...(o.requests || []), o.memo].filter(Boolean).join(', ');
// 칸마다 이름표를 붙입니다. 250자에서 잘리니 길 수 있는 요청을 맨 뒤에 둡니다.
const note = (o, first, more = []) => [first, `이름: ${o.name}`, o.way === 'delivery' && `주소 ${o.addr}`.length > BIG && `주소: ${o.addr}`, `수량: ${cups(o)}`, ...more, o.receive && `받는 방식: ${o.receive}`, `번호: ${o.id}`, asks(o) && `요청: ${asks(o)}`].filter(Boolean).join('\n').slice(0, 250);
const HINT = {
  401: '연결 키가 맞지 않습니다.',
  403: '이 매장에서 앱이 켜져 있는지, 앱 권한에 주문·결제 쓰기가 있는지 확인해 주세요.',
  404: '가맹점 ID나 주문을 찾지 못했습니다.',
};
export function createPlace({ accessKey, secretKey, merchantId, base = 'https://open-api.tossplace.com' }) {
  const root = `${base}/api-public/openapi/v1/merchants/${merchantId}`;
  async function call(method, path, body) {
    const r = await fetch(root + path, { method, signal: AbortSignal.timeout(15000), headers: { 'x-access-key': accessKey, 'x-secret-key': secretKey, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.resultType !== 'SUCCESS') throw Object.assign(new Error([HINT[r.status], j.error?.reason || `토스 포스 응답 ${r.status}`].filter(Boolean).join(' ')), { status: r.status });
    return j.success;
  }
  const byKey = id => call('GET', `/order/orders/by-order-key/${encodeURIComponent(id)}`);
  return {
    async check() { const m = await call('GET', ''); return { name: m.displayName || m.name }; },
    // 0원짜리 주문을 넣어 주문서를 한 장 뽑고 바로 취소합니다. 결제는 기록하지 않습니다.
    async sample(now) {
      const { id } = await call('POST', '/order/orders?printOrderSheet=true', { order: { orderKey: `CHECK-${now}`, orderNumber: '시험', openedAt: new Date(now).toISOString(), memo: '단체주문 연결 확인. 만들지 마세요.', lineItems: [{ diningOption: 'PICKUP', targetType: 'AD_HOC', quantity: 1, item: { title: '연결 확인', category: { title: '단체주문 시험' } }, itemPrice: { title: '기본', priceType: 'FIXED', priceUnit: 1, priceValue: 0, isTaxFree: false, taxInclusive: true } }], chargePrice: ZERO }, payments: [] });
      try { await call('POST', `/order/orders/${encodeURIComponent(id)}/cancel?printOrderSheet=false`, { cancelledReason: '연결 확인' }); return { cleared: true }; } catch { return { cleared: false }; }
    },
    async send(o, now) {
      const trial = isTrial(o), free = trial || o.payment.direct, list = free ? 0 : o.subtotal ?? o.total; // 체험 주문과 매장이 직접 결제받은 주문은 매출에 잡히거나 두 번 잡히지 않게 0원, 결제 기록 없이 넣습니다.
      const net = free ? 0 : o.payment.amount - o.payment.refunded, supplyAmount = Math.round(net / 1.1), taxAmount = net - supplyAmount;
      const money = { taxAmount, supplyAmount, taxExemptAmount: 0, tipAmount: 0 };
      const body = {
        order: {
          orderKey: o.id, orderNumber: sheetTitle(o), openedAt: new Date(now).toISOString(),
          memo: note(o, trial ? '체험 주문, 만들지 마세요' : free && '매장에서 직접 결제받음'),
          lineItems: rows(o, when(o), free),
          chargePrice: { listPrice: list, discountAmount: net - list, serviceChargeAmount: 0, totalAmount: net, ...money },
        },
        payments: free ? [] : [{ approvedAt: new Date(o.payment.at).toISOString(), amount: net, ...money, pgDetails: { provider: 'NHN KCP', transactionId: o.payment.key.slice(0, 128) } }],
      };
      try { return (await call('POST', '/order/orders?printOrderSheet=true', body)).id; }
      catch (e) { // 답을 못 받았지만 이미 들어갔을 수 있으니, 다시 보내기 전에 찾아봅니다.
        const had = await byKey(o.id).catch(() => null); if (had?.id) return had.id; throw e;
      }
    },
    // 매장이 포스에서 접수하거나 거절할 수 있는 0원 주문. 접수하면 포스가 주문서를 뽑습니다. 실제로 만들 주문은 send가 따로 넣습니다.
    async ask(o, now) {
      const body = { order: {
        orderKey: askKey(o), orderNumber: sheetTitle(o), requestedInfo: { requestedAt: new Date(now).toISOString(), expiredAt: new Date(Date.parse(`${o.date}T${o.time}:00+09:00`) - 3600000).toISOString() },
        memo: note(o, '접수 확인용, 아직 만들지 마세요', [`합계: ${o.total.toLocaleString('ko-KR')}원`, o.why?.length && `확인할 것: ${o.why.join(', ')}`]),
        lineItems: rows(o, askHead(o), true), chargePrice: ZERO }, payments: [] };
      try { return (await call('POST', '/order/orders?printOrderSheet=true', body)).id; }
      catch (e) { const had = await byKey(askKey(o)).catch(() => null); if (had?.id) return had.id; throw e; }
    },
    async asked(o) { const r = await byKey(askKey(o)), i = r.requestedInfo || {}; return i.declinedAt ? 'no' : i.acceptedAt || ['OPENED', 'COMPLETED'].includes(r.orderState) ? 'yes' : null; },
    async askEnd(o) {
      const r = await byKey(askKey(o)), act = { REQUESTED: 'decline', OPENED: 'cancel?printOrderSheet=false' }[r.orderState];
      if (act) await call('POST', `/order/orders/${encodeURIComponent(o.ask.id)}/${act}`, {});
    },
    async cancel(o, now) {
      // 체험 주문과 직접 결제받은 주문은 결제 기록 없이 넣어서, 결제를 찾으면 토스가 403으로 거절합니다.
      const list = isTrial(o) || o.payment.direct ? [] : await call('GET', `/payment/payments/by-order-id?orderId=${encodeURIComponent(o.pos.id)}`);
      for (const p of list) if (!p.cancelledAt) await call('POST', `/payment/payments/${encodeURIComponent(p.id)}/cancel`, { cancelledAt: new Date(now).toISOString() });
      const cur = await byKey(o.id); if (cur.orderState !== 'CANCELLED') await call('POST', `/order/orders/${encodeURIComponent(o.pos.id)}/cancel?printOrderSheet=true`, { cancelledReason: '단체주문 취소' });
    },
  };
}
