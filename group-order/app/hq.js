import { createPublicKey, verify } from 'node:crypto';
import { addDays, dateOf } from './public/shared/rules.js';

// 본사 서버만 합계를 읽게 합니다. 본사가 켜질 때마다 새로 만드는 열쇠로 서명하고, 우리는 본사 주소에서 공개 열쇠를 받아 확인합니다.
// 두 서버에 같은 비밀번호를 넣어 둘 필요가 없습니다.
const FRESH = 60000, AGAIN = 10000;
export function createHq({ url, now = Date.now, get = fetch }) {
  let key = null, asked = 0;
  const load = async () => {
    asked = now(); key = null;
    try { const r = await get(url, { redirect: 'error', signal: AbortSignal.timeout(4000) }); if (r.ok) key = createPublicKey({ key: await r.json(), format: 'jwk' }); }
    catch (e) { console.error('본사 열쇠', e.message); }
  };
  return async (time, sign) => {
    if (!/^\d{13}$/.test(time || '') || !/^[\w-]{86}$/.test(sign || '') || Math.abs(now() - Number(time)) > FRESH) return false;
    const ok = () => key?.asymmetricKeyType === 'ed25519' && verify(null, Buffer.from(`group-order\n${time}`), key, Buffer.from(sign, 'base64url'));
    if (ok()) return true;
    if (now() - asked < AGAIN) return false; // 틀린 서명이 몰려도 본사를 연달아 두드리지 않습니다.
    await load(); return ok();
  };
}
// 최근 7일(오늘 포함)에 들어온 주문의 건수와 금액, 매장이 확인할 주문 수. 손님 정보와 주문 번호는 넣지 않습니다.
export function totals(orders, now) {
  const today = dateOf(now), from = addDays(today, -6), day = o => dateOf(o.orderedAt || o.createdAt);
  const kept = orders.filter(o => !['inquiry', 'cancelled', 'expired'].includes(o.status) && day(o) >= from && day(o) <= today);
  return { count: kept.length, amount: kept.reduce((n, o) => n + o.total - (o.payment?.refunded || 0), 0), wait: orders.filter(o => o.status === 'review' || o.hold || o.owed || o.gone).length };
}
