import * as R from '../shared/rules.js';
import { MENU, TEMPS, ITEMS, toLines } from '../shared/menu.js';
import { FAQ, PROOFS } from '../shared/core.js';
import { logoSvg } from './logo.js';
import { esc, node, $$, chat } from './ui.js';

const won = R.won, hour = t => R.say(R.at('2027-01-04', t)).replace(/^.*?\) /, '');
const day = d => R.say(R.at(d, '00:00')).replace(/\).*/, ')');
const HEAD = { inquiry: () => '무엇이든 물어보세요.', review: () => '매장에서 확인하고 있습니다.', pay: () => '결제하시면 주문이 확정됩니다.', paid: o => `${R.say(R.at(o.date, o.time))}에 뵙겠습니다.`, making: () => '지금 만들고 있습니다.', ready: o => o.way === 'delivery' ? '포장을 마쳤습니다. 곧 출발합니다.' : '준비되었습니다. 매장에서 받아 가세요.', out: () => '배달하러 가고 있습니다.', done: () => '맛있게 드세요.', cancelled: () => '취소된 주문입니다.', expired: () => '결제 시한이 지났습니다.', noshow: () => '찾아가지 않으신 주문입니다.' };

export function mountGuest(root, api, { state = {}, onState = () => {}, notice = '' } = {}) {
  let order = null, stop = null, talk = null, tried = false, draft = null;
  const now = () => api.now();
  const top = `<header class="vtop">${logoSvg('mark')}<button type="button" class="link" data-do="ask">문의하기</button></header>`;
  const sheet = node(`<dialog aria-label="문의하기"><div class="sheet"><header><h2>문의하기</h2><button data-x class="link">닫기</button></header><div></div></div></dialog>`);
  const ask = chat($$(sheet, '.sheet>div'), { me: 'guest', quick: Object.keys(FAQ), send: async t => { const o = await api.ask(state.token, t); hold(o); ask.set(o.messages); } });
  $$(sheet, '[data-x]').onclick = () => sheet.close(); sheet.onclick = e => e.target === sheet && sheet.close();

  function hold(o) { order = o; if (state.token !== o.token) { state.token = o.token; onState(state); listen(); } }
  function listen() { stop?.(); stop = state.token ? api.watch(state.token, o => { const was = order?.status; order = o; ask.set(o.messages); if (o.status !== 'inquiry') { if ($$(root, '.order')) paint(was); else showOrder(); } }) : null; }
  function openAsk() { ask.set(order?.messages || []); sheet.showModal(); const l = $$(sheet, '.log'); l.scrollTop = l.scrollHeight; }

  // 주문하기
  function showForm(msg = '') {
    tried = false;
    const today = R.dateOf(now()), days = Array.from({ length: R.RULES.maxDays + 1 }, (_, i) => R.addDays(today, i)).filter(d => R.slots(d).length);
    draft ||= { people: 20, qty: spread(20), way: 'pickup', date: R.addDays(today, 1), time: '15:00', name: '', phone: '', addr: '', proof: PROOFS[0], memo: '', bizNo: '', bizEmail: '' };
    if (!days.includes(draft.date)) draft.date = days[1];
    const f = (k, label, attr = '') => `<div class="field"><label for="g-${k}">${label}</label><input id="g-${k}" data-f="${k}" value="${esc(draft[k])}" ${attr}></div>`;
    const st = (i, label) => `<div class="st" data-st="${i.key}">${label ? `<span>${label}</span>` : ''}<button type="button" data-k="${i.key}" data-d="-1" aria-label="${i.label} 하나 빼기">−</button><input id="g-${i.key}" data-k="${i.key}" inputmode="numeric" aria-label="${i.label} 수량"><button type="button" data-k="${i.key}" data-d="1" aria-label="${i.label} 하나 더하기">+</button></div>`;
    root.innerHTML = `<form class="guest" novalidate><div class="lead">${top}
      <div class="mid"><h1 class="say"><input id="g-people" data-f="people" type="number" min="1" max="999" inputmode="numeric" aria-label="인원" value="${esc(draft.people)}">명이 마실 커피를<br><select id="g-date" data-f="date" aria-label="날짜">${days.map(d => `<option value="${d}">${day(d)}</option>`).join('')}</select> <select id="g-time" data-f="time" aria-label="시간"></select>에<br><select id="g-way" data-f="way" aria-label="받는 방법"><option value="pickup">매장에서</option><option value="delivery">배달로</option></select> 받겠습니다.</h1>
      <p class="hint" data-hint></p>${msg ? `<div class="note" role="alert"><p>${esc(msg)}</p></div>` : ''}<div class="note" data-prob aria-live="polite" hidden></div></div>
      <div class="fabric"><div class="knit" data-knit aria-hidden="true"></div><p data-cups></p></div></div>
      <div class="body"><div class="menu"><h2>무엇을 담을까요 <button type="button" class="link" data-do="sweet"></button></h2>${MENU.map(m => { const it = ITEMS.filter(i => i.id === m.id); return `<div class="mi"><div class="nm">${m.name}<span>${won(m.price)}</span></div><div class="ct">${it.map(i => st(i, i.temp ? TEMPS[i.temp] : '')).join('')}</div></div>`; }).join('')}</div>
      <div class="form"><h2>누구에게 연락드릴까요</h2><div class="pair">${f('name', '성함', 'autocomplete="name" maxlength="40"')}${f('phone', '휴대전화', 'type="tel" autocomplete="tel" maxlength="20"')}</div>
      <div data-addr>${f('addr', '배달받으실 곳', 'autocomplete="street-address" maxlength="120" placeholder="건물 이름과 층"')}</div>
      <div class="field"><label for="g-proof">필요한 증빙</label><select id="g-proof" data-f="proof">${PROOFS.map(p => `<option>${p}</option>`).join('')}</select></div>
      <div class="pair" data-biz>${f('bizNo', '사업자등록번호', 'inputmode="numeric" maxlength="12"')}${f('bizEmail', '세금계산서 받으실 이메일', 'type="email" maxlength="100"')}</div>
      <div class="field"><label for="g-memo">요청 사항</label><textarea id="g-memo" data-f="memo" maxlength="300" placeholder="예: 컵마다 메뉴 이름을 적어 주세요">${esc(draft.memo)}</textarea></div></div>
      <div class="total"><div class="sum"><span>합계</span><b data-total></b></div><dl class="facts" data-when></dl><p class="bad" role="alert" data-err hidden></p><button class="go">주문하기</button>
      <details><summary>취소와 환불</summary><ul><li>음료만 주문하셨다면 받으실 시간 2시간 전까지, 디저트가 있으면 전날 오후 3시까지 전액 환불해 드립니다.</li><li>그 뒤에는 받으실 시간 1시간 전까지 20%, 1시간 안으로 남으면 30%를 빼고 환불해 드립니다.</li><li>음료는 연락 없이 30분이 지나면, 디저트는 그날 영업이 끝날 때까지 찾아가지 않으시면 40%를 빼고 환불해 드립니다.</li></ul></details>
      <p class="sub">니트커피 070-7717-0613<br>서울 중구 소월로2길 30, 상가동 107호</p></div></div>
      <div class="dock"><div><b data-total></b><span class="sub" data-cups></span></div><button class="go">주문하기</button></div></form>`;
    for (const k of ['date', 'way', 'proof']) $$(root, `#g-${k}`).value = draft[k];
    times(); update();
    const form = $$(root, 'form');
    form.oninput = e => { const t = e.target; if (t.dataset.k) draft.qty[t.dataset.k] = clamp(t.value); else if (t.dataset.f) { draft[t.dataset.f] = t.value; if (t.dataset.f === 'people' && clamp(t.value)) draft.qty = spread(clamp(t.value), sweets()); if (t.dataset.f === 'date') times(); } update(); };
    form.addEventListener('focusout', e => e.target.dataset.k && setTimeout(update));
    form.onsubmit = submit;
  }
  const clamp = v => Math.max(0, Math.min(999, Math.floor(Number(v)) || 0));
  const sweets = () => ITEMS.some(i => i.kind === 'dessert' && draft?.qty[i.key]);
  function spread(n, sweet) { const m = Number(R.dateOf(now()).slice(5, 7)), hot = Math.floor(n * (m >= 11 || m <= 3 ? .4 : .2)); return { 'ame-ice': n - hot, 'ame-hot': hot, ...(sweet && { fpl: n }) }; }
  function times() { const s = R.slots(draft.date); if (!s.includes(draft.time)) draft.time = s.includes('15:00') ? '15:00' : s[0]; $$(root, '#g-time').innerHTML = s.map(t => `<option value="${t}">${hour(t)}</option>`).join(''); $$(root, '#g-time').value = draft.time; }
  const missing = () => [[draft.name.trim(), '성함', 'name'], [/^0\d{8,10}$/.test(draft.phone.replace(/\D/g, '')), '휴대전화', 'phone'], [draft.way !== 'delivery' || draft.addr.trim(), '배달받으실 곳', 'addr'], [draft.proof !== '세금계산서' || draft.bizNo.replace(/\D/g, '').length === 10, '사업자등록번호', 'bizNo'], [draft.proof !== '세금계산서' || /^\S+@\S+\.\S+$/.test(draft.bizEmail), '이메일', 'bizEmail']].filter(x => !x[0]);
  function update() {
    const lines = toLines(draft.qty), r = R.check({ ...draft, lines }, now()), q = s => $$(root, s);
    for (const i of ITEMS) { const el = q(`#g-${i.key}`), n = draft.qty[i.key] || 0; if (el !== document.activeElement) el.value = n; q(`[data-st="${i.key}"]`).classList.toggle('on', n > 0); }
    q('#g-people').style.width = `${String(draft.people || 0).length * .6 + .12}em`;
    const co = lines.flatMap(l => Array(l.qty).fill(l.kind === 'dessert' ? 'c' : l.temp === 'hot' ? 'h' : 'i')).slice(0, 400), kn = q('[data-knit]'); // 한 잔에 한 코
    while (kn.children.length > co.length) kn.lastChild.remove(); co.forEach((c, i) => { const e = kn.children[i] || kn.appendChild(document.createElement('i')); e.className = c; });
    for (const e of root.querySelectorAll('[data-total]')) e.textContent = won(r.total);
    for (const e of root.querySelectorAll('[data-cups]')) e.textContent = [r.cups && `음료 ${r.cups}잔`, r.dessert && `디저트 ${r.dessert}개`].filter(Boolean).join(', ') || '메뉴를 골라 주세요';
    q('[data-hint]').textContent = r.short ? `배달은 12만원부터입니다. ${won(r.short)} 남았습니다.` : draft.way === 'delivery' ? '걸어서 10분 안은 배달비 없이 가져다드립니다. 더 먼 곳은 확인해 드립니다.' : '픽업은 한 잔부터 됩니다.';
    q('[data-do=sweet]').textContent = sweets() ? '디저트 빼기' : '디저트도 하나씩';
    q('[data-addr]').hidden = draft.way !== 'delivery'; q('[data-biz]').hidden = draft.proof !== '세금계산서';
    const some = lines.length > 0, bad = r.problems.filter(x => x.code !== 'delivery' && (some || tried)), notes = some ? r.notices : [];
    q('[data-prob]').hidden = !bad.length && !notes.length; q('[data-prob]').innerHTML = bad.map(x => `<div><p class="bad">${esc(x.text)}</p>${x.times.map(t => `<button type="button" class="alt" data-t="${t}">${hour(t)}에 받기</button>`).join('')}</div>`).join('') + notes.map(n => `<p>${esc(n)}</p>`).join('');
    q('[data-when]').innerHTML = some && r.deadline ? `<dt>결제 마감</dt><dd>${R.say(r.deadline)}</dd><dt>전액 환불</dt><dd>${R.say(r.freeCancel)}까지</dd>` : '';
    const miss = tried ? missing() : [], err = q('[data-err]'); err.textContent = !tried ? '' : r.problems[0]?.text || (miss.length ? `아직 비어 있습니다: ${miss.map(x => x[1]).join(', ')}` : ''); err.hidden = !err.textContent;
    return { r, ok: !r.problems.length && !missing().length };
  }
  async function submit(e) {
    e.preventDefault(); tried = true; const { r, ok } = update(), err = $$(root, '[data-err]');
    if (!ok) { const m = missing()[0]; const to = r.problems.length ? $$(root, '.say') : $$(root, `#g-${m[2]}`); to.scrollIntoView({ block: 'center' }); if (!r.problems.length) to.focus({ preventScroll: true }); return; }
    const btns = root.querySelectorAll('.go'); btns.forEach(b => { b.disabled = true; });
    try { hold(await api.order({ ...draft, token: order?.status === 'inquiry' ? state.token : undefined })); showOrder(); scrollTo(0, 0); }
    catch (x) { err.textContent = x.message; err.hidden = false; err.scrollIntoView({ block: 'center' }); btns.forEach(b => { b.disabled = false; }); }
  }

  // 주문한 뒤
  const STEPS = [['접수', ['review', 'pay']], ['확정', ['paid']], ['준비', ['making', 'ready']], ['배달', ['out']], ['전달', ['done']]];
  function showOrder(msg = '') {
    
    root.innerHTML = `<div class="guest done"><div class="lead">${top}<div class="mid"><h1 class="say" data-head tabindex="-1"></h1>${msg ? `<p class="bad" role="alert">${esc(msg)}</p>` : ''}<div class="pays" data-pay hidden><button class="go" data-pay-by="CARD"></button><button class="alt" data-pay-by="TRANSFER">계좌이체로 결제하기</button></div><p class="bad" role="alert" data-err hidden></p></div><ol class="path"></ol></div><div class="body order"><section><h2>매장과 이야기하기</h2><div data-chat></div></section><section><h2>주문 내용</h2><dl class="facts"></dl></section><div data-extra class="acts"></div></div></div>`;
    talk = chat($$(root, '[data-chat]'), { me: 'guest', send: async t => { hold(await api.ask(state.token, t)); talk.set(order.messages); } });
    paint();
  }
  function paint(was) {
    const o = order, q = s => $$(root, s), live = ['review', 'pay', 'paid', 'making', 'ready', 'out', 'done'].includes(o.status), steps = STEPS.filter(s => s[0] !== '배달' || o.way === 'delivery'), at = steps.findIndex(s => s[1].includes(o.status));
    q('[data-head]').textContent = HEAD[o.status](o); q('.path').hidden = !live; q('.path').innerHTML = steps.map((s, i) => `<li class="${i <= at ? 'on' : ''} ${i === at ? 'now' : ''}" ${i === at ? 'aria-current="step"' : ''}><i></i>${s[0]}</li>`).join('');
    q('[data-pay]').hidden = o.status !== 'pay'; q('[data-pay-by=CARD]').textContent = `${won(o.total)} 결제하기`;
    q('.facts').innerHTML = [['주문 번호', o.id], ['받는 시간', R.say(R.at(o.date, o.time))], ['받는 곳', o.way === 'delivery' ? o.addr : '니트커피 매장'], ...o.lines.map(l => [l.label, `${l.qty}${l.kind === 'drink' ? '잔' : '개'}`]), ['합계', won(o.total)], o.status === 'pay' && ['결제 마감', R.say(o.deadline)], o.payment?.refunded && ['환불', won(o.payment.refunded)], ['증빙', o.proof], o.memo && ['요청 사항', o.memo]].filter(Boolean).map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('');
    const rc = o.payment?.receipt; q('[data-extra]').innerHTML = (/^https:\/\//.test(rc || '') ? `<a class="alt" style="display:inline-flex;align-items:center;min-height:44px;color:inherit;text-decoration:none" href="${esc(rc)}" target="_blank" rel="noopener">영수증 보기</a>` : '') + (['review', 'pay', 'paid', 'making'].includes(o.status) ? '<button class="link" data-do="quote">주문 취소하기</button>' : '') + (['cancelled', 'expired', 'done', 'noshow'].includes(o.status) ? '<button class="alt" data-do="again">새로 주문하기</button>' : '');
    talk.set(o.messages); if (was && was !== o.status) q('[data-err]').hidden = true;
  }
  const fail = e => { const el = $$(root, '[data-err]'); if (el) { el.textContent = e.message; el.hidden = false; } };
  root.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b || !root.contains(b)) return; const d = b.dataset;
    if (d.k && d.d) { draft.qty[d.k] = clamp((draft.qty[d.k] || 0) + Number(d.d)); update(); }
    else if (d.t) { draft.time = d.t; $$(root, '#g-time').value = d.t; update(); }
    else if (d.do === 'ask') { if ($$(root, '.order')) { $$(root, '[data-chat]').scrollIntoView({ block: 'center' }); $$(root, '[data-chat] textarea').focus({ preventScroll: true }); } else openAsk(); }
    else if (d.do === 'sweet') { const on = sweets(); for (const i of ITEMS) if (i.kind === 'dessert') draft.qty[i.key] = 0; if (!on) draft.qty.fpl = ITEMS.reduce((a, i) => a + (i.kind === 'drink' ? draft.qty[i.key] || 0 : 0), 0) || clamp(draft.people); update(); }
    else if (d.payBy) { b.disabled = true; try { const o = await api.pay(order, d.payBy); if (o) { order = o; paint('pay'); } } catch (x) { fail(x); } b.disabled = false; }
    else if (d.do === 'quote') { try { const q = await api.quote(state.token); $$(root, '[data-extra]').innerHTML = `<p style="flex-basis:100%">${!order.payment ? '아직 결제 전이라 바로 취소됩니다.' : q.fee ? `지금 취소하시면 ${won(q.fee)}을 빼고 ${won(q.refund)}을 돌려드립니다.` : `지금 취소하시면 ${won(q.refund)} 전액을 돌려드립니다.`}</p><button class="alt" data-do="cancel">취소하기</button><button class="link" data-do="keep">그대로 두기</button>`; } catch (x) { fail(x); } }
    else if (d.do === 'cancel') { b.disabled = true; try { order = await api.cancel(state.token); paint(); } catch (x) { fail(x); paint(); } }
    else if (d.do === 'keep') paint();
    else if (d.do === 'again') { state.token = null; order = null; onState(state); listen(); showForm(); scrollTo(0, 0); }
  });
  root.append(sheet);
  (async () => {
    if (state.token) try { order = await api.see(state.token); ask.set(order.messages); } catch (e) { if (e.status === 404) { state.token = null; onState(state); } }
    listen(); if (order && order.status !== 'inquiry') showOrder(notice); else showForm(notice); document.body.append(sheet);
  })();
  return { refresh() { if (order && order.status !== 'inquiry') { if (!$$(root, '.order')) showOrder(); else paint(); } } };
}
