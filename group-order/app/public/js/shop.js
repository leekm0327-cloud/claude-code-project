import * as R from '../shared/rules.js';
import { HAND_PAID, STATUS, LIVE, NOTE_FOR, isTrial, byHand } from '../shared/core.js';
import { BEANS, MENU } from '../shared/menu.js';
import { logoSvg } from './logo.js';
import { esc, $$, chat, tel, stars, bizNo } from './ui.js';

const won = R.won, MAKE = 0.5, WRAP = 10, WALK = 10; // 한 잔 30초(30잔 15분), 포장과 이동은 10분씩으로 잡은 어림값
const unread = o => o.messages.slice(o.seenShop).filter(m => m.from === 'guest').length;
const waiting = o => ['inquiry', 'review', 'pay', ...LIVE].includes(o.status) && o.messages.at(-1)?.from === 'guest';
// 돈이 걸린 일이 끝나지 않은 주문. 승인은 보통 몇 초면 끝나므로 1분이 지난 것만 봅니다.
const lost = o => o.note && !o.note.sent && o.note.tries >= 4 && NOTE_FOR[o.note.kind].includes(o.status); // 끝내 보내지 못한 안내
const money = (o, t) => o.owed ? '환불 확인' : o.hold && t - o.hold.at > 60000 ? '결제 확인' : lost(o) ? '알림 실패' : '';
const loud = (o, t) => o.status === 'review' || !!o.gone || !!money(o, t); // 처리할 때까지 1분마다 소리로 알릴 주문
const fresh1 = o => o.review?.seen === false;
const when = o => R.at(o.date, o.time), startAt = o => when(o) - (o.cups * MAKE + WRAP + (o.way === 'delivery' ? WALK : 0)) * 60000;
// 발행할 때 옮겨 적을 내용
// KCP 결제창에서 현금영수증이 나갔거나 나갔을 수 있을 때, 두 번 발행하지 않도록 알립니다.
const twice = o => { const c = o.payment?.cash; return !c || o.proofDone ? '' : c.no ? `KCP가 현금영수증을 이미 발행했습니다(승인번호 ${c.no}). ${o.proof === '세금계산서' ? '세금계산서를 함께 발행하면 매출이 두 번 잡힙니다. 손님과 먼저 이야기해 주세요.' : '따로 발행하지 마세요.'}` : '결제창에서 현금영수증이 나갔을 수 있습니다. 증빙을 발행하기 전에 KCP 파트너관리자에서 먼저 확인해 주세요.'; };
const proofSay = o => !byHand(o) ? '' : o.cash ? `현금영수증 ${o.cash.use === 'business' ? `사업자 지출증빙용 ${bizNo(o.cash.no)}` : `개인 소득공제용 ${tel(o.cash.no)}`}` : o.biz ? `세금계산서 ${[o.biz.company, o.biz.ceo && `대표 ${o.biz.ceo}`, bizNo(o.biz.no), o.biz.email].filter(Boolean).join(', ')}` : o.proof;
export const slip = o => `<div class="slip"><h3>${R.say(when(o)).replace(') ', ')<br>')}</h3><p>${o.way === 'delivery' ? `배달, ${esc(o.addr)}` : '매장 픽업'}</p><hr><ul>${o.lines.map(l => `<li><span>${esc(l.label)}</span><span>${l.qty}</span></li>`).join('')}</ul>${o.cups && o.lines.length > 1 ? `<p class="cups"><span>음료 합계</span><span>${o.cups}잔</span></p>` : ''}${o.receive || o.requests?.length || o.memo ? `<hr><p>${esc([o.receive && `받는 모습: ${o.receive}`, ...(o.requests || []), o.memo].filter(Boolean).join('\n'))}</p>` : ''}<hr><p>${esc(o.name)} ${tel(o.phone)}\n${won(o.total)} ${o.payment ? '결제 완료' : '결제 전'}${o.coupon ? ` (쿠폰 ${won(o.coupon.amount)} 뺌)` : ''}\n증빙: ${esc(o.payment?.cash?.no ? '현금영수증 (KCP 발행함)' : o.payment && !byHand(o) && o.proof !== '필요 없음' ? '카드 영수증' : o.proof)}\n${esc(o.id)}</p></div>`;

