// 주문 한 건의 처음부터 끝까지. 서버와 체험판이 같은 코드를 씁니다.
// store: get(id) byToken(t) save(o) all()   pay: refund(order, amount, reason) about(ref, key, amount)   emit(order, text): 바뀐 내용 알림
import { RULES, phoneOk, bizOk, check, at, addDays, hoursOf, peakOf, slots, say, won, dateOf, lastMove, waysFor, byShop, payMax } from './rules.js';
import { MENU, toLines, tidySettings } from './menu.js';

export const STATUS = {
  inquiry: '문의', review: '주문 확인 중', pay: '확정, 결제 대기', paid: '결제 완료', making: '만드는 중', ready: '준비 완료',
  out: '배달 출발', done: '전달 완료', cancelled: '취소됨', expired: '결제 시한 지남', noshow: '찾아가지 않음',
};
export const PROOFS = ['카드 영수증', '현금영수증', '세금계산서', '필요 없음'];
// 현금영수증과 세금계산서는 계좌이체로 결제했을 때만 발행합니다. 카드로 결제하면 카드 영수증이 대신합니다.
// payment.cash: KCP가 현금영수증을 이미 발행했으면 { no }, 발행했는지 모르면 {}
export const byHand = o => !o.payment?.cash?.no && ['현금영수증', '세금계산서'].includes(o.proof) && !o.payment?.method?.startsWith('카드');
// 매장이 직접 결제받을 때의 방법
export const HAND_PAID = ['계좌 입금', '카드 (매장 결제)'];
export const LIVE = ['paid', 'making', 'ready', 'out'];
export const FAQ = {
  '배달되나요?': '네, 니트커피 주변이라면 어디든 반갑게 가져다드립니다. 12만원부터 주문하실 수 있고 오후 4시까지 받으실 수 있습니다. 배달비는 없습니다.',
  '오늘 주문되나요?': '음료 49잔까지는 받으실 시간 3시간 전에 주문하시면 됩니다. 50잔부터는 전날 오후 3시, 디저트가 있으면 전날 낮 12시까지입니다.',
  '세금계산서 되나요?': '네. 주문하실 때 세금계산서를 고르시고, 확정된 뒤 계좌로 입금하시면 됩니다. 카드로 결제하시면 카드 영수증이 세금계산서를 대신합니다.',
  '취소하면 환불되나요?': '음료만 주문하셨다면 받으실 시간 2시간 전, 디저트가 있으면 전날 오후 3시까지 전액 환불해 드립니다.',
};
const HOUR = 3600000, MINUTE = 60000;
// 헷갈리는 글자(0, O, 1, I)를 뺀 쿠폰 번호. bytes는 8개
export const couponCode = bytes => Array.from(bytes, b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
const tidyCode = v => String(v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
// 손님 휴대전화로 보내는 안내와, 그 안내가 아직 맞는 주문 상태
export const NOTE_FOR = { ok: ['pay'], no: ['cancelled', 'expired'], ready: ['ready'], out: ['out'], time: ['paid', 'making', 'ready'], refund: [...LIVE, 'done', 'cancelled', 'noshow'] };
// 매장 휴대전화로 보내는 알림과, 그 알림이 아직 맞는 주문 상태
const ALERT_FOR = { new: ['review'], late: ['review'], cancel: ['cancelled'] };
export class Stop extends Error { constructor(m, status = 400) { super(m); this.status = status; } }
const stop = (m, s) => { throw new Stop(m, s); };
const text = (v, max, name) => { const s = String(v ?? '').trim(); if (s.length > max) stop(`${name}은 ${max}자까지 적으실 수 있습니다.`); return s; };

// 12월 27일 이전 체험 주문에는 ref가 없어 key도 함께 봅니다.
export const isTrial = o => [o.payment?.ref, o.payment?.key].some(k => String(k || '').startsWith('demo-'));
export function createCore({ store, pay, pos = null, notify = null, settings = () => tidySettings(), emit = () => {}, now = Date.now, newId, newToken, newCode }) {
  // 결제와 취소가 겹쳐 두 번 처리되지 않도록 주문마다 한 번에 하나씩만 실행합니다.
  const locks = new Map();
  const lock = (id, f) => {
    const p = (locks.get(id) || Promise.resolve()).catch(() => {}).then(f);
    locks.set(id, p); const clean = () => locks.get(id) === p && locks.delete(id); p.then(clean, clean); return p;
  };
  const find = id => store.get(id) || stop('주문을 찾을 수 없습니다.', 404);
  const mine = t => (typeof t === 'string' && store.byToken(t)) || stop('주문을 찾을 수 없습니다.', 404);
  const when = o => at(o.date, o.time);
  // 매장이 직접 결제받는 주문. 결제창 한도를 넘거나, 온라인 결제를 아직 연결하지 않았을 때입니다. 한번 그렇게 안내한 주문은 나중에 결제를 연결해도 바뀌지 않습니다.
  const direct = o => !!(o.direct || pay.off || byShop(o.total, o.proof));
  const add = (o, from, t) => { o.messages.push({ from, text: t, at: now() }); };
  const tell = (o, t) => { add(o, 'system', t); store.save(o); emit(o, t); };
  const need = (o, ...s) => s.includes(o.status) || stop(`지금은 '${STATUS[o.status]}' 상태라 할 수 없습니다.`, 409);
  const how = o => o.way === 'delivery' ? `배달받으실 곳은 ${o.addr}입니다` : '매장에서 받으십니다';

  function sameHour(date, time, except) {
    const t = at(date, time);
    return store.all().filter(o => o.id !== except && ['review', 'pay', ...LIVE].includes(o.status) && o.date === date && Math.abs(when(o) - t) < HOUR).reduce((a, o) => a + o.cups, 0);
  }
  // 순서는 접수, 매장 확인, 확정, 결제입니다. 아래는 매장이 확인할 때 눈여겨볼 점입니다.
  function reasons(o) {
    const r = [], [ps, pe] = peakOf(o.date), t = when(o);
    if (o.way === 'delivery') r.push('배달할 곳 확인');
    if (o.cups > RULES.reviewCups) r.push(`${RULES.reviewCups}잔이 넘는 주문`);
    if (byShop(o.total)) r.push(`${won(payMax())}이 넘어 매장에서 직접 결제받기`);
    if (t >= at(o.date, ps) && t <= at(o.date, pe)) r.push('바쁜 시간');
    if (o.cups && o.cups + sameHour(o.date, o.time, o.id) > RULES.hourCups) r.push(`같은 시간 주문이 합해서 ${RULES.hourCups}잔 넘음`);
    return r;
  }
  // 손님 휴대전화로 보낼 안내를 적어 둡니다. 가장 최근 안내 하나만 남기고, 그사이 주문 상태가 바뀌면 보내지 않습니다.
  const plan = (o, kind, why, amount) => { if (notify) o.note = { kind, why: why || null, ...(amount && { amount }), at: now(), tries: 0, next: 0 }; };
  const ring = (o, kind) => { if (notify?.shops) o.alert = { kind, at: now(), tries: 0, next: 0 }; };
  // 결제사나 문자 서비스의 답을 기다리는 사이에 오간 대화를 덮어쓰지 않도록 다시 읽습니다.
  const catchUp = o => { const n = store.get(o.id); for (const k of ['messages', 'seenGuest', 'seenShop', 'reply']) if (n?.[k] !== undefined) o[k] = n[k]; return o; };
  const askPay = o => { o.status = 'pay';
    delete o.closeAt;
    if (direct(o)) { // 돈을 받고도 매장이 누르지 않아 저절로 닫히는 일이 없게, 손님께 알린 마감이 지나도 받기 한 시간 전까지는 둡니다.
      const total = `주문이 확정되었습니다. ${say(when(o))}에 맞춰 준비하겠습니다. 총 ${won(o.total)}`; o.direct = true; o.closeAt = when(o) - HOUR;
      if (settings().payInfo) { o.deadline = Math.min(o.deadline, o.closeAt); plan(o, 'ok'); return tell(o, `${total}을 ${say(o.deadline)}까지 결제해 주세요. 결제 방법은 이 화면에 적어 두었습니다.`); }
      // 적어 둔 결제 안내가 없으면, 화면을 닫은 손님께는 매장의 답이 있다고 알립니다.
      o.deadline = o.closeAt; delete o.note; if (notify) o.reply = { n: o.messages.length + 1, at: now(), tries: 0, next: now() + MINUTE };
      return tell(o, `${total}은 결제 방법을 매장에서 따로 알려 드리겠습니다.`);
    }
    plan(o, 'ok'); tell(o, `주문이 확정되었습니다. ${say(when(o))}에 맞춰 준비하겠습니다. 총 ${won(o.total)}을 ${say(o.deadline)}까지 결제해 주세요.`); };

  // 지금 취소하면 돌려받는 금액
  function quote(o, t = now()) {
    const paid = o.payment ? o.payment.amount - o.payment.refunded : 0;
    const rate = !o.payment || t <= o.freeCancel ? 0 : t <= when(o) - HOUR ? RULES.fees.late : RULES.fees.lastHour;
    const fee = Math.min(paid, Math.floor(o.total * rate));
    return { rate, fee, refund: paid - fee };
  }
  const noShowAt = o => o.desserts ? at(o.date, hoursOf(o.date)[1]) : when(o) + RULES.noShowMin * MINUTE;
  const BY_HAND = '매장에서 직접 받은 돈입니다. 손님께 직접 돌려드린 뒤 직접 환불함을 눌러 주세요.';
  // to: 돌려준 뒤 바뀔 상태. 결제사가 돌려주지 못하면 owed에 남겨 매장이 이어서 처리합니다.
  async function giveBack(o, amount, reason, to = null) {
    if (!o.payment || amount <= 0) return;
    try { if (o.payment.direct) stop(BY_HAND, 409); await pay.refund(o, amount, reason); catchUp(o); }
    catch (e) { catchUp(o); o.owed = { amount, reason, to, at: now(), error: e.message }; store.save(o); emit(o); throw e; }
    gaveBack(o, amount, reason);
  }
  const gaveBack = (o, amount, reason) => { o.payment.refunded += amount; o.payment.refunds.push({ amount, reason, at: now() }); delete o.owed; };
  const settled = o => { if (o.hold) stop('결제 결과를 확인하고 있습니다. 잠시만 기다려 주세요.', 409); if (o.owed) stop('환불을 확인하고 있습니다. 매장에서 이곳으로 알려 드리겠습니다.', 409); };

  // 쿠폰은 그것을 받은 주문 안에 들어 있습니다. 쓴 주문이 돈을 다 돌려받고 끝나면 다시 쓸 수 있습니다.
  const back = o => !o || (['cancelled', 'expired'].includes(o.status) && (!o.payment || o.payment.refunded >= o.payment.amount));
  function coupon(code, total = null, self = null) {
    const k = tidyCode(code), from = k ? store.byCoupon(k) : null, c = from?.review?.coupon;
    if (!c) stop('쿠폰 번호를 확인해 주세요.', 404);
    if (c.usedBy && c.usedBy !== self && !back(store.get(c.usedBy))) stop('이미 쓰신 쿠폰입니다.', 409);
    if (now() > c.until) stop(`${say(c.until).replace(/\).*/, ')')}까지 쓰실 수 있던 쿠폰입니다.`, 409);
    if (total !== null && total < c.min) stop(`이 쿠폰은 ${won(c.min)}부터 쓰실 수 있습니다.`);
    return { from, c };
  }
  function start(input) {
    if (!['pickup', 'delivery'].includes(input?.way)) stop('받는 방법을 골라 주세요.');
    if (!/^\d{4}-\d\d-\d\d$/.test(input.date) || !slots(input.date).includes(input.time)) stop('받으실 날짜와 시간을 다시 골라 주세요.');
    const set = settings(), gone = MENU.filter(m => set.soldOut.includes(m.id) && Object.entries(input.qty || {}).some(([k, n]) => k.split('-')[0] === m.id && Number(n) > 0));
    if (gone.length) stop(`방금 품절된 메뉴가 있습니다: ${gone.map(m => m.name).join(', ')}. 화면을 새로 고치시면 빼고 주문하실 수 있습니다.`, 409); // 말없이 빼면 손님이 모르고 지나칩니다.
    const lines = toLines(input.qty, set), r = check({ ...input, lines, closed: set.closed }, now());
    if (r.problems.length) stop(r.problems[0].text);
    const name = text(input.name, 40, '성함') || stop('성함을 적어 주세요.');
    const phone = text(input.phone, 20, '휴대전화').replace(/\D/g, ''); if (!phoneOk(phone)) stop('휴대전화 번호를 끝까지 적어 주세요.');
    const addr = input.way === 'delivery' ? text(input.addr, 160, '주소') || stop('배달받으실 곳을 적어 주세요.') : '';
    const proof = PROOFS.includes(input.proof) ? input.proof : stop('필요한 증빙을 골라 주세요.');
    const requests = set.requests.filter(x => Array.isArray(input.requests) && input.requests.includes(x));
    const receive = set.receive.length ? (set.receive.includes(input.receive) ? input.receive : stop('받으실 모습을 골라 주세요.')) : '';
    let biz = null, cash = null; const bizNo = () => { const n = text(input.bizNo, 14, '사업자등록번호').replace(/\D/g, ''); return bizOk(n) ? n : stop('사업자등록번호를 다시 확인해 주세요.'); };
    if (proof === '현금영수증') {
      if (!['personal', 'business'].includes(input.cashUse)) stop('현금영수증을 개인용과 사업자용 중에서 골라 주세요.');
      cash = { use: input.cashUse, no: input.cashUse === 'business' ? bizNo() : text(input.cashNo, 20, '현금영수증 번호').replace(/\D/g, '') };
      if (cash.use === 'personal' && !phoneOk(cash.no)) stop('현금영수증 받으실 휴대전화 번호를 끝까지 적어 주세요.');
    }
    if (proof === '세금계산서') {
      biz = { no: bizNo(), company: text(input.bizName, 60, '회사 이름') || stop('회사 이름을 적어 주세요.'), ceo: text(input.bizCeo, 40, '대표자 성함') || stop('대표자 성함을 적어 주세요.'), email: text(input.bizEmail, 100, '이메일') };
      if (!/^\S+@\S+\.\S+$/.test(biz.email)) stop('세금계산서를 받으실 이메일을 확인해 주세요.');
    }
    const cp = input.coupon ? coupon(input.coupon, r.total).c : null;
    return { way: input.way, date: input.date, time: input.time, lines, subtotal: r.total, coupon: cp && { code: cp.code, amount: cp.amount }, total: r.total - (cp?.amount || 0), cups: r.cups, desserts: r.dessert, deadline: r.deadline, freeCancel: r.freeCancel,
      name, phone, addr, proof, biz, cash, requests, receive, memo: text(input.memo, 300, '요청 사항') };
  }
  const blank = () => ({ id: newId(), token: newToken(), createdAt: now(), status: 'inquiry', messages: [], payment: null, seenGuest: 0, seenShop: 0 });

  const guest = {
    order(input) {
      const data = start(input);
      let o = input.token ? store.byToken(input.token) : null;
      if (!o || o.status !== 'inquiry') o = blank();
      Object.assign(o, data, { orderedAt: now() });
      if (o.coupon) { const { from, c } = coupon(o.coupon.code); c.usedBy = o.id; store.save(from); }
      o.why = reasons(o); ring(o, 'new');
      o.status = 'review'; tell(o, `주문을 받았습니다. 받으실 시간은 ${say(when(o))}, ${how(o)}. 매장에서 확인하고 확정되면 이곳으로 알려 드리겠습니다. 결제는 그 뒤에 하시면 됩니다.`);
      return kick(o);
    },
    ask(token, t) {
      const body = text(t, 1000, '메시지') || stop('내용을 적어 주세요.');
      const o = token ? mine(token) : blank();
      if (o.messages.length > 500) stop('메시지가 너무 많습니다. 전화로 문의해 주세요.');
      add(o, 'guest', body);
      if (FAQ[body]) { add(o, 'system', FAQ[body]); if (o.messages.length - o.seenShop === 2) o.seenShop = o.messages.length; }
      store.save(o); emit(o); return o;
    },
    // 화면을 닫은 손님이 주문 번호와 휴대전화로 다시 찾습니다. 어느 쪽이 틀렸는지는 알려 주지 않습니다.
    find(id, phone) {
      const o = store.get(String(id ?? '').replace(/\s/g, '').toUpperCase()), d = v => String(v ?? '').replace(/\D/g, '');
      return o && o.phone && o.status !== 'inquiry' && d(o.phone) === d(phone) ? o : stop('주문 번호와 휴대전화 번호를 다시 확인해 주세요.', 404);
    },
    toPay(token, method) { const o = mine(token); need(o, 'pay'); settled(o); if (direct(o)) stop('이 주문의 결제 방법은 매장에서 따로 알려 드립니다. 채팅이나 전화로 문의해 주세요.'); if (method === 'CARD' && !waysFor(o.total).includes('CARD')) stop(`카드로는 한 번에 ${won(RULES.cardMax)}까지 결제하실 수 있습니다. 계좌이체로 결제해 주세요.`); if (method === 'TRANSFER' && !waysFor(o.total).includes('TRANSFER')) stop('지금은 카드로만 결제하실 수 있습니다.'); if (now() > o.deadline) stop('결제 시한이 지났습니다. 시간을 바꿔 다시 주문해 주세요.', 409); return o; },
    see(token) { const o = mine(token); if (o.seenGuest !== o.messages.length) { o.seenGuest = o.messages.length; store.save(o); emit(o); } return o; },
    peek: token => mine(token), // 읽은 것으로 적지 않고 상태만
    quote: token => quote(mine(token)),
    coupon: code => { const { c } = coupon(code); return { code: c.code, amount: c.amount, min: c.min, until: c.until }; },
    review(token, input) {
      const o = mine(token), stars = Number(input?.stars), body = text(input?.text, 500, '후기'), w = settings().review;
      need(o, 'done'); if (o.review) stop('후기를 이미 남겨 주셨습니다.', 409);
      if (!Number.isInteger(stars) || stars < 1 || stars > 5) stop('별점을 골라 주세요.');
      if (body.length < 10) stop('후기를 열 글자 이상 적어 주세요.');
      let c = null; if (w.on) { do c = { code: newCode(), amount: w.amount, min: w.min, until: at(addDays(dateOf(now()), w.days), '23:59'), usedBy: null }; while (store.byCoupon(c.code)); }
      o.review = { stars, text: body, open: input.open === true, at: now(), seen: false, coupon: c };
      tell(o, c ? `후기 감사합니다. 다음 주문에 쓰실 ${won(c.amount)} 쿠폰을 드립니다. 번호는 ${c.code}입니다.` : '후기 감사합니다.'); return o;
    },
    cancel: token => cancelMine(token).then(kick),
  };
  const cancelMine = token => lock(mine(token).id, async () => {
      const o = mine(token); need(o, 'review', 'pay', 'paid', 'making'); settled(o);
      if (o.payment && now() > when(o)) stop('받으실 시간이 지났습니다. 채팅이나 전화로 알려 주세요.', 409);
      const q = quote(o), hand = !!o.payment?.direct && q.refund > 0;
      // 직접 받은 돈은 바로 돌려드릴 수 없으므로, 주문부터 취소하고 돌려드릴 돈을 매장에 남깁니다.
      if (hand) o.owed = { amount: q.refund, reason: '손님 취소', to: 'cancelled', at: now(), error: BY_HAND };
      else await giveBack(o, q.refund, '손님 취소', 'cancelled').catch(() => stop('환불을 바로 처리하지 못했습니다. 매장에서 확인하고 이곳으로 알려 드리겠습니다.', 502));
      if (o.payment) { if (!hand) o.gone = { was: o.status, at: now() }; ring(o, 'cancel'); } // 매장이 확인했다고 누르거나 직접 돌려드릴 때까지 맨 위에 둡니다.
      o.status = 'cancelled';
      tell(o, !o.payment ? '주문을 취소했습니다.' : hand ? `주문을 취소했습니다. ${q.fee ? `${won(q.fee)}을 빼고 ` : ''}${won(q.refund)}은 매장에서 직접 돌려드립니다. 받으실 방법은 이곳이나 전화로 여쭙겠습니다.` : q.fee ? `주문을 취소했습니다. ${won(q.fee)}을 빼고 ${won(q.refund)}을 환불합니다.` : `주문을 취소했습니다. ${won(q.refund)} 전액을 환불합니다.`);
      return o;
    });

  // approve: 결제사에 승인을 요청하는 함수. 금액과 마감을 먼저 확인한 뒤에만 부릅니다.
  // 토스 포스에는 받는 날 아침, 문 여는 시간에 넣습니다. 당일 주문이면 결제되는 대로 바로 넣습니다.
  // 체험 결제로 만든 주문은 실제 매장의 포스에 저절로 들어가지 않습니다. 매장이 '지금 넣기'를 눌러야 0원으로 들어갑니다.
  const posDue = o => pos && o.payment && !isTrial(o) && LIVE.includes(o.status) && !o.pos?.id && now() >= at(o.date, hoursOf(o.date)[0]) && now() >= (o.pos?.next || 0);
  const posUndo = o => pos && o.status === 'cancelled' && o.pos?.id && !o.pos.cancelled && o.payment.refunded === o.payment.amount && now() >= (o.pos.next || 0);
  const syncPos = (id, force) => lock(id, async () => {
    const o = find(id), undo = posUndo(o); if (!undo && !(posDue(o) || (force && pos && o.payment && LIVE.includes(o.status) && !o.pos?.id))) return o;
    try { if (undo) { await pos.cancel(o, now()); o.pos = { ...o.pos, cancelled: true, error: null }; } else o.pos = { id: String(await pos.send(o, now())), at: now() }; catchUp(o); }
    catch (e) { catchUp(o); const tries = (o.pos?.tries || 0) + 1; o.pos = { ...o.pos, tries, error: e.message, next: now() + Math.min(2 ** tries, 30) * MINUTE }; }
    store.save(o); emit(o); return o;
  });
  // 새 주문은 포스에 '접수 전' 주문으로 따로 넣습니다. 포스에서 접수하거나 거절하면 여기서도 확정하거나 닫고, 확정이 끝난 접수용 주문은 포스에서 치웁니다.
  // 체험 중에는 누구나 주문을 적을 수 있어 저절로 넣지 않고, 매장이 '지금 넣기'를 눌렀을 때만 넣습니다.
  // shortcut: 포스의 답을 1분마다 물어봅니다. 더 빨라야 하면 토스 웹훅으로 바꿉니다.
  const askNew = (o, force) => pos && o.status === 'review' && !o.ask?.id && (force || (!pay.trial && now() >= (o.ask?.next || 0)));
  const askOld = o => pos && o.status !== 'review' && o.ask?.id && !o.ask.end && now() >= (o.ask.next || 0);
  const syncAsk = async (id, force) => {
    let said = null;
    const r = await lock(id, async () => {
      const o = find(id), fresh = askNew(o, force), old = askOld(o); if (!fresh && !old && !(pos && o.status === 'review' && o.ask?.id)) return o;
      let ask; try { ask = fresh ? { id: String(await pos.ask(o, now())), at: now() } : old ? (await pos.askEnd(o), { ...o.ask, end: true, error: null }) : (said = await pos.asked(o), { ...o.ask, error: null }); }
      catch (e) { const tries = (o.ask?.tries || 0) + 1; ask = { ...o.ask, tries, error: e.message, next: now() + Math.min(2 ** tries, 30) * MINUTE }; }
      catchUp(o); if (JSON.stringify(o.ask) !== JSON.stringify(ask)) { o.ask = ask; store.save(o); emit(o); } return o;
    });
    return !said ? r : act(id, said === 'yes' ? 'approve' : 'decline', { reason: '매장 사정으로 이번 주문은 받기 어렵습니다.' }).then(kick);
  };
  // 답이 없으면 이미 나갔을 수 있어 한 번만 더 보내고, 거절되면 네 번까지 보냅니다.
  // note: 주문 안내, reply: 손님이 아직 못 본 매장의 답, alert: 매장 휴대전화로 가는 알림
  const waits = n => notify && n && !n.sent && n.tries < 4 && now() >= n.next;
  const SENDS = {
    note: { due: o => waits(o.note) && NOTE_FOR[o.note.kind].includes(o.status), send: o => notify.send(o.note.kind, o, o.note.why, o.note.amount) },
    reply: { due: o => waits(o.reply) && o.seenGuest < o.reply.n, send: o => notify.send('say', o) },
    alert: { due: o => waits(o.alert) && ALERT_FOR[o.alert.kind].includes(o.status), send: o => notify.alert(o.alert.kind, o) },
  };
  const syncSend = (id, k) => lock(id, async () => {
    const o = find(id); if (!SENDS[k].due(o)) return o; const n = o[k]; let done;
    try { const s = await SENDS[k].send(o); done = { sent: now(), by: s.by, error: null, ...(s.group && { group: s.group, look: now() + MINUTE }) }; }
    catch (e) { const tries = n.tries + (e.unknown ? 2 : 1); done = { tries, error: e.message, next: now() + tries * MINUTE }; }
    catchUp(o); o[k] = { ...n, ...done }; store.save(o); emit(o); return o;
  });
  // 보낸 뒤 실제로 닿았는지 다섯 번까지 봅니다. 닿지 않았으면 보내지 못한 것으로 되돌려 매장이 전화하게 합니다.
  const unseen = n => notify && n?.sent && n.group && now() >= n.look;
  const syncSeen = (id, k) => lock(id, async () => {
    const o = find(id), n = o[k]; if (!unseen(n)) return o; const looks = (n.looks || 0) + 1; let r = null; try { r = await notify.result(n.group); } catch {}
    catchUp(o); if (o[k]?.group !== n.group) return o;
    o[k] = r ? { ...n, group: null, ...(!r.ok && { sent: null, tries: 4, error: r.error }) } : { ...n, looks, look: now() + 2 ** looks * MINUTE, ...(looks >= 5 && { group: null }) };
    store.save(o); if (r) emit(o); return o;
  });
  const kick = o => { if (askNew(o) || askOld(o)) syncAsk(o.id).catch(() => {}); if (posDue(o) || posUndo(o)) syncPos(o.id).catch(() => {}); for (const k in SENDS) if (SENDS[k].due(o)) syncSend(o.id, k).catch(() => {}); else if (unseen(o[k])) syncSeen(o.id, k).catch(() => {}); return o; };
  const confirmPayment = (...x) => settle(...x).then(kick);
  // ref: 결제창을 열 때마다 새로 붙인 번호. 승인을 요청하기 전에 hold를 남겨, 답을 못 받거나 서버가 꺼져도 두 번 결제되지 않게 합니다.
  const record = (o, ref, p) => { o.payment = { key: p.key || ref, ref, amount: o.total, method: p.method, receipt: p.receipt || null, ...(p.direct && { direct: true }), ...(p.cash && { cash: p.cash }), at: now(), refunded: 0, refunds: [] }; delete o.hold; o.status = 'paid'; tell(o, `결제를 확인했습니다. 받으실 시간은 ${say(when(o))}, ${how(o)}.${p.cash?.no ? ' 현금영수증도 발행되었습니다.' : ''}`); return o; };
  const settle = (id, amount, ref, approve) => lock(find(id).id, async () => {
    const o = find(id);
    if (o.payment?.ref === ref) return o;
    need(o, 'pay'); settled(o);
    if (amount !== o.total) stop('결제 금액이 주문 금액과 다릅니다.');
    if (now() > o.deadline) stop('결제 시한이 지났습니다. 시간을 바꿔 다시 주문해 주세요.', 409);
    o.hold = { ref, at: now() }; store.save(o);
    let p; try { p = await approve(o); catchUp(o); } catch (e) {
      catchUp(o);
      if (!e.unknown) { delete o.hold; store.save(o); throw e; }
      tell(o, '결제 결과를 확인하고 있습니다. 다시 결제하지 마시고 잠시만 기다려 주세요. 매장에서 확인하고 이곳으로 알려 드리겠습니다.'); stop('결제 결과를 확인하고 있습니다. 다시 결제하지 마시고 잠시만 기다려 주세요.', 502);
    }
    return record(o, ref, p);
  });

  const shop = {
    list: () => store.all(),
    see(id) { const o = find(id); if (o.seenShop !== o.messages.length || o.review?.seen === false) { o.seenShop = o.messages.length; if (o.review) o.review.seen = true; store.save(o); emit(o); } return o; },
    say(id, t) { const o = find(id); add(o, 'shop', text(t, 1000, '메시지') || stop('내용을 적어 주세요.')); o.seenShop = o.messages.length;
      // 손님이 화면에서 바로 보면 알림을 보내지 않도록 1분 기다립니다. 못 본 답이 쌓여도 알림은 한 번만 보냅니다.
      if (notify && o.phone && !(o.reply && o.seenGuest < o.reply.n)) o.reply = { n: o.messages.length, at: now(), tries: 0, next: now() + MINUTE };
      store.save(o); emit(o, `니트커피: ${o.messages.at(-1).text}`); return o; },
    act: (id, action, arg) => action === 'pos' ? (find(id).status === 'review' ? syncAsk(id, true) : syncPos(id, true)) : act(id, action, arg).then(kick),
  };
  const act = (id, action, arg = {}) => lock(id, async () => {
      const o = find(id); if (!['paidyes', 'paidno', 'regive', 'gaveback', 'proof'].includes(action)) { if (o.hold) stop('결제가 되었는지 먼저 확인해 주세요.', 409); if (o.owed) stop('환불을 먼저 마쳐 주세요.', 409); }
      const move = (from, to, msg) => { need(o, ...from); o.status = to; tell(o, msg); };
      if (action === 'paidyes' || action === 'paidno') { // 승인 결과를 받지 못한 주문. 매장이 KCP 파트너관리자에서 보고 답합니다.
        need(o, 'pay'); if (!o.hold) stop('확인할 결제가 없습니다.', 409);
        if (action === 'paidyes') { const key = String(arg.key ?? '').replace(/\D/g, ''); if (key.length !== 14) stop('KCP 거래번호 14자리를 적어 주세요.'); return record(o, o.hold.ref, { key, ...pay.about?.(o.hold.ref, key, o.total) }); }
        delete o.hold; tell(o, '결제되지 않은 것을 확인했습니다. 다시 결제해 주세요.');
      } else if (action === 'regive' || action === 'gaveback') { // 다시 환불하기, 직접 환불함
        const w = o.owed || stop('돌려드릴 돈이 없습니다.', 409); if (action === 'regive') await giveBack(o, w.amount, w.reason, w.to); else gaveBack(o, w.amount, w.reason);
        if (w.to) o.status = w.to; else if (o.payment.refunded === o.payment.amount && o.status !== 'done') o.status = 'cancelled';
        plan(o, 'refund', w.reason, w.amount);
        tell(o, `${won(w.amount)}을 환불했습니다.${w.to === 'cancelled' ? ' 주문은 취소되었습니다.' : ''}`);
      } else if (action === 'paidself') { // 매장이 직접 돈을 받은 뒤 적습니다.
        need(o, 'pay'); if (!direct(o)) stop('이 주문은 손님이 화면에서 결제하실 수 있습니다.', 409);
        if (!HAND_PAID.includes(arg.method)) stop('받으신 방법을 골라 주세요.');
        return record(o, `${pay.trial ? 'demo' : 'direct'}-${o.id}`, { method: arg.method, direct: true });
      } else if (action === 'ack') { if (!o.gone) stop('확인할 취소가 없습니다.', 409); delete o.gone; store.save(o); emit(o);
      } else if (action === 'approve') {
        need(o, 'review');
        if (now() > when(o) - HOUR) stop('받으실 시간이 너무 가깝습니다. 시간을 바꿔 주세요.');
        o.deadline = Math.max(o.deadline, Math.min(now() + HOUR, when(o) - HOUR)); // 확정한 뒤 결제하실 시간을 한 시간은 드립니다. 받기 한 시간 전은 넘기지 않습니다.
        askPay(o);
      } else if (action === 'decline') { need(o, 'review', 'pay'); const why = text(arg.reason, 200, '이유'); o.status = 'cancelled'; plan(o, 'no', why); tell(o, `말씀하신 주문은 준비가 어렵습니다. ${why}`.trim()); }
      else if (action === 'time') {
        need(o, 'review', 'pay', 'paid');
        if (!/^\d{4}-\d\d-\d\d$/.test(arg.date) || !slots(arg.date).includes(arg.time)) stop('날짜와 시간을 다시 골라 주세요.');
        if (at(arg.date, arg.time) < now()) stop('이미 지난 시간입니다.');
        if (arg.date > lastMove(o, now())) stop(`${say(at(lastMove(o, now()), '00:00')).replace(/\).*/, ')')}까지의 날짜로만 바꿀 수 있습니다.`);
        Object.assign(o, { date: arg.date, time: arg.time });
        const r = check(o, now()); o.freeCancel = r.freeCancel; o.deadline = Math.max(r.deadline, Math.min(now() + HOUR, when(o)));
        if (o.status === 'paid') { plan(o, 'time'); tell(o, `받으실 시간을 ${say(when(o))}로 바꿨습니다.`); } else askPay(o);
      }
      else if (action === 'make') move(['paid'], 'making', '음료와 디저트를 준비하기 시작했습니다.');
      else if (action === 'ready') { need(o, 'paid', 'making'); if (o.way === 'pickup') plan(o, 'ready'); move(['paid', 'making'], 'ready', o.way === 'delivery' ? '포장을 마쳤습니다. 곧 출발합니다.' : `포장을 마쳤습니다. 매장에서 받아 가세요.`); }
      else if (action === 'out') { if (o.way !== 'delivery') stop('배달 주문이 아닙니다.'); need(o, 'ready'); plan(o, 'out'); move(['ready'], 'out', '배달을 출발했습니다. 약속한 시간에 맞춰 도착하겠습니다.'); }
      else if (action === 'done') move(['ready', 'out'], 'done', `전달을 마쳤습니다. 빠진 것이 있으면 이곳에 바로 알려 주세요.${settings().review.on ? ` 후기를 남겨 주시면 다음 주문에 쓰실 ${won(settings().review.amount)} 쿠폰을 드립니다.` : ''}`);
      else if (action === 'noshow') {
        need(o, 'ready', 'paid', 'making');
        if (o.way === 'delivery') stop('배달 주문은 손님과 이야기해 정해 주세요.');
        if (now() < noShowAt(o)) stop(`${say(noShowAt(o))}까지 기다려야 합니다.`);
        const fee = Math.min(o.payment.amount - o.payment.refunded, Math.floor(o.total * RULES.fees.noShow)), back = o.payment.amount - o.payment.refunded - fee;
        await giveBack(o, back, '찾아가지 않음', 'noshow'); o.status = 'noshow'; if (back) plan(o, 'refund', `약속한 시간까지 찾아가지 않으셔서 ${won(fee)}을 뺐습니다.`, back); tell(o, `약속한 시간까지 찾아가지 않으셔서 ${won(fee)}을 빼고 ${won(back)}을 환불합니다.`);
      } else if (action === 'refund') { // 우리 실수. 일부 또는 전부
        const amount = Number(arg.amount), reason = text(arg.reason, 200, '이유') || stop('환불 이유를 적어 주세요.');
        need(o, ...LIVE, 'done');
        if (!Number.isInteger(amount) || amount <= 0 || amount > o.payment.amount - o.payment.refunded) stop('환불할 금액을 확인해 주세요.');
        await giveBack(o, amount, reason);
        if (o.payment.refunded === o.payment.amount && o.status !== 'done') o.status = 'cancelled';
        plan(o, 'refund', reason, amount); tell(o, `${won(amount)}을 환불합니다. ${reason}`);
      } else if (action === 'proof') { need(o, ...LIVE, 'done'); if (o.proofDone || !byHand(o)) stop('이미 발행했거나 따로 발행할 증빙이 없습니다.', 409); o.proofDone = true; tell(o, `${o.proof}${o.proof === '현금영수증' ? '을' : '를'} 발행했습니다.`); }
      else stop('알 수 없는 요청입니다.');
      return o;
    });

  // 1분마다: 결제 시한이 지났거나 확인하지 못한 주문 정리, 늦은 손님에게 알림
  function tick() {
    const t = now();
    for (const o of store.all()) {
      if (locks.has(o.id)) continue;
      if (o.status === 'pay' && !o.hold && t > (o.closeAt || o.deadline)) { o.status = 'expired'; plan(o, 'no', '결제 마감까지 결제가 확인되지 않았습니다.'); tell(o, '결제 시한이 지나 주문이 취소되었습니다. 시간을 바꿔 다시 주문하실 수 있습니다.'); }
      if (o.status === 'review' && t > when(o) - HOUR) { o.status = 'cancelled'; plan(o, 'no', '매장에서 제때 확인하지 못했습니다. 죄송합니다.'); tell(o, '매장에서 제때 확인하지 못해 주문을 받지 못했습니다. 죄송합니다. 시간을 바꿔 다시 주문하시거나 010-8412-0613으로 전화해 주세요.'); }
      if (o.status === 'review' && t > when(o) - 2 * HOUR && notify?.shops && o.alert?.kind !== 'late') { ring(o, 'late'); store.save(o); } // 자동으로 닫히기 한 시간 전에 한 번 더
      if (o.status === 'ready' && o.way === 'pickup' && !o.reminded && t >= when(o) + 10 * MINUTE) { o.reminded = true; tell(o, `주문하신 메뉴가 준비되어 있습니다. ${say(noShowAt(o))}까지 보관합니다. 늦으시면 이곳에 알려 주세요.`); }
      kick(o); if (pos && o.status === 'review' && o.ask?.id) syncAsk(o.id).catch(() => {});
    }
  }
  // 손님에게 보내도 되는 값만 고릅니다.
  const forGuest = o => { const { why, seenShop, proofDone, pos: _, ask, note, reply, alert, gone, payment, hold, owed, closeAt, ...x } = o; return { ...x, checking: !!hold, ...(owed && o.status === 'cancelled' && { owing: owed.amount }), ...(o.status === 'pay' && o.direct && { payInfo: settings().payInfo }), payment: payment && { amount: payment.amount, refunded: payment.refunded, method: payment.method, receipt: payment.receipt } }; };
  return { guest, shop, confirmPayment, tick, quote, noShowAt, forGuest };
}
