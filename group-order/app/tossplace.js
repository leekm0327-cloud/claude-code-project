import { isTrial } from './public/shared/core.js';
// 토스 포스에 주문을 넣고 주문서를 뽑습니다. (토스플레이스 Open API)
// 메뉴는 포스에 등록된 상품과 묶지 않고 '임의 상품'으로 보냅니다.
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
      const zero = { listPrice: 0, discountAmount: 0, serviceChargeAmount: 0, tipAmount: 0, taxAmount: 0, supplyAmount: 0, taxExemptAmount: 0, totalAmount: 0 };
      const { id } = await call('POST', '/order/orders?printOrderSheet=true', { order: { orderKey: `CHECK-${now}`, orderNumber: '시험', openedAt: new Date(now).toISOString(), memo: '단체주문 연결 확인. 만들지 마세요.', lineItems: [{ diningOption: 'PICKUP', targetType: 'AD_HOC', quantity: 1, item: { title: '연결 확인', category: { title: '단체주문 시험' } }, itemPrice: { title: '기본', priceType: 'FIXED', priceUnit: 1, priceValue: 0, isTaxFree: false, taxInclusive: true } }], chargePrice: zero }, payments: [] });
      try { await call('POST', `/order/orders/${encodeURIComponent(id)}/cancel?printOrderSheet=false`, { cancelledReason: '연결 확인' }); return { cleared: true }; } catch { return { cleared: false }; }
    },
    async send(o, now) {
      const trial = isTrial(o), list = trial ? 0 : o.subtotal ?? o.total; // 체험 주문은 매출에 잡히지 않게 0원, 결제 기록 없이 넣습니다.
      const net = trial ? 0 : o.payment.amount - o.payment.refunded, supplyAmount = Math.round(net / 1.1), taxAmount = net - supplyAmount;
      const money = { taxAmount, supplyAmount, taxExemptAmount: 0, tipAmount: 0 };
      const body = {
        order: {
          orderKey: o.id, orderNumber: o.id.slice(-6), openedAt: new Date(now).toISOString(),
          memo: [trial && '체험 주문, 만들지 마세요', `단체 ${o.time} ${o.way === 'delivery' ? `배달 ${o.addr}` : '픽업'}`, o.name, o.receive, ...(o.requests || []), o.memo].filter(Boolean).join(' / ').slice(0, 250),
          lineItems: o.lines.map(l => ({
            diningOption: o.way === 'delivery' ? 'DELIVERY' : 'PICKUP', targetType: 'AD_HOC', quantity: l.qty,
            item: { title: l.label, category: { title: l.kind === 'drink' ? '단체주문 음료' : '단체주문 디저트' } },
            itemPrice: { title: '기본', priceType: 'FIXED', priceUnit: 1, priceValue: trial ? 0 : l.price, isTaxFree: false, taxInclusive: true },
          })),
          chargePrice: { listPrice: list, discountAmount: net - list, serviceChargeAmount: 0, totalAmount: net, ...money },
        },
        payments: trial ? [] : [{ approvedAt: new Date(o.payment.at).toISOString(), amount: net, ...money, pgDetails: { provider: 'NHN KCP', transactionId: o.payment.key.slice(0, 128) } }],
      };
      try { return (await call('POST', '/order/orders?printOrderSheet=true', body)).id; }
      catch (e) { // 답을 못 받았지만 이미 들어갔을 수 있으니, 다시 보내기 전에 찾아봅니다.
        const had = await byKey(o.id).catch(() => null); if (had?.id) return had.id; throw e;
      }
    },
    async cancel(o, now) {
      const list = await call('GET', `/payment/payments/by-order-id?orderId=${encodeURIComponent(o.pos.id)}`);
      for (const p of list) if (!p.cancelledAt) await call('POST', `/payment/payments/${encodeURIComponent(p.id)}/cancel`, { cancelledAt: new Date(now).toISOString() });
      const cur = await byKey(o.id); if (cur.orderState !== 'CANCELLED') await call('POST', `/order/orders/${encodeURIComponent(o.pos.id)}/cancel?printOrderSheet=true`, { cancelledReason: '단체주문 취소' });
    },
  };
}