export function mountShop(root, api, { state = {}, print = null } = {}) {
  let closed = []; api.settings().then(s => { closed = s.closed; }, () => {});
  let orders = new Map(), talk = null, seenPaid = null, form = '';
  root.innerHTML = `<div class="shop"><nav class="list" aria-label="주문 목록"><header>${logoSvg('mark')}<span class="sub" data-day></span><span class="tools"><button class="link" data-revs>후기</button><button class="link" data-set>설정</button></span></header><div data-rows></div>${print ? '<label class="set"><input type="checkbox" data-auto>결제되면 주문서 자동 출력</label>' : ''}</nav><main class="det"></main></div><div class="watch"><p data-line role="alert" hidden>연결이 끊겨 새 주문이 보이지 않을 수 있습니다. 다시 연결하고 있습니다.</p><button type="button" data-sound hidden>새 주문 소리가 꺼져 있습니다. 눌러서 켜기</button></div>`;
  const shell = $$(root, '.shop'), det = $$(root, '.det'), cur = () => orders.get(state.id), auto = $$(root, '[data-auto]');
  if (auto) { try { auto.checked = localStorage.getItem('auto') === '1'; } catch {} auto.onchange = () => { try { localStorage.setItem('auto', auto.checked ? '1' : '0'); } catch {} }; }

  function rows() {
    const had = document.activeElement?.closest?.('.row')?.dataset.id;
    const all = [...orders.values()], today = R.dateOf(api.now()), by = (a, b) => when(a) - when(b), used = new Set();
    const groups = [['먼저 볼 것', all.filter(o => o.status === 'review' || o.gone || unread(o) || waiting(o) || fresh1(o) || money(o, api.now())).sort((a, b) => !!(b.gone || money(b, api.now())) - !!(a.gone || money(a, api.now())) || a.createdAt - b.createdAt)], ['오늘', all.filter(o => LIVE.includes(o.status) && o.date <= today).sort(by)], ['다가오는 주문', all.filter(o => LIVE.includes(o.status)).sort(by)], ['결제 기다리는 중', all.filter(o => o.status === 'pay').sort(by)], ['지난 주문과 문의', all.sort((a, b) => b.createdAt - a.createdAt)]];
    $$(root, '[data-day]').textContent = R.say(R.at(today, '00:00')).replace(/\).*/, ')');
    $$(root, '[data-rows]').innerHTML = groups.map(([name, list]) => { list = list.filter(o => !used.has(o.id)); list.forEach(o => used.add(o.id)); return list.length ? `<h2>${name}</h2>${list.slice(0, 60).map(o => `<button class="row" data-id="${esc(o.id)}" aria-current="${o.id === state.id}"><b>${o.date ? o.date === today ? esc(o.time) : esc(o.date.slice(5).replace('-', '.')) : '문의'}</b><span>${esc(o.name || '손님')}</span><span class="${money(o, api.now()) || o.gone || unread(o) || waiting(o) || o.status === 'review' ? 'new' : fresh1(o) ? 'star' : 'sub'}">${money(o, api.now()) || (o.gone ? '손님 취소' : unread(o) ? `새 메시지 ${unread(o)}` : waiting(o) ? '답장 전' : fresh1(o) ? `새 후기 ${o.review.stars}점` : STATUS[o.status])}</span>${o.lines ? `<span class="sub more">${[o.date !== today && o.time, o.cups && `${o.cups}잔`, o.desserts && `디저트 ${o.desserts}개`, o.way === 'delivery' ? '배달' : '픽업', o.status === 'paid' && `${R.timeOf(startAt(o))} 시작`].filter(Boolean).join(', ')}</span>` : ''}</button>`).join('')}` : ''; }).join('') || '<p class="none sub">아직 주문이 없습니다. 손님이 주문하면 바로 나타납니다.</p>';
    if (had) $$(root, `.row[data-id="${had}"]`)?.focus({ preventScroll: true });
    const n = all.reduce((a, o) => a + unread(o) + loud(o, api.now()), 0); if (api.title !== false) document.title = n ? `(${n}) 니트커피 주문` : '니트커피 주문';
  }
  const NEXT = { review: [['approve', '주문 확정하기'], ['time', '시간 바꾸기'], ['decline', '어렵다고 답하기']], pay: [['time', '시간 바꾸기'], ['decline', '주문 닫기']], paid: [['make', '만들기 시작'], ['time', '시간 바꾸기'], ['refund', '환불하기']], making: [['ready', '포장 완료'], ['refund', '환불하기']], ready: [['done', '전달 완료'], ['noshow', '안 찾아가심'], ['refund', '환불하기']], out: [['done', '전달 완료'], ['refund', '환불하기']], done: [['refund', '환불하기']] };
  function acts(o) {
    const due = o.owed ? [...(o.payment.direct ? [] : [['regive', '다시 환불하기']]), ['gaveback', '직접 환불함']] : o.hold ? [['paidyes', '결제되었습니다'], ['paidno', '결제되지 않았습니다']] : o.gone ? [['ack', '확인했습니다']] : null; if (due) return due.map(([k, t]) => `<button class="alt" data-act="${k}">${t}</button>`).join('');
    let a = [...(NEXT[o.status] || [])]; if (o.status === 'ready' && o.way === 'delivery') a = [['out', '배달 출발'], ['refund', '환불하기']];
    if (o.status === 'pay' && o.direct) a.unshift(['paidself', '직접 결제받음']);
    if (o.payment && !o.proofDone && byHand(o) && [...LIVE, 'done'].includes(o.status)) a.push(['proof', `${o.proof} 발행함`]);
    const main = !['done', 'pay'].includes(o.status);
    return a.map(([k, t], i) => `<button class="${i || !main ? 'alt' : 'go'}" data-act="${k}">${t}</button>`).join('');
  }
  function hm(date, time) { // 시와 분을 따로 고르고, 합친 값은 name=time으로 보냅니다.
    const hs = R.hoursIn(date), [h, l] = hs.find(x => x[0] === time.slice(0, 2)) || hs[0], t = l.includes(time) ? time : l[0], opt = (v, text, on) => `<option value="${v}" ${on ? 'selected' : ''}>${text}</option>`;
    return `<span class="hm"><span class="field"><label for="s-h">시</label><select id="s-h">${hs.map(x => opt(x[0], R.say(R.at(date, x[0] + ':00')).replace(/^.*?\) /, ''), x[0] === h)).join('')}</select></span><span class="field"><label for="s-m">분</label><select id="s-m">${l.map(x => opt(x.slice(3), x.slice(3) + '분', x === t)).join('')}</select></span></span><input type="hidden" id="s-time" name="time" value="${t}">`;
  }
  const FORMS = {
    paidself: o => `<p style="flex:1 1 100%">${won(o.total)}을 이미 받으셨을 때만 누르세요. 손님께 결제를 확인했다고 알립니다.</p><div class="field"><label for="s-method">받으신 방법</label><select id="s-method" name="method">${HAND_PAID.map(x => `<option>${x}</option>`).join('')}</select></div><button class="go">결제받았다고 기록하기</button>`,
    paidyes: () => '<div class="field"><label for="s-key">KCP 거래번호 14자리</label><input id="s-key" name="key" inputmode="numeric" autocomplete="off" maxlength="20" required></div><button class="go">결제 확인하기</button>',
    paidno: () => '<p style="flex:1 1 100%">KCP 파트너관리자에 이 주문의 승인이 없을 때만 누르세요. 손님이 다시 결제할 수 있게 됩니다.</p><button class="go">결제되지 않았다고 알리기</button>',
    gaveback: o => `<p style="flex:1 1 100%">${won(o.owed.amount)}을 ${o.payment.direct ? '계좌나 매장 카드 단말기로' : 'KCP 파트너관리자나 계좌로'} 이미 돌려드렸을 때만 누르세요. 여기서는 돈이 나가지 않습니다.</p><button class="go">환불했다고 기록하기</button>`,
    time: o => { const t = R.dateOf(api.now()), ds = Array.from({ length: 31 }, (_, i) => R.addDays(t, i)).filter(d => R.slots(d).length && d <= R.lastMove(o, api.now())); return `<div class="field"><label for="s-date">날짜</label><select id="s-date" name="date">${ds.map(d => `<option value="${d}" ${d === o.date ? 'selected' : ''}>${R.say(R.at(d, '00:00')).replace(/\).*/, ')')}${closed.includes(d) ? ' 휴무' : ''}</option>`).join('')}</select></div><div class="field" data-hm>${hm(o.date, o.time)}</div><button class="go">${o.status === 'review' ? '이 시간으로 확정하기' : '이 시간으로 바꾸기'}</button>`; },
    make: o => `<p style="flex:1 1 100%">${R.say(when(o)).replace(/\).*/, ')')} 주문입니다. 지금 시작할까요?</p><button class="go">지금 시작하기</button>`,
    decline: o => `<div class="field"><label for="s-reason">손님께 드릴 말씀</label><input id="s-reason" name="reason" maxlength="200" value="${o.status === 'review' ? '그 시간에는 주문이 몰려 있습니다.' : ''}"></div><button class="go">답하고 주문 닫기</button>`,
    refund: o => `<div class="field"><label for="s-amount">금액 (최대 ${won(o.payment.amount - o.payment.refunded)})</label><input id="s-amount" name="amount" inputmode="numeric" autocomplete="off" placeholder="예: 5,000" required></div><div class="field"><label for="s-reason">손님께 보일 이유</label><input id="s-reason" name="reason" maxlength="200" required placeholder="예: 라떼 한 잔이 빠졌습니다."></div><button class="go" data-refund>환불하기</button>`,
    noshow: () => '<p style="flex:1 1 100%">40%를 빼고 나머지를 바로 환불합니다.</p><button class="go">환불하고 닫기</button>',
  };
  let shownId = null, conf = null, dirty = false, acted = 0; const drafts = new Map(); // 적다 만 답장과 설정
  function detail() {
    if (shownId !== state.id && talk) { drafts.set(shownId, talk.text()); talk = null; }
    if (shownId === 'set' && state.id !== 'set' && dirty) { conf = document.createDocumentFragment(); conf.append(...det.childNodes); }
    const o = cur(); shell.classList.toggle('open', !!o || ['set', 'revs'].includes(state.id));
    if (state.id === 'revs') return reviews();
    if (!o && state.id === 'set') return settings();
    if (!o) { shownId = null; det.innerHTML = '<p class="empty">왼쪽에서 주문을 고르세요.</p>'; return; }
    if (shownId !== o.id) {
      shownId = o.id; form = ''; acted = 0;
      det.innerHTML = `<div><button class="link back" data-back>목록으로</button><h1 data-h tabindex="-1"></h1><p class="sub" data-s></p></div><div><p class="bad" data-due hidden style="margin:0 0 14px"></p><div class="acts" data-acts></div><p class="sub" style="margin-top:12px"><span data-note></span> <span data-pos></span> <button class="link" data-posgo data-act="pos">지금 넣기</button></p><form class="ask" data-form hidden style="margin-top:12px"></form><p class="bad" role="alert" data-err hidden></p></div><div class="two"><section><h2 style="margin-bottom:14px">손님과 이야기하기</h2><div data-chat></div></section><section data-paper><div data-rv></div><h2 style="margin-bottom:14px">주문서</h2><div data-slip></div>${print ? '<button class="alt" data-print style="margin-top:14px">출력하기</button>' : ''}</section></div>`;
      talk = chat($$(det, '[data-chat]'), { me: 'shop', fill: true, text: drafts.get(o.id) || '', quick: ['확인하고 바로 말씀드리겠습니다.', ...(o.way === 'delivery' ? ['몇 층으로 가져다드리면 될까요?', '5분 뒤 도착합니다.'] : [])], send: async t => take(await api.say(o.id, t)) });
      }
    if ((unread(o) || fresh1(o)) && root.offsetParent !== null && !document.hidden) api.see(o.id).then(take, () => {});
    const q = s => $$(det, s), has = !!o.lines;
    q('[data-h]').textContent = has ? `${R.say(when(o))} ${o.way === 'delivery' ? '배달' : '픽업'}` : '주문 전 문의'; q('[data-s]').textContent = [has && `${o.name} ${tel(o.phone)}`, STATUS[o.status], o.status === 'review' && o.why.length && `확인할 것: ${o.why.join(', ')}`, o.status === 'paid' && `${R.timeOf(startAt(o))}에 만들기 시작하면 맞습니다`, has && proofSay(o), o.payment?.refunded && `환불 ${won(o.payment.refunded)}`].filter(Boolean).join('. ');
    q('[data-due]').hidden = !(o.owed || o.hold || o.gone || (o.status === 'pay' && o.direct)); q('[data-due]').textContent = o.owed ? `${won(o.owed.amount)}을 아직 돌려드리지 못했습니다. ${o.owed.error}${o.payment.direct ? '' : ' 계좌이체는 결제한 날이 지나면 바로 취소되지 않을 수 있습니다.'}` : o.hold ? `결제 승인 결과를 받지 못했습니다. KCP 파트너관리자에서 주문번호 ${o.hold.ref}를 찾아 결제가 되었는지 골라 주세요.` : o.status === 'pay' && o.direct ? `매장에서 직접 결제받는 주문입니다. ${o.closeAt > o.deadline ? `손님께는 ${R.say(o.deadline)}까지 결제해 달라고 알렸습니다.` : '손님이 결제 방법을 모르시면 채팅이나 전화로 알려 주세요.'} 돈을 받으면 직접 결제받음을 눌러 주세요. ${R.say(o.closeAt || o.deadline)}까지 누르지 않으면 주문이 취소됩니다.` : o.gone ? (o.gone.was === 'making' ? '만드는 중에 손님이 취소했습니다. 만들기를 멈춰 주세요.' : '결제까지 마친 손님이 취소했습니다. 준비하지 않으셔도 됩니다.') : '';
    const want = acts(o); if (q('[data-acts]').dataset.was !== want) { q('[data-acts]').innerHTML = want; q('[data-acts]').dataset.was = want; } // 누르는 중에 다시 그리지 않도록
     q('[data-note]').textContent = noteText(o); q('[data-note]').className = lost(o) || twice(o) ? 'bad' : ''; q('[data-pos]').textContent = posText(o); q('[data-posgo]').hidden = !(api.pos && (o.status === 'review' ? !o.ask?.id : o.payment && LIVE.includes(o.status) && !o.pos?.id)); q('[data-paper]').hidden = !has; talk.set(o.messages);
    if (has) q('[data-slip]').innerHTML = slip(o); q('[data-rv]').innerHTML = o.review ? `<h2 style="margin-bottom:14px">손님 후기</h2>${rv(o)}` : '';
  }
  const noteText = o => [twice(o), guestNote(o), o.reply && !o.reply.sent && o.reply.tries >= 4 && o.seenGuest < o.reply.n ? `손님이 답을 아직 못 보셨고 알림톡도 보내지 못했습니다. ${o.reply.error}` : '', o.alert?.error && !o.alert.sent ? `매장 휴대전화로 알리지 못했습니다. ${o.alert.error}` : ''].filter(Boolean).join(' ');
  const guestNote = o => !o.note || !NOTE_FOR[o.note.kind].includes(o.status) ? '' : o.note.sent ? `손님께 ${o.note.by}으로 안내를 보냈습니다.` : o.note.error ? `손님께 안내를 보내지 못했습니다. ${o.note.error} ${lost(o) ? '전화로 직접 알려 주세요.' : '자동으로 다시 보냅니다.'}` : '';
  const posText = o => api.pos && o.status === 'review' ? (o.ask?.error ? `토스 포스와 이어지지 않았습니다: ${o.ask.error}` : o.ask?.id ? '토스 포스에 접수 전 주문으로 넣었습니다. 포스에서 접수하시면 1분 안에 여기서도 확정됩니다.' : '토스 포스에는 아직 넣지 않았습니다.') : !o.payment || !api.pos ? '' : o.pos?.cancelled ? '토스 포스에서도 취소했습니다.' : o.status === 'cancelled' && o.pos?.id && o.payment.refunded === o.payment.amount ? (o.pos.error ? `토스 포스에서 취소하지 못했습니다: ${o.pos.error} 자동으로 다시 시도합니다. 급하면 포스에서 직접 취소해 주세요.` : '토스 포스에서 취소하는 중입니다.') : o.pos?.id ? (o.payment.refunded ? '토스 포스에 넣은 뒤 일부를 환불했습니다. 포스 매출은 직접 맞춰 주세요.' : '토스 포스에 넣고 주문서를 뽑았습니다.') : o.pos?.error ? `토스 포스에 넣지 못했습니다: ${o.pos.error}.${isTrial(o) ? '' : ' 자동으로 다시 시도합니다.'}` : LIVE.includes(o.status) ? o.payment.direct && !isTrial(o) ? '직접 결제받은 주문이라 토스 포스에는 받는 날 문 여는 시간에 0원으로 들어갑니다. 매출은 포스에 따로 넣어 주세요.' : isTrial(o) ? '체험 주문이라 토스 포스에 자동으로 들어가지 않습니다. 누르면 0원으로 들어가고 주문서가 나옵니다.' : '토스 포스에는 받는 날 문 여는 시간에 자동으로 들어갑니다.' : '';
  const rv = o => { const v = o.review; return `<div class="rv"><p><span class="stars" role="img" aria-label="별점 ${v.stars}점">${stars(v.stars)}</span></p><p>${esc(v.text)}</p><p class="sub">${[v.coupon ? `${won(v.coupon.amount)} 쿠폰을 드린 후기` : '', v.open ? '소개해도 좋다고 하셨습니다' : '소개는 허락하지 않으셨습니다'].filter(Boolean).join('. ')}</p></div>`; };
  function reviews() {
    shownId = 'revs'; const l = [...orders.values()].filter(o => o.review).sort((a, b) => b.review.at - a.review.at), avg = l.reduce((a, o) => a + o.review.stars, 0) / l.length;
    det.innerHTML = `<div><button class="link back" data-back>목록으로</button><h1>후기</h1><p class="sub">${l.length ? `${l.length}개, 평균 ${avg.toFixed(1)}점. 밖에 소개하실 때는 쿠폰을 드린 후기라는 점을 앞에 적어 주세요.` : '아직 후기가 없습니다. 전달을 마친 손님 화면에 후기 쓰는 곳이 나타납니다.'}</p></div>${l.map(o => `<div class="rvrow">${rv(o)}<button class="link" data-id="${esc(o.id)}">${esc(o.name)}, ${R.say(when(o)).replace(/\).*/, ')')}</button></div>`).join('')}`;
  }
  async function settings() {
    if (shownId === 'set') return; shownId = 'set'; if (conf) { det.replaceChildren(conf); conf = null; return; } dirty = false; const s = await api.settings(); if (state.id !== 'set') return;
    det.innerHTML = `<div><button class="link back" data-back>목록으로</button><h1>설정</h1></div><form class="conf" data-conf><section><h2>임시 휴무일</h2><p class="sub">넣은 날짜에는 새 주문을 받지 않습니다. 하루만 쉬면 앞 칸만 고르세요.</p><div class="off"><div class="field"><label for="x-from">쉬는 날</label><input id="x-from" type="date" min="${R.dateOf(api.now())}"></div><div class="field"><label for="x-to-day">이날까지 (여러 날일 때)</label><input id="x-to-day" type="date" min="${R.dateOf(api.now())}"></div><button type="button" class="alt" data-offadd>넣기</button></div><p class="bad" role="alert" data-offerr hidden></p><div class="chips" data-offs></div><p class="bad" data-offhas role="status" hidden></p></section><section><h2>품절</h2><p class="sub">고른 메뉴는 다시 풀 때까지 어느 날짜로도 새 주문을 받지 않습니다.</p><div class="solds">${MENU.map(m => `<label class="set flat"><input type="checkbox" name="sold" value="${m.id}" ${s.soldOut.includes(m.id) ? 'checked' : ''}>${m.name}</label>`).join('')}</div></section><section><h2>원두</h2>${BEANS.map(b => `<div class="cb"><label class="set"><input type="checkbox" name="on-${b.id}" ${s.beans[b.id].on ? 'checked' : ''}>${b.name}</label><div class="field"><label for="x-${b.id}">한 잔에 더 받을 금액</label><input id="x-${b.id}" name="ex-${b.id}" inputmode="numeric" value="${s.beans[b.id].extra}"></div></div>`).join('')}</section><section><h2>미리 저장해 둔 요청</h2><div class="field"><label for="x-req">한 줄에 하나씩, 12개까지</label><textarea id="x-req" name="requests" rows="8">${esc(s.requests.join('\n'))}</textarea></div></section><section><h2>받으실 모습</h2><div class="field"><label for="x-rec">한 줄에 하나씩, 4개까지. 비워 두면 손님에게 보이지 않습니다</label><textarea id="x-rec" name="receive" rows="4">${esc(s.receive.join('\n'))}</textarea></div></section><section><h2>직접 결제받을 때의 안내</h2><div class="field"><label for="x-pay">손님이 화면에서 결제할 수 없는 주문을 확정하면 그 손님에게만 보입니다. 입금받을 계좌나 매장에서 결제하는 방법을 적어 주세요</label><textarea id="x-pay" name="payInfo" rows="4" maxlength="300">${esc(s.payInfo)}</textarea></div></section><section><h2>후기 쿠폰</h2><label class="set flat"><input type="checkbox" name="rv-on" ${s.review.on ? 'checked' : ''}>후기를 쓰신 손님께 쿠폰 드리기</label><div class="tri"><div class="field"><label for="x-rva">쿠폰 금액</label><input id="x-rva" name="rv-amount" inputmode="numeric" value="${s.review.amount}"></div><div class="field"><label for="x-rvm">이 금액부터 쓸 수 있음</label><input id="x-rvm" name="rv-min" inputmode="numeric" value="${s.review.min}"></div><div class="field"><label for="x-rvd">쓸 수 있는 날수</label><input id="x-rvd" name="rv-days" inputmode="numeric" value="${s.review.days}"></div></div></section><section><h2>토스 포스</h2><p data-place role="status">연결을 확인하고 있습니다.</p><button type="button" class="alt" data-sample hidden>시험 주문서 뽑기</button></section><section><h2>손님 알림</h2><p data-notes role="status">연결을 확인하고 있습니다.</p><div class="notetest" data-notetest hidden><div class="field"><label for="x-kind">시험으로 보낼 안내</label><select id="x-kind">${Object.entries(NOTES).filter(([k]) => k !== 'shop').map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></div><div class="field"><label for="x-to">받을 휴대전화</label><input id="x-to" type="tel" autocomplete="tel"></div><button type="button" class="alt" data-notego>시험으로 보내기</button></div></section><div class="acts save"><button class="go">저장하기</button><p data-saved role="status"></p></div></form>`;
    offs = s.closed.filter(d => d >= R.dateOf(api.now())); showOffs(); place(); notes();
  }
  // 임시 휴무일. 넣고 뺀 뒤 저장하기를 눌러야 적용됩니다.
  let offs = []; const dayName = d => R.say(R.at(d, '00:00')).replace(/\).*/, ')');
  function showOffs(msg = '') {
    $$(det, '[data-offs]').innerHTML = offs.map(d => `<span class="own"><span>${dayName(d)}</span><button type="button" data-offdel="${d}" aria-label="${dayName(d)} 휴무 빼기">×</button></span>`).join('');
    const e = $$(det, '[data-offerr]'), h = $$(det, '[data-offhas]'), had = [...orders.values()].filter(o => ['review', 'pay', ...LIVE].includes(o.status) && offs.includes(o.date)); e.textContent = msg; e.hidden = !msg;
    h.hidden = !had.length; h.textContent = `이미 받은 주문이 ${had.length}건 있습니다: ${had.map(o => `${dayName(o.date)} ${o.name}`).join(', ')}. 휴무일로 넣어도 취소되지 않으니 손님께 따로 알려 주세요.`;
  }
  function addOffs() {
    const from = $$(det, '#x-from').value, to = $$(det, '#x-to-day').value || from, today = R.dateOf(api.now()); if (!from) return showOffs('쉬는 날을 골라 주세요.');
    if (from < today) return showOffs('오늘이나 그 뒤의 날짜를 골라 주세요.'); if (to < from) return showOffs('끝나는 날이 쉬는 날보다 빠릅니다.');
    const all = new Set(offs); for (let d = from; d <= to; d = R.addDays(d, 1)) { all.add(d); if (all.size > 100) return showOffs('휴무일은 100일까지 넣을 수 있습니다.'); }
    offs = [...all].sort(); $$(det, '#x-from').value = $$(det, '#x-to-day').value = ''; dirty = true; showOffs();
  }
  const NOTES = { ok: '주문 확정', no: '주문 취소', ready: '준비 완료', out: '배달 출발', time: '시간 변경', refund: '환불', say: '매장 답장', shop: '매장 알림' };
  async function notes() { // 설정 화면의 손님 알림 상태
    const p = $$(det, '[data-notes]'); let s; try { s = await api.noteCheck(); } catch (e) { s = { on: true, error: e.message }; }
    p.className = s.on && !s.ok ? 'bad' : ''; $$(det, '[data-notetest]').hidden = !s.ok; if (s.shops && !$$(det, '#x-kind [value=shop]')) $$(det, '#x-kind').insertAdjacentHTML('beforeend', '<option value="shop">매장 새 주문 알림 (정해 둔 매장 번호로)</option>');
    p.textContent = s.demo ? '체험판에서는 알림톡을 보내지 않습니다.' : !s.on ? '아직 연결하지 않았습니다. 서버 설정에 솔라피 연결 키와 발신번호를 넣으면 연결됩니다.' : !s.ok ? `연결하지 못했습니다. ${s.error}` : `솔라피에 연결되었습니다. 잔액 ${won(s.balance)}. ${s.kakao.length ? `${s.kakao.map(k => NOTES[k]).join(', ')} 알림톡을 보냅니다.` : ''}${Object.keys(NOTES).some(k => !s.kakao.includes(k)) ? ` ${Object.keys(NOTES).filter(k => !s.kakao.includes(k)).map(k => NOTES[k]).join(', ')} 알림톡은 아직 승인되지 않아 보내지 않습니다.` : ''} ${!s.kakao.includes('shop') ? '' : s.shops ? `새 주문과 손님 취소는 매장 휴대전화 ${s.shops}대로도 알립니다.` : '매장 휴대전화는 아직 정하지 않아 새 주문을 이 화면에서만 알립니다.'}${s.live ? '' : ' 지금은 체험 모드라 손님께는 보내지 않습니다.'}`;
  }
  async function place() { // 설정 화면의 토스 포스 상태
    const p = $$(det, '[data-place]'); let s; try { s = await api.posCheck(); } catch (e) { s = { on: true, error: e.message }; }
    p.className = s.on && !s.ok ? 'bad' : ''; $$(det, '[data-sample]').hidden = !s.ok;
    p.textContent = s.demo ? '체험판에서는 실제 포스에 연결하지 않습니다.' : !s.on ? '아직 연결하지 않았습니다. 서버 설정에 토스 포스 연결 키와 가맹점 ID를 넣으면 연결됩니다.' : s.ok ? `${s.name} 매장에 연결되었습니다. 결제된 주문은 받는 날 문 여는 시간에 들어갑니다.` : `연결하지 못했습니다. ${s.error}`;
  }
  const touched = new Map();
  function take(o) { touched.set(o.id, Date.now()); orders.set(o.id, o); rows(); if (o.id === state.id || state.id === 'revs') detail(); }
  function live(o) { const old = orders.get(o.id), fresh = unread(o) > (old ? unread(old) : 0) || (loud(o, api.now()) && !(old && loud(old, api.now()))); const sheet = o.status === 'paid' && o.payment && !seenPaid.has(o.id); if (o.payment) seenPaid.add(o.id); take(o); if (sheet && auto?.checked) print(slip(o)); if (fresh || sheet) beep(); }
  // 브라우저는 화면을 한 번 누르기 전에는 소리를 내지 않습니다. 꺼져 있으면 켜는 단추를 보입니다.
  let ac; const mute = () => { $$(root, '[data-sound]').hidden = !ac || ac.state === 'running'; }; try { ac = new AudioContext(); ac.onstatechange = mute; setTimeout(mute, 500); } catch {}
  const beep = () => { if (ac?.state !== 'running') return; for (const [i, hz] of [660, 880, 660].entries()) { const g = ac.createGain(), s = ac.createOscillator(), t = ac.currentTime + i * .25; s.frequency.value = hz; g.gain.setValueAtTime(.2, t); g.gain.exponentialRampToValueAtTime(.001, t + .22); s.connect(g).connect(ac.destination); s.start(t); s.stop(t + .22); } };
  root.addEventListener('pointerdown', () => { if (ac && ac.state !== 'running') ac.resume().catch(() => {}); });
  const run = async (action, arg) => { const er = $$(det, '[data-err]'); try { const o = await api.act(state.id, action, arg); acted = Date.now(); form = ''; $$(det, '[data-form]').hidden = true; er.hidden = true; take(o); ($$(det, '[data-acts] .go') || $$(det, '[data-h]')).focus({ preventScroll: true }); } catch (e) { er.textContent = e.message; er.hidden = false; } };
  root.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if ('revs' in d) { state.id = 'revs'; rows(); detail(); if (innerWidth <= 900) scrollTo(0, 0); }
    else if ('set' in d) { state.id = 'set'; rows(); detail(); if (innerWidth <= 900) scrollTo(0, 0); }
    else if (d.id) { state.id = d.id; rows(); detail(); if (innerWidth <= 900) scrollTo(0, 0); $$(det, '[data-h]').focus({ preventScroll: true }); }
    else if ('sample' in d) { b.disabled = true; const p = $$(det, '[data-place]'); try { const s = await api.posSample(); p.className = ''; p.textContent = s.cleared ? '시험 주문서를 보냈습니다. 매장 프린터에서 나왔는지 확인해 주세요. 0원 주문은 바로 취소했습니다.' : '시험 주문서를 보냈지만 취소하지 못했습니다. 포스에서 ‘연결 확인’ 주문을 취소해 주세요.'; } catch (er) { p.className = 'bad'; p.textContent = er.message; } setTimeout(() => { b.disabled = false; }, 3000); }
    else if ('notego' in d) { b.disabled = true; const p = $$(det, '[data-notes]'); try { const s = await api.noteSample($$(det, '#x-kind').value, $$(det, '#x-to').value); p.className = ''; p.textContent = `${s.shops ? `매장 휴대전화 ${s.shops.replace('/', '대로 보냈습니다. 정해 둔 번호는 ')}대입니다` : `${s.by}으로 보냈습니다`}. 휴대전화에서 확인해 주세요.`; } catch (er) { p.className = 'bad'; p.textContent = er.message; } setTimeout(() => { b.disabled = false; }, 3000); }
    else if ('offadd' in d) { addOffs(); $$(det, '[data-saved]').textContent = ''; }
    else if (d.offdel) { offs = offs.filter(x => x !== d.offdel); dirty = true; showOffs(); $$(det, '#x-from').focus({ preventScroll: true }); }
    else if ('back' in d) { state.id = null; rows(); detail(); }
    else if (d.act) { if (Date.now() - acted < 900) return; const f = $$(det, '[data-form]'); if (FORMS[d.act] && (d.act !== 'make' || cur().date > R.dateOf(api.now()))) { if (form === d.act) { form = ''; f.hidden = true; } else { form = d.act; f.innerHTML = FORMS[d.act](cur()); f.hidden = false; } } else { b.disabled = true; await run(d.act); } }
    else if ('print' in d) print(slip(cur()));
  });
  root.addEventListener('change', e => { // 날짜나 시를 바꾸면 고를 수 있는 분도 함께 바뀝니다.
    if (!['date', 's-h', 's-m'].includes(e.target.name || e.target.id)) return; const v = s => $$(det, s).value, id = e.target.id;
    $$(det, '[data-hm]').innerHTML = hm(v('#s-date'), `${v('#s-h')}:${v('#s-m')}`); if (id !== 's-date') $$(det, '#' + id).focus({ preventScroll: true });
  });
  root.addEventListener('input', e => { if (e.target.closest('[data-conf]') && !e.target.closest('[data-notetest]')) dirty = true; if (e.target.closest('[data-form]')) $$(det, '[data-err]').hidden = true; if (e.target.id === 's-amount') { const n = R.money(e.target.value); $$(det, '[data-refund]').textContent = n > 0 ? `${won(n)} 환불하기` : '환불하기'; } });
  root.addEventListener('submit', async e => { if (e.target.matches('[data-conf]')) { e.preventDefault(); const x = new FormData(e.target), p = $$(det, '[data-saved]'); try { if ($$(det, '#x-from').value) addOffs(); if (!$$(det, '[data-offerr]').hidden) { $$(det, '[data-offerr]').scrollIntoView({ block: 'center' }); return; } await api.saveSettings({ closed: offs, soldOut: x.getAll('sold'), beans: Object.fromEntries(BEANS.map(b => [b.id, { on: x.has('on-' + b.id), extra: R.money(x.get('ex-' + b.id)) }])), review: { on: x.has('rv-on'), ...Object.fromEntries(['amount', 'min', 'days'].map(k => [k, R.money(x.get('rv-' + k))])) }, requests: x.get('requests').split('\n'), receive: x.get('receive').split('\n'), payInfo: x.get('payInfo') }); closed = offs; dirty = false; shownId = null; await settings(); const ok = $$(det, '[data-saved]'); ok.textContent = '저장했습니다. 새 주문부터 적용됩니다.'; $$(det, '[data-conf] .go').focus({ preventScroll: true }); } catch (er) { p.className = 'bad'; p.textContent = er.message; } return; } if (!e.target.matches('[data-form]')) return; e.preventDefault(); const x = Object.fromEntries(new FormData(e.target)); if ('amount' in x) { x.amount = R.money(x.amount); if (!(x.amount > 0)) { const er = $$(det, '[data-err]'); er.textContent = '금액은 숫자로만 적어 주세요. 예: 5,000'; er.hidden = false; $$(det, '#s-amount').focus(); return; } } run(form, x); });
  // 연결이 살아 있어 보여도 놓친 것이 있을 수 있어 1분마다 목록을 다시 받습니다. 놓친 주문은 방금 온 것처럼 알립니다.
  const up = { live: true, list: true }; let warn; const line = (k, ok) => { up[k] = ok; if (up.live && up.list) { clearTimeout(warn); warn = null; $$(root, '[data-line]').hidden = true; } else warn ??= setTimeout(() => { $$(root, '[data-line]').hidden = false; }, 4000); };
  const load = async () => {
    const from = Date.now(); let list; try { list = await api.list(); } catch (e) { if (e.status === 401) location.reload(); else line('list', false); return; } line('list', true);
    if (seenPaid) { for (const o of list) if (!(touched.get(o.id) >= from) && JSON.stringify(orders.get(o.id)) !== JSON.stringify(o)) live(o); rows(); return; }
    orders = new Map(list.map(o => [o.id, o])); seenPaid = new Set(list.filter(o => o.payment).map(o => o.id)); rows(); detail();
  };
  load().then(() => api.watch(live, load, ok => line('live', ok))); setInterval(async () => { await load(); if ([...orders.values()].some(o => loud(o, api.now()))) beep(); }, 60000);
  // 휴대전화는 다른 화면을 보는 동안 연결과 소리를 멈춥니다. 돌아오면 바로 다시 받습니다.
  document.addEventListener('visibilitychange', () => { detail(); if (!document.hidden) { ac?.resume().catch(() => {}); load(); } });
  return { refresh: load };
}
