// 니트커피 단체주문 규정. 숫자를 바꾸려면 RULES만 고치면 됩니다.
// 날짜와 시간은 모두 한국 시간 기준입니다.
export const RULES = {
  hours: { weekday: ['07:00', '20:00'], holiday: ['09:00', '20:00'], sunday: ['09:00', '18:00'] }, // 토요일은 공휴일과 같음
  peak: { weekday: ['12:00', '13:30'], weekend: ['14:00', '16:00'] },
  slotMin: 10,           // 받는 시간을 고르는 간격(분)
  peakCups: 30,          // 바쁜 시간에는 이 잔 수부터 받지 않음
  bigCups: 50,           // 이 잔 수부터 전날 마감
  leadHours: 3,          // 50잔 미만 음료: 받기 몇 시간 전까지
  bigDeadline: '15:00',  // 전날
  dessertDeadline: '12:00', // 전날
  earlyDeadline: '17:00',   // 문 연 뒤 3시간 안에 받는 주문. 전날 (제안값)
  openGapCups: 30, openGapMin: 30, // 30잔부터는 문 열고 30분 뒤부터 (제안값)
  freeCancelHours: 2, freeCancelDessert: '15:00',
  deliveryMin: 120000,
  deliveryLast: '16:00', // 배달로 받는 가장 늦은 시간. 매장은 조율해서 더 늦게 옮길 수 있음
  maxDays: 60,
  moveDays: 89,          // 매장이 시간을 바꿀 때, 결제한 날(결제 전이면 오늘)부터 며칠 뒤까지. KCP 조건: 예약 3개월 이내(가장 짧은 3개월이 89일)
  cardMax: 1000000,      // 카드로 한 번에 결제할 수 있는 금액. KCP 조건이 바뀌면 이 숫자만 고칩니다.
  transferMax: 0,        // 결제창 계좌이체로 받을 수 있는 금액. 0이면 닫습니다. KCP의 에스크로 답을 받고 열 때는 2000000(한 계좌에서 하루 200만 원)
  reviewCups: 100,       // 이 잔 수를 넘으면 사람이 확인 (제안값)
  hourCups: 60,          // 같은 한 시간에 이 잔 수를 넘으면 사람이 확인 (제안값)
  noShowMin: 30,         // 음료를 기다리는 시간
  fees: { late: 0.2, lastHour: 0.3, noShow: 0.4 }, // 취소 공제율 (제안값)
  // 평일인 공휴일만. 임시공휴일은 정해지면 추가
  holidays: ['2027-01-01', '2027-02-08', '2027-02-09', '2027-03-01', '2027-05-03', '2027-05-05', '2027-05-13', '2027-07-19',
    '2027-08-16', '2027-09-14', '2027-09-15', '2027-09-16', '2027-10-04', '2027-10-11', '2027-12-27'],
};
const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
export const at = (d, t) => Date.parse(`${d}T${t}:00+09:00`);
const kst = ms => new Date(ms + 9 * HOUR).toISOString();
export const dateOf = ms => kst(ms).slice(0, 10);
export const timeOf = ms => kst(ms).slice(11, 16);
export const addDays = (d, n) => dateOf(at(d, '12:00') + n * DAY);
const dow = d => new Date(`${d}T00:00:00Z`).getUTCDay();
export const dayKind = d => dow(d) === 0 ? 'sunday' : dow(d) === 6 || RULES.holidays.includes(d) ? 'holiday' : 'weekday';
export const hoursOf = d => RULES.hours[dayKind(d)];
export const peakOf = d => dayKind(d) === 'weekday' ? RULES.peak.weekday : RULES.peak.weekend;
export const slots = (d, way) => { const [o, end] = hoursOf(d), c = way === 'delivery' && RULES.deliveryLast < end ? RULES.deliveryLast : end, r = []; for (let t = at(d, o); t <= at(d, c); t += RULES.slotMin * MIN) r.push(timeOf(t)); return r; };
// 시간을 먼저, 분을 다음에 고르도록 나눈 목록: [['07', ['07:00', '07:10', ...]], ...]
export const hoursIn = (d, way) => { const s = slots(d, way); return [...new Set(s.map(t => t.slice(0, 2)))].map(h => [h, s.filter(t => t.startsWith(h))]); };
// '5,000원'은 5000, '5천원'처럼 숫자가 아닌 글이 섞이면 NaN
export const money = v => { const m = /^\s*(\d[\d,]*)\s*원?\s*$/.exec(String(v ?? '')); return m ? Number(m[1].replaceAll(',', '')) : NaN; };
// 사업자등록번호 10자리. 마지막 자리는 앞의 아홉 자리로 계산되어 잘못 적은 번호를 거릅니다.
export const bizOk = v => { const n = [...String(v ?? '').replace(/\D/g, '')].map(Number); return n.length === 10 && (10 - ([1, 3, 7, 1, 3, 7, 1, 3, 5].reduce((a, w, i) => a + w * n[i], 0) + Math.floor(n[8] * 5 / 10)) % 10) % 10 === n[9]; };
export const phoneOk = v => /^(010\d{8}|0(?!10)\d{8,10})$/.test(String(v ?? '').replace(/\D/g, ''));
// 매장이 옮길 수 있는 가장 늦은 날짜
export const lastMove = (o, now) => addDays(dateOf(o.payment?.at ?? now), RULES.moveDays);
export const won = n => n.toLocaleString('ko-KR') + '원';
// 이 금액을 결제창에서 받을 수 있는 방법. 비어 있으면 매장이 직접 결제받습니다.
export const waysFor = total => [total <= RULES.cardMax && 'CARD', RULES.transferMax && total <= RULES.transferMax && 'TRANSFER'].filter(Boolean);
// 결제창 계좌이체를 닫은 동안 현금영수증과 세금계산서는 매장 계좌로 입금받습니다.
export const byShop = (total, proof) => !waysFor(total).length || (!waysFor(total).includes('TRANSFER') && ['현금영수증', '세금계산서'].includes(proof));
export const payMax = () => Math.max(RULES.cardMax, RULES.transferMax);
export const say = ms => { const d = dateOf(ms), [h, m] = timeOf(ms).split(':').map(Number);
  return `${+d.slice(5, 7)}월 ${+d.slice(8)}일(${'일월화수목금토'[dow(d)]}) ${h === 12 ? '낮' : h < 12 ? '오전' : '오후'} ${h % 12 || 12}시${m ? ` ${m}분` : ''}`; };

