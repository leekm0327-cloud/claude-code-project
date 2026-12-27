// 토스페이먼츠 연결. 비밀 키는 이 파일 밖으로 나가지 않습니다.
export function createToss(secretKey, base = 'https://api.tosspayments.com') {
  const auth = 'Basic ' + Buffer.from(secretKey + ':').toString('base64');
  async function call(method, path, body, once) {
    const r = await fetch(base + path, {
      method, signal: AbortSignal.timeout(20000), body: body && JSON.stringify(body),
      headers: { Authorization: auth, 'Content-Type': 'application/json', ...(once && { 'Idempotency-Key': once }) },
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.message || '결제사 응답을 받지 못했습니다.'), { status: 402, code: j.code });
    return j;
  }
  const tidy = p => ({
    key: p.paymentKey, orderId: p.orderId, status: p.status, amount: p.totalAmount, method: p.easyPay?.provider || p.method,
    receipt: p.receipt?.url, refunded: (p.cancels || []).filter(c => c.cancelStatus === 'DONE').reduce((a, c) => a + c.cancelAmount, 0),
  });
  return {
    // 같은 요청이 다시 가도 결제사가 한 번만 처리하도록 고유한 이름을 붙입니다.
    approve: async (paymentKey, orderId, amount) => tidy(await call('POST', '/v1/payments/confirm', { paymentKey, orderId, amount }, `approve-${orderId}-${paymentKey}`.slice(0, 300))),
    find: async paymentKey => tidy(await call('GET', `/v1/payments/${encodeURIComponent(paymentKey)}`)),
    refund: (o, amount, reason) => call('POST', `/v1/payments/${encodeURIComponent(o.payment.key)}/cancel`, { cancelReason: reason, cancelAmount: amount }, `refund-${o.id}-${o.payment.refunded}-${amount}`),
  };
}
