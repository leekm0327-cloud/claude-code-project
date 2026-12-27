import * as R from '../shared/rules.js';
import { MENU, TEMPS, BEANS, itemsOf, toLines } from '../shared/menu.js';
import { FAQ, PROOFS } from '../shared/core.js';
import { logoSvg } from './logo.js';
import { esc, node, $$, chat, keep } from './ui.js';

const won = R.won, clock = t => { const [h, m] = t.split(':'); return `${h % 12 || 12}:${m}`; }, full = (d, t) => R.say(R.at(d, t));
const clamp = v => Math.max(0, Math.min(999, Math.floor(Number(v)) || 0));
const HEAD = { inquiry: () => '무엇이든 물어보세요.', review: () => '매장에서 확인하고 있습니다.', pay: () => '결제하시면 주문이 확정됩니다.', paid: o => `${R.say(R.at(o.date, o.time))}에 뵙겠습니다.`, making: () => '지금 만들고 있습니다.', ready: o => o.way === 'delivery' ? '포장을 마쳤습니다. 곧 출발합니다.' : '준비되었습니다. 매장에서 받아 가세요.', out: () => '배달하러 가고 있습니다.', done: () => '맛있게 드세요.', cancelled: () => '취소된 주문입니다.', expired: () => '결제 시한이 지났습니다.', noshow: () => '찾아가지 않으신 주문입니다.' };

const FOOT = `<footer><p>니트커피<br>서울 중구 소월로2길 30, 남산트라팰리스 상가동 107호<br>070-7717-0613, knitcoffee00@gmail.com</p><p>대표 이강민<br>사업자등록번호 714-21-01743<br>통신판매업 2024-서울중구-0555</p></footer>`;