// lines: [{kind:'drink'|'dessert', price, qty}]
// closed: 매장이 정한 임시 휴무일 ['2027-02-06', ...]
export function check({ way, date, time, lines, closed = [] }, now) {
  const sum = f => lines.reduce((a, l) => a + f(l), 0);
  const total = sum(l => l.price * l.qty), cups = sum(l => l.kind === 'drink' ? l.qty : 0), dessert = sum(l => l.kind === 'dessert' ? l.qty : 0);
  const out = { total, cups, dessert, problems: [], notices: [], deadline: null, freeCancel: null, short: 0 };
  const no = (code, text, times) => out.problems.push({ code, text, times: times || [] });
  if (!cups && !dessert) no('empty', '메뉴를 골라 주세요.');
  if (way === 'delivery' && total < RULES.deliveryMin) { out.short = RULES.deliveryMin - total;
    if (total) no('delivery', `배달은 ${won(RULES.deliveryMin)}부터 받습니다. ${won(out.short)} 더 담으시거나 PICK UP으로 바꿔 주세요.`); }
  if (!date || !time) { no('when', '받으실 날짜와 시간을 골라 주세요.'); return out; }

  if (closed.includes(date)) { no('closed', '이날은 매장이 쉽니다. 다른 날짜를 골라 주세요.'); return out; }
  const when = at(date, time), [open, close] = hoursOf(date), eve = addDays(date, -1);
  if (when < at(date, open) || when > at(date, close)) { no('closed', `이날은 ${open}부터 ${close}까지 엽니다.`); return out; }
  if (way === 'delivery' && time > RULES.deliveryLast) no('closed', `배달은 ${say(at(date, RULES.deliveryLast)).replace(/^.*?\) /, '')}까지입니다. 더 이른 시간을 고르시거나 PICK UP으로 바꿔 주세요.`);
  if (date > addDays(dateOf(now), RULES.maxDays)) no('far', `${RULES.maxDays}일 안의 날짜만 고르실 수 있습니다.`);

  const limits = [];
  if (dessert) limits.push(at(eve, RULES.dessertDeadline));
  if (cups >= RULES.bigCups) limits.push(at(eve, RULES.bigDeadline));
  if (when < at(date, open) + RULES.leadHours * HOUR) limits.push(at(eve, RULES.earlyDeadline));
  limits.push(when - RULES.leadHours * HOUR);
  out.deadline = Math.min(...limits);
  out.freeCancel = dessert ? at(eve, RULES.freeCancelDessert) : when - RULES.freeCancelHours * HOUR;
  if (now > out.deadline) no('late', `이 주문은 ${say(out.deadline)}에 마감되었습니다. 더 뒤의 날짜나 시간을 골라 주세요.`);

  const [ps, pe] = peakOf(date);
  if (when >= at(date, ps) && when <= at(date, pe)) {
    if (cups >= RULES.peakCups) no('peak', `${ps}~${pe}에는 ${RULES.peakCups}잔 이상 준비가 어렵습니다.`,
      [timeOf(at(date, ps) - RULES.slotMin * MIN), timeOf(at(date, pe) + RULES.slotMin * MIN)].filter(t => slots(date, way).includes(t)));
    else out.notices.push('바쁜 시간이라 매장에서 시간을 조율해 연락드릴 수 있습니다.');
  }
  const ready = at(date, open) + RULES.openGapMin * MIN;
  if (cups >= RULES.openGapCups && when < ready) no('opening', `${RULES.openGapCups}잔부터는 ${timeOf(ready)}부터 받으실 수 있습니다.`, [timeOf(ready)]);
  return out;
}
