// 토스 포스에 주문을 넣고 주문서를 뽑습니다. (토스플레이스 Open API)
// 메뉴는 포스에 등록된 상품과 묶지 않고 '임의 상품'으로 보냅니다.
export function createPlace({ accessKey, secretKey, merchantId, base = 'https://open-api.tossplace.com' }) {
  const root = `${base}/api-public/openapi/v1/merchants/${merchantId}`;
  async function call(method, path, body) {
    const r = await fetch(root + path, { method, signal: AbortSignal.timeout(15000), headers: { 'x-access-key': accessKey, 'x-secret-key': secretKey, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.resultType !== 'SUCCESS') throw Object.assign(new Error(j.error?.reason || `토스 포스 응답 ${r.status}`), { status: r.status });
    return j.success;
  }
  const byKey = id => call('GET', `/order/orders/by-order-key/${encodeURIComponent(id)}`);
  return {
    async send(o, now) {
      const net = o.payment.amount - o.payment.refunded, supplyAmount = Math.round(net / 1.1), taxAmount = net - supplyAmount;
      const money = { taxAmount, supplyAmount, taxExemptAmount: 0, tipAmount: 0 };
      const body = {
        order: {
          orderKey: o.id, orderNumber: o.id.slice(-6), openedAt: new Date(now).toISOString(),
          memo: [`단체 ${o.time} ${o.way === 'delivery' ? `배달 ${o.addr}` : '픽업'}`, o.name, o.receive, ...(o.requests || []), o.memo].filter(Boolean).join(' / ').slice(0, 250),
          lineItems: o.lines.map(l => ({
            diningOption: o.way === 'delivery' ? 'DELIVERY' : 'PICKUP', targetType: 'AD_HOC', quantity: l.qty,
            item: { title: l.label, category: { title: l.kind === 'drink' ? '단체주문 음료' : '단체주문 디저트' } },
            itemPrice: { title: '기본', priceType: 'FIXED', priceUnit: 1, priceValue: l.price, isTaxFree: false, taxInclusive: true },
          })),
          chargePrice: { listPrice: o.subtotal ?? o.total, discountAmount: net - (o.subtotal ?? o.total), serviceChargeAmount: 0, totalAmount: net, ...money },
        },
        payments: [{ approvedAt: new Date(o.payment.at).toISOString(), amount: net, ...money, pgDetails: { provider: '토스페이먼츠', transactionId: o.payment.key.slice(0, 128) } }],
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