export function mountGuest(root, api, { state = {}, onState = () => {}, notice = '' } = {}) {
  let order = null, stop = null, talk = null, tried = false, draft = null, set = api.settings();
  const now = () => api.now(), today = () => R.dateOf(now());
  const bar = `<header class="bar">${logoSvg('mark')}<button type="button" class="link" data-do="ask">문의하기</button></header>`;
  const sheet = node(`<dialog aria-label="문의하기"><div class="sheet"><header><h2>문의하기</h2><button data-x class="link">닫기</button></header><div></div></div></dialog>`);
  const ask = chat($$(sheet, '.sheet>div'), { me: 'guest', quick: Object.keys(FAQ), send: async t => { const o = await api.ask(state.token, t); hold(o); ask.set(o.messages); } });
  $$(sheet, '[data-x]').onclick = () => sheet.close(); sheet.onclick = e => e.target === sheet && sheet.close();
  function hold(o) { order = o; if (state.token !== o.token) { state.token = o.token; onState(state); listen(); } }
  function listen() { stop?.(); stop = state.token ? api.watch(state.token, o => { const was = order?.status; order = o; ask.set(o.messages); if (o.status !== 'inquiry') { if ($$(root, '.after')) paint(was); else showOrder(); } }) : null; }
  function openAsk() { ask.set(order?.messages || []); sheet.showModal(); const l = $$(sheet, '.log'); l.scrollTop = l.scrollHeight; }

  // 주문하기
  const spread = (n, sweet) => { const m = Number(today().slice(5, 7)), hot = Math.floor(n * (m >= 11 || m <= 3 ? .4 : .2)); return { [`ame-ice-${draft.split.ame[0]}`]: n - hot, [`ame-hot-${draft.split.ame[0]}`]: hot, ...(sweet && { fpl: n }) }; };
  const sweets = () => MENU.some(i => i.kind === 'dessert' && draft.qty[i.id]);
  const lines = () => toLines(draft.qty, set);
  const issue = (date, time) => { const l = lines(); return R.check({ way: 'pickup', date, time, lines: l.length ? l : [{ kind: 'drink', price: 1, qty: 1 }] }, now()).problems[0]; };
  const open = d => R.slots(d).some(t => !issue(d, t));
  function showForm(msg = '') {
    tried = false; set = api.settings(); const on = BEANS.filter(b => set.beans[b.id].on);
    if (!draft) { draft = { people: 20, split: {}, way: 'pickup', date: R.addDays(today(), 1), time: '15:00', name: '', phone: '', addr: '', proof: PROOFS[0], memo: '', bizNo: '', bizEmail: '', requests: [], mine: [], receive: '' }; draft.fresh = true; }
    for (const m of MENU) if (m.kind === 'drink') { const s = (draft.split[m.id] || []).filter(id => on.some(b => b.id === id)); draft.split[m.id] = s.length ? s : [on[0].id]; }
    if (draft.fresh) { draft.fresh = false; draft.qty = spread(20); }
    while (!R.slots(draft.date).length || draft.date < today()) draft.date = R.addDays(draft.date, 1); draft.page = undefined;
    if (!R.slots(draft.date).includes(draft.time)) draft.time = R.slots(draft.date)[0];
    const f = (k, label, attr = '') => `<div class="field"><label for="g-${k}">${label}</label><input id="g-${k}" data-f="${k}" value="${esc(draft[k])}" ${attr}></div>`;
    root.innerHTML = `${bar}<form class="page" novalidate><div class="main">
      ${msg ? `<p class="note bad" role="alert">${esc(msg)}</p>` : ''}
      <section class="hero"><h1><label for="g-people">몇 분이 드시나요</label></h1><div class="big"><button type="button" class="rnd" data-p="-1" aria-label="한 명 줄이기">−</button><input id="g-people" data-f="people" inputmode="numeric" maxlength="3" value="${draft.people}"><button type="button" class="rnd" data-p="1" aria-label="한 명 늘리기">+</button></div><div class="jump">${[10, 20, 30, 50, 100].map(n => `<button type="button" data-n="${n}">${n}명</button>`).join('')}</div></section>
      <section id="when"><h2>언제 받으시나요</h2><div class="cal" data-cal></div><div data-times></div><div data-prob aria-live="polite"></div></section>
      <section id="menu"><h2>어떤 음료를 드릴까요</h2><div data-drinks></div></section>
      <section><h2>디저트도 함께 드릴까요</h2><button type="button" class="link" data-do="sweet"></button><div data-sweets></div></section>
      <section><h2>어떻게 받으시나요</h2><div class="ways" role="group" aria-label="받는 방법"><button type="button" data-way="pickup"><b>매장에서 받기</b><span>한 잔부터</span></button><button type="button" data-way="delivery"><b>배달로 받기</b><span>12만원부터, 배달비 없음</span></button></div>
        <div data-addr>${f('addr', '배달받으실 곳', 'autocomplete="street-address" maxlength="120" placeholder="건물 이름과 층"')}<p class="sub">걸어서 10분 안을 기준으로 가져다드립니다. 더 먼 곳은 확인해 드립니다.</p></div>
        ${set.receive.length ? `<div class="recv" role="group" aria-label="받으실 모습">${set.receive.map((x, i) => `<button type="button" data-recv="${i}">${esc(x)}</button>`).join('')}</div>` : api.draft ? '<div class="slots"><div></div><div></div></div><p class="sub">포장과 배달 방법이 정해지면 여기에 실제 사진이 들어가고, 손님이 미리 보고 고르게 됩니다.</p>' : ''}</section>
      <section><h2>부탁하실 것이 있나요</h2><div class="chips" data-reqs></div><div class="field"><label for="g-memo">직접 적기</label><textarea id="g-memo" data-f="memo" maxlength="150">${esc(draft.memo)}</textarea></div><button type="button" class="link" data-do="save" hidden>다음에도 쓰게 저장하기</button></section>
      <section><h2>누구에게 연락드릴까요</h2><div class="pair">${f('name', '성함', 'autocomplete="name" maxlength="40"')}${f('phone', '휴대전화', 'type="tel" autocomplete="tel" maxlength="20"')}</div>
        <div class="field"><label for="g-proof">필요한 증빙</label><select id="g-proof" data-f="proof">${PROOFS.map(p => `<option>${p}</option>`).join('')}</select></div>
        <div class="pair" data-biz>${f('bizNo', '사업자등록번호', 'inputmode="numeric" maxlength="12"')}${f('bizEmail', '세금계산서 받으실 이메일', 'type="email" maxlength="100"')}</div></section>
      </div><aside class="side"><div class="bill"><h2 data-when></h2><p data-where></p><dl class="facts" data-lines></dl><div class="sum"><span>합계</span><b data-total></b></div><dl class="facts sub" data-due></dl><p class="bad" role="alert" data-err hidden></p><button class="go">주문하기</button>
      <details><summary>취소와 환불</summary><ul><li>음료만 주문하셨다면 받으실 시간 2시간 전까지, 디저트가 있으면 전날 오후 3시까지 전액 환불해 드립니다.</li><li>그 뒤에는 받으실 시간 1시간 전까지 20%, 1시간 안으로 남으면 30%를 빼고 환불해 드립니다.</li><li>음료는 연락 없이 30분이 지나면, 디저트는 그날 영업이 끝날 때까지 찾아가지 않으시면 40%를 빼고 환불해 드립니다.</li></ul></details></div></aside>
      <div class="dock"><div><b data-total></b><span class="sub" data-dock></span></div><button class="go">주문하기</button></div></form>${FOOT}`;
    $$(root, '#g-proof').value = draft.proof; drinks(); update();
    const form = $$(root, 'form');
    form.oninput = e => { const t = e.target; if (t.dataset.k) draft.qty[t.dataset.k] = clamp(t.value); else if (t.dataset.f === 'people') people(t.value); else if (t.dataset.f) draft[t.dataset.f] = t.value; update(); };
    form.addEventListener('focusout', e => (e.target.dataset.k || e.target.id === 'g-people') && setTimeout(update));
    form.onsubmit = submit;
  }
  function people(v) { const n = clamp(v); draft.people = n; if (n) { const s = sweets(); for (const k in draft.split) draft.split[k].length = 1; draft.qty = spread(n, s); drinks(); } }
  const stepper = (key, label, name) => `<div class="st" data-st="${key}">${label ? `<span>${label}</span>` : ''}<button type="button" data-k="${key}" data-d="-1" aria-label="${name} 하나 빼기">−</button><input id="g-${key}" data-k="${key}" inputmode="numeric" maxlength="3" aria-label="${name} 수량"><button type="button" data-k="${key}" data-d="1" aria-label="${name} 하나 더하기">+</button></div>`;
  function drinks() {
    const it = itemsOf(set), on = BEANS.filter(b => set.beans[b.id].on), nm = m => `<div class="nm">${m.name}<span>${won(m.price)}</span></div>`;
    const steps = list => `<div class="ct">${list.map(i => stepper(i.key, i.temp ? TEMPS[i.temp] : '', i.label)).join('')}</div>`;
    const row = (m, list) => `<div class="mi">${nm(m)}${steps(list)}</div>`;
    const pick = (m, n, bean) => `<div class="pick" data-pick="${m.id}-${bean}" data-n0="${n}"><div class="chips" role="group" aria-label="${m.name} 원두">${on.map(b => `<button type="button" data-bean="${m.id}:${n}:${b.id}" aria-pressed="${b.id === bean}" ${b.id !== bean && draft.split[m.id].includes(b.id) ? 'disabled' : ''}>${b.name}${set.beans[b.id].extra ? ` +${won(set.beans[b.id].extra)}` : ''}</button>`).join('')}</div><p class="sub">${BEANS.find(b => b.id === bean).note}</p></div>`;
    $$(root, '[data-drinks]').innerHTML = MENU.filter(m => m.kind === 'drink').map(m => `<div class="dr">${draft.split[m.id].map((bean, n) => `<div class="mi">${n ? `<div class="nm">${m.name}<button type="button" class="link" data-unsplit="${m.id}:${n}">빼기</button></div>` : nm(m)}${steps(it.filter(i => i.id === m.id && i.bean === bean))}</div>${pick(m, n, bean)}`).join('')}${draft.split[m.id].length < on.length ? `<button type="button" class="link" data-split="${m.id}">다른 원두로 나눠 담기</button>` : ''}</div>`).join('');
    $$(root, '[data-sweets]').innerHTML = MENU.filter(m => m.kind === 'dessert').map(m => row(m, it.filter(i => i.id === m.id))).join('');
  }
  function calendar() {
    const wd = d => new Date(d + 'T00:00:00Z').getUTCDay(), base = R.addDays(today(), -wd(today())), last = R.addDays(today(), R.RULES.maxDays), pages = Math.floor((Date.parse(last) - Date.parse(base)) / 86400000 / 28), had = document.activeElement?.dataset?.day;
    draft.page = Math.max(0, Math.min(pages, draft.page ?? Math.floor((Date.parse(draft.date) - Date.parse(base)) / 86400000 / 28)));
    const first = R.addDays(base, draft.page * 28), days = Array.from({ length: 28 }, (_, i) => R.addDays(first, i)), mon = [...new Set(days.filter(d => d >= today() && d <= last).map(d => Number(d.slice(5, 7))))];
    $$(root, '[data-cal]').innerHTML = `<div class="mon"><button type="button" class="rnd" data-m="-1" aria-label="앞의 4주" ${draft.page ? '' : 'disabled'}>‹</button><b aria-live="polite">${mon.map(m => m + '월').join(', ')}</b><button type="button" class="rnd" data-m="1" aria-label="다음 4주" ${draft.page < pages ? '' : 'disabled'}>›</button></div><div class="grid">${[...'일월화수목금토'].map(d => `<span>${d}</span>`).join('')}${days.map(d => { const ok = d >= today() && d <= last && open(d); return `<button type="button" data-day="${d}" class="${d === today() ? 'today' : ''}" aria-pressed="${d === draft.date}" aria-label="${full(d, '00:00').replace(/\).*/, ')')}" ${ok || d === draft.date ? '' : 'disabled'}>${d.endsWith('-01') ? `<small>${Number(d.slice(5, 7))}월</small>` : d === today() ? '<small>오늘</small>' : ''}${Number(d.slice(8))}</button>`; }).join('')}</div>`;
    if (had) $$(root, `[data-day="${had}"]`)?.focus({ preventScroll: true });
    const s = R.slots(draft.date), hadT = document.activeElement?.dataset?.time, part = (name, list) => list.length ? `<h3>${name}</h3><div class="times">${list.map(t => { const no = issue(draft.date, t); return `<button type="button" data-time="${t}" aria-pressed="${t === draft.time}" ${no && t !== draft.time ? 'disabled' : ''}>${clock(t)}</button>`; }).join('')}</div>` : '';
    $$(root, '[data-times]').innerHTML = part('오전', s.filter(t => t < '12')) + part('오후', s.filter(t => t >= '12')) + (s.some(t => issue(draft.date, t)) ? '<p class="sub">흐린 시간은 지금 담으신 양으로는 준비가 어렵습니다.</p>' : '');
    if (hadT) $$(root, `[data-time="${hadT}"]`)?.focus({ preventScroll: true });
  }
  const pickDay = d => { draft.date = d; const s = R.slots(d); if (!s.includes(draft.time) || issue(d, draft.time)) draft.time = s.find(t => t >= draft.time && !issue(d, t)) || s.find(t => !issue(d, t)) || s[0]; };
  const saved = () => (keep('requests') || []).filter(x => typeof x === 'string').slice(0, 8);
  function requests() {
    const mine = saved(); draft.mine = draft.mine.filter(x => mine.includes(x));
    $$(root, '[data-reqs]').innerHTML = set.requests.map((x, i) => `<button type="button" data-req="${i}" aria-pressed="${draft.requests.includes(x)}">${esc(x)}</button>`).join('') + mine.map((x, i) => `<span class="own"><button type="button" data-own="${i}" aria-pressed="${draft.mine.includes(x)}">${esc(x)}</button><button type="button" data-del="${i}" aria-label="저장한 요청 지우기: ${esc(x)}">×</button></span>`).join('');
    const b = $$(root, '[data-do=save]'); b.hidden = !draft.memo.trim() || mine.includes(draft.memo.trim());
  }
  const missing = () => [[draft.way !== 'delivery' || draft.addr.trim(), '배달받으실 곳', 'addr'], [!set.receive.length || set.receive.includes(draft.receive), '받으실 모습', 'addr'], [draft.name.trim(), '성함', 'name'], [/^0\d{8,10}$/.test(draft.phone.replace(/\D/g, '')), '휴대전화', 'phone'], [draft.proof !== '세금계산서' || draft.bizNo.replace(/\D/g, '').length === 10, '사업자등록번호', 'bizNo'], [draft.proof !== '세금계산서' || /^\S+@\S+\.\S+$/.test(draft.bizEmail), '이메일', 'bizEmail']].filter(x => !x[0]);
  function update() {
    const q = s => $$(root, s), l = lines(), r = R.check({ ...draft, lines: l }, now()), some = l.length > 0, active = document.activeElement;
    if (q('#g-people') !== active) q('#g-people').value = draft.people || ''; for (const b of root.querySelectorAll('[data-n]')) b.setAttribute('aria-pressed', String(Number(b.dataset.n) === draft.people));
    for (const e of root.querySelectorAll('[data-st]')) { const n = draft.qty[e.dataset.st] || 0, i = $$(e, 'input'); if (i !== active) i.value = n; e.classList.toggle('on', n > 0); }
    const cups = (id, bean) => Object.keys(TEMPS).reduce((a, t) => a + (draft.qty[`${id}-${t}-${bean}`] || 0), 0);
    for (const e of root.querySelectorAll('[data-pick]')) { const [id, bean] = e.dataset.pick.split('-'); e.hidden = e.dataset.n0 === '0' && !cups(id, bean); }
    for (const e of root.querySelectorAll('[data-split]')) e.hidden = draft.split[e.dataset.split].some(b => !cups(e.dataset.split, b));
    q('[data-do=sweet]').textContent = sweets() ? '디저트 모두 빼기' : '휘낭시에를 한 분에 하나씩 담기';
    for (const b of root.querySelectorAll('[data-way]')) b.setAttribute('aria-pressed', String(b.dataset.way === draft.way)); for (const b of root.querySelectorAll('[data-recv]')) b.setAttribute('aria-pressed', String(set.receive[b.dataset.recv] === draft.receive));
    q('[data-addr]').hidden = draft.way !== 'delivery'; q('[data-biz]').hidden = draft.proof !== '세금계산서';
    calendar(); requests();
    const bad = some ? r.problems.filter(x => x.code !== 'delivery') : [], notes = some ? r.notices : [];
    q('[data-prob]').innerHTML = bad.length || notes.length ? `<div class="note">${bad.map(x => `<p class="bad">${esc(x.text)}</p>${x.times.length ? `<div>${x.times.map(t => `<button type="button" class="alt" data-time="${t}">${full(draft.date, t).replace(/^.*?\) /, '')}에 받기</button>`).join('')}</div>` : ''}`).join('')}${notes.map(n => `<p>${esc(n)}</p>`).join('')}</div>` : '';
    q('[data-when]').textContent = full(draft.date, draft.time); q('[data-where]').textContent = draft.way === 'delivery' ? draft.addr.trim() || '배달로 받기' : '매장에서 받기';
    q('[data-lines]').innerHTML = l.map(x => `<dt>${esc(x.label)}</dt><dd>${x.qty}${x.kind === 'drink' ? '잔' : '개'}</dd>`).join('') || '<dt>아직 담은 것이 없습니다</dt><dd></dd>';
    for (const e of root.querySelectorAll('[data-total]')) e.textContent = won(r.total);
    q('[data-dock]').textContent = r.short ? `배달까지 ${won(r.short)} 남음` : full(draft.date, draft.time);
    q('[data-due]').innerHTML = some && r.deadline ? `<dt>결제 마감</dt><dd>${R.say(r.deadline)}</dd><dt>전액 환불</dt><dd>${R.say(r.freeCancel)}까지</dd>` : '';
    const miss = missing(), err = q('[data-err]'); err.textContent = r.short && some ? `배달은 12만원부터입니다. ${won(r.short)} 더 담으시거나 매장에서 받기로 바꿔 주세요.` : !tried ? '' : r.problems[0]?.text || (miss.length ? `아직 비어 있습니다: ${miss.map(x => x[1]).join(', ')}` : ''); err.hidden = !err.textContent;
    return { r, ok: !r.problems.length && !miss.length };
  }
  async function submit(e) {
    e.preventDefault(); tried = true; const { r, ok } = update(), err = $$(root, '[data-err]');
    if (!ok) { const m = missing()[0], code = r.problems[0]?.code, to = code ? $$(root, code === 'delivery' ? '.ways' : code === 'empty' ? '#menu' : '#when') : $$(root, `#g-${m[2]}`); to.scrollIntoView({ block: 'center' }); if (!code) to.focus({ preventScroll: true }); if (code === 'delivery' || !code) flash(err.textContent, to); return; }
    const btns = root.querySelectorAll('.go'); btns.forEach(b => { b.disabled = true; });
    try { hold(await api.order({ ...draft, memo: [...draft.mine, draft.memo.trim()].filter(Boolean).join(', ').slice(0, 300), token: order?.status === 'inquiry' ? state.token : undefined })); showOrder(); scrollTo(0, 0); }
    catch (x) { err.textContent = x.message; err.hidden = false; err.scrollIntoView({ block: 'center' }); btns.forEach(b => { b.disabled = false; }); }
  }
  function flash(text, near) { root.querySelectorAll('.flash').forEach(x => x.remove()); (near.closest('.ways') || near.closest('.field')).after(node(`<p class="bad flash" role="alert">${esc(text)}</p>`)); }

  // 주문한 뒤
  const STEPS = [['접수', ['review', 'pay']], ['확정', ['paid']], ['준비', ['making', 'ready']], ['배달', ['out']], ['전달', ['done']]];
  function showOrder(msg = '') {
    root.innerHTML = `${bar}<div class="page after"><div class="main"><section class="hero"><h1 data-head tabindex="-1"></h1>${msg ? `<p class="bad" role="alert">${esc(msg)}</p>` : ''}<ol class="path"></ol><div class="pays" data-pay hidden><button class="go" data-pay-by="CARD"></button><button class="alt" data-pay-by="TRANSFER">계좌이체로 결제하기</button></div><p class="bad" role="alert" data-err hidden></p></section><section><h2>매장과 이야기하기</h2><div data-chat></div></section></div><aside class="side"><div class="bill"><h2 data-when></h2><p data-where></p><dl class="facts" data-lines></dl><div class="sum"><span>합계</span><b data-total></b></div><dl class="facts sub" data-due></dl><div data-extra class="acts"></div></div></aside></div>${FOOT}`;
    talk = chat($$(root, '[data-chat]'), { me: 'guest', send: async t => { hold(await api.ask(state.token, t)); talk.set(order.messages); } });
    paint();
  }
  function paint(was) {
    const o = order, q = s => $$(root, s), live = ['review', 'pay', 'paid', 'making', 'ready', 'out', 'done'].includes(o.status), steps = STEPS.filter(s => s[0] !== '배달' || o.way === 'delivery'), at = steps.findIndex(s => s[1].includes(o.status)), facts = l => l.filter(Boolean).map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('');
    q('[data-head]').textContent = HEAD[o.status](o); q('.path').hidden = !live; q('.path').innerHTML = steps.map((s, i) => `<li class="${i <= at ? 'on' : ''} ${i === at ? 'now' : ''}" ${i === at ? 'aria-current="step"' : ''}>${s[0]}</li>`).join('');
    q('[data-pay]').hidden = o.status !== 'pay'; q('[data-pay-by=CARD]').textContent = `${won(o.total)} 결제하기`;
    q('[data-when]').textContent = full(o.date, o.time); q('[data-where]').textContent = o.way === 'delivery' ? o.addr : '매장에서 받기'; q('[data-total]').textContent = won(o.total);
    q('[data-lines]').innerHTML = facts(o.lines.map(l => [l.label, `${l.qty}${l.kind === 'drink' ? '잔' : '개'}`]));
    q('[data-due]').innerHTML = facts([o.receive && ['받으실 모습', o.receive], (o.requests?.length || o.memo) && ['요청', [...(o.requests || []), o.memo].filter(Boolean).join(', ')], o.status === 'pay' && ['결제 마감', R.say(o.deadline)], o.payment?.refunded && ['환불', won(o.payment.refunded)], ['증빙', o.proof], ['주문 번호', o.id]]);
    const rc = o.payment?.receipt; q('[data-extra]').innerHTML = (/^https:\/\//.test(rc || '') ? `<a class="alt" href="${esc(rc)}" target="_blank" rel="noopener">영수증 보기</a>` : '') + (['review', 'pay', 'paid', 'making'].includes(o.status) ? '<button class="link" data-do="quote">주문 취소하기</button>' : '') + (['cancelled', 'expired', 'done', 'noshow'].includes(o.status) ? '<button class="alt" data-do="again">새로 주문하기</button>' : '');
    talk.set(o.messages); if (was && was !== o.status) q('[data-err]').hidden = true;
  }
  const fail = e => { const el = $$(root, '[data-err]'); if (el) { el.textContent = e.message; el.hidden = false; el.scrollIntoView({ block: 'center' }); } };
  root.addEventListener('keydown', e => { const d = e.target.dataset?.day, by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]; if (!d || !by) return; e.preventDefault(); let t = R.addDays(d, by); for (let i = 0; i < 8 && $$(root, `[data-day="${t}"]`)?.disabled; i++) t = R.addDays(t, by); $$(root, `[data-day="${t}"]`)?.focus(); });
  root.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b || !root.contains(b)) return; const d = b.dataset, flip = (a, x) => a.includes(x) ? a.filter(y => y !== x) : [...a, x];
    if (d.k && d.d) draft.qty[d.k] = clamp((draft.qty[d.k] || 0) + Number(d.d));
    else if (d.p) people(Math.max(1, (draft.people || 0) + Number(d.p))); else if (d.n) people(d.n);
    else if (d.m) { draft.page += Number(d.m); update(); ($$(root, `[data-m="${d.m}"]:not(:disabled)`) || $$(root, '[data-m]:not(:disabled)'))?.focus({ preventScroll: true }); return; }
    else if (d.day) pickDay(d.day); else if (d.time) draft.time = d.time;
    else if (d.bean) { const [id, n, to] = d.bean.split(':'), from = draft.split[id][n]; if (to !== from) { for (const t in TEMPS) { draft.qty[`${id}-${t}-${to}`] = draft.qty[`${id}-${t}-${from}`] || 0; draft.qty[`${id}-${t}-${from}`] = 0; } draft.split[id][n] = to; drinks(); $$(root, `[data-bean="${d.bean}"]`).focus({ preventScroll: true }); } }
    else if (d.split) { const s = draft.split[d.split]; s.push(BEANS.find(x => set.beans[x.id].on && !s.includes(x.id)).id); drinks(); $$(root, `[data-k="${d.split}-ice-${s.at(-1)}"][data-d="1"]`).focus({ preventScroll: true }); }
    else if (d.unsplit) { const [id, n] = d.unsplit.split(':'), [gone] = draft.split[id].splice(n, 1); for (const t in TEMPS) draft.qty[`${id}-${t}-${gone}`] = 0; drinks(); }
    else if (d.way) draft.way = d.way; else if (d.recv) draft.receive = set.receive[d.recv];
    else if (d.req) draft.requests = flip(draft.requests, set.requests[d.req]); else if (d.own) draft.mine = flip(draft.mine, saved()[d.own]); else if (d.del) keep('requests', saved().filter((_, i) => i !== Number(d.del)));
    else if (d.do === 'save') { const m = draft.memo.trim(); keep('requests', [...saved(), m].slice(-8)); if (saved().includes(m)) { draft.mine.push(m); draft.memo = $$(root, '#g-memo').value = ''; } }
    else if (d.do === 'sweet') { const on = sweets(); for (const i of MENU) if (i.kind === 'dessert') draft.qty[i.id] = 0; if (!on) draft.qty.fpl = draft.people || 1; }
    else return after(b, d);
    root.querySelectorAll('.flash').forEach(x => x.remove()); update();
  });
  async function after(b, d) {
    if (d.do === 'ask') { if ($$(root, '.after')) { $$(root, '[data-chat]').scrollIntoView({ block: 'center' }); $$(root, '[data-chat] textarea').focus({ preventScroll: true }); } else openAsk(); }
    else if (d.payBy) { b.disabled = true; try { const o = await api.pay(order, d.payBy); if (o) { order = o; paint('pay'); } } catch (x) { fail(x); } b.disabled = false; }
    else if (d.do === 'quote') { try { const q = await api.quote(state.token); $$(root, '[data-extra]').innerHTML = `<p>${!order.payment ? '아직 결제 전이라 바로 취소됩니다.' : q.fee ? `지금 취소하시면 ${won(q.fee)}을 빼고 ${won(q.refund)}을 돌려드립니다.` : `지금 취소하시면 ${won(q.refund)} 전액을 돌려드립니다.`}</p><button class="alt" data-do="cancel">취소하기</button><button class="link" data-do="keep">그대로 두기</button>`; } catch (x) { fail(x); } }
    else if (d.do === 'cancel') { b.disabled = true; try { order = await api.cancel(state.token); paint(); } catch (x) { fail(x); paint(); } }
    else if (d.do === 'keep') paint();
    else if (d.do === 'again') { state.token = null; order = null; onState(state); listen(); showForm(); scrollTo(0, 0); }
  }
  document.body.append(sheet);
  (async () => {
    if (state.token) try { order = await api.see(state.token); ask.set(order.messages); } catch (e) { if (e.status === 404) { state.token = null; onState(state); } }
    listen(); if (order && order.status !== 'inquiry') showOrder(notice); else showForm(notice);
  })();
  return { refresh() { if (!order || order.status === 'inquiry') showForm(); } };
}
