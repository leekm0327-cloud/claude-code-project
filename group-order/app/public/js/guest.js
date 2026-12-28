import * as R from '../shared/rules.js';
import { MENU, SET_DRINKS, SET_DESSERTS, share, TEMPS, tempsOf, BEANS, PLATE, UNIT, itemsOf, toLines } from '../shared/menu.js';
import { FAQ, PROOFS } from '../shared/core.js';
import { logoSvg } from './logo.js';
import { FOOT } from './foot.js';
import { esc, node, $$, chat, keep, stars, hold as stash, tel, bizNo } from './ui.js';

const won = R.won, full = (d, t) => R.say(R.at(d, t));
const clamp = v => Math.max(0, Math.min(999, Math.floor(Number(v)) || 0));
const HEAD = { inquiry: () => '무엇이든 물어보세요.', review: () => '주문을 확인하고 있습니다.', pay: o => o.direct && !o.payInfo ? '주문이 확정되었습니다.' : '주문이 확정되었습니다. 결제해 주세요.', paid: o => `${R.say(R.at(o.date, o.time)).replace(/(오전|오후|낮) /, '$1\u00a0')}에 뵙겠습니다.`, making: () => '지금 만들고 있습니다.', ready: o => o.way === 'delivery' ? '포장을 마쳤습니다. 곧 출발합니다.' : '준비되었습니다. 매장에서 받아 가세요.', out: () => '배달하러 가고 있습니다.', done: () => '맛있게 드세요.', cancelled: () => '취소된 주문입니다.', expired: () => '결제 시한이 지났습니다.', noshow: () => '찾아가지 않으신 주문입니다.' };

// 받는 방법에 맞춰 날짜와 시간을 여쭙는 말
const ASK = { none: { day: '며칠에 필요하신가요', hour: '몇 시에 필요하신가요' }, pickup: { day: '며칠에 가지러 오시나요', hour: '몇 시에 가지러 오시나요' }, delivery: { day: '며칠에 가져다드릴까요', hour: '몇 시에 가져다드릴까요' } };

// 주문은 네 화면으로 나눠 여쭙니다.
const PAGES = ['받는 방법', '메뉴', '날짜', '정보'];

export function mountGuest(root, api, { state = {}, onState = () => {}, notice = '' } = {}) {
  let order = null, stop = null, talk = null, tried = false, draft = null, depth = 0, set = api.settings();
  const now = () => api.now(), today = () => R.dateOf(now());
  const bar = `<header class="bar">${logoSvg('mark')}<span class="tools"><button type="button" class="link" data-do="lookup">주문 찾기</button><button type="button" class="link" data-do="ask">문의하기</button></span></header>`;
  const sheet = node(`<dialog aria-label="문의하기"><div class="sheet"><header><h2>문의하기</h2><button data-x class="link">닫기</button></header><div></div></div></dialog>`);
  const ask = chat($$(sheet, '.sheet>div'), { me: 'guest', quick: Object.keys(FAQ), send: async t => { const o = await api.ask(state.token, t); hold(o); ask.set(o.messages); } });
  $$(sheet, '[data-x]').onclick = () => sheet.close(); sheet.addEventListener('close', () => reply()); sheet.onclick = e => { if (e.target === sheet) sheet.close(); };
  // 다른 기기에서 열었거나 화면을 닫은 손님이 주문을 다시 찾는 곳
  const seek = node(`<dialog aria-label="주문 찾기"><div class="sheet"><header><h2>주문 찾기</h2><button type="button" data-x class="link">닫기</button></header><div><div class="past" data-mine hidden></div><form class="seek" novalidate><p class="sub">카카오톡 안내에 적힌 주문 번호와 주문할 때 적은 휴대전화 번호를 적어 주세요.</p><div class="field"><label for="f-id">주문 번호</label><input id="f-id" maxlength="20" autocapitalize="characters" autocomplete="off" placeholder="KN270113-1A2B3C"></div><div class="field"><label for="f-phone">휴대전화</label><input id="f-phone" type="tel" autocomplete="tel" maxlength="20"></div><p class="bad" role="alert" hidden></p><button class="go">찾기</button></form></div></div></dialog>`);
  $$(seek, '[data-x]').onclick = () => seek.close(); seek.onclick = e => { if (e.target === seek) seek.close(); };
  $$(seek, 'form').onsubmit = async e => {
    e.preventDefault(); const b = $$(seek, '.go'), p = $$(seek, '.bad'); b.disabled = true; p.hidden = true;
    try { hold(await api.find($$(seek, '#f-id').value, $$(seek, '#f-phone').value)); seek.close(); e.target.reset(); showOrder(); scrollTo(0, 0); $$(root, '[data-head]').focus({ preventScroll: true }); }
    catch (x) { p.textContent = x.message; p.hidden = false; } finally { b.disabled = false; }
  };
  // 이 기기에서 하신 주문의 열쇠를 최근 열 건까지 적어 둡니다. 새로 주문하시는 동안에도 앞 주문을 바로 여실 수 있습니다.
  let kept = keep('orders'), past = [], last = {}, asked = keep('inquiry'); if (!Array.isArray(kept)) kept = [];
  const note = token => { kept = [token, ...kept.filter(t => t !== token)].slice(0, 10); keep('orders', kept); };
  const NOW = { review: '매장에서 확인하고 있습니다', pay: '확정되었습니다. 결제해 주세요', paid: '결제를 마쳤습니다', making: '만들고 있습니다', ready: '준비되었습니다', out: '배달하고 있습니다' }, ENDED = { done: '전달해 드렸습니다', cancelled: '취소된 주문입니다', expired: '취소된 주문입니다', noshow: '찾아가지 않으신 주문입니다' };
  const saying = o => o.checking ? '결제 결과를 확인하고 있습니다' : o.messages.slice(o.seenGuest).some(m => m.from === 'shop') ? '매장에서 답을 드렸습니다' : o.status === 'pay' && o.direct ? '확정되었습니다. 결제 방법을 봐 주세요' : NOW[o.status] || ENDED[o.status];
  const rows = l => l.map(o => `<button type="button" data-open="${esc(o.token)}"><span><b>${full(o.date, o.time)}</b>${won(o.total)} · ${saying(o)}</span><i>보기</i></button>`).join('');
  async function recall() {
    const l = await Promise.all(kept.map(t => api.peek(t).catch(e => e.status === 404 ? { gone: t } : null))), gone = l.filter(o => o?.gone).map(o => o.gone);
    if (gone.length) { kept = kept.filter(t => !gone.includes(t)); keep('orders', kept); }
    past = l.filter(o => o?.id && o.status !== 'inquiry'); showPast();
  }
  function showPast() {
    const l = past.filter(o => NOW[o.status]).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)), box = $$(root, '[data-past]'), mine = $$(seek, '[data-mine]');
    const thanks = set.review.on ? past.filter(o => o.status === 'done' && !o.review && now() - R.at(o.date, o.time) < 7 * 86400000) : [];
    if (box) { box.hidden = !l.length && !thanks.length; box.innerHTML = (l.length ? `<h2>진행 중인 주문</h2>${rows(l.slice(0, 3))}` : '') + thanks.slice(0, 1).map(o => `<button type="button" data-open="${esc(o.token)}"><span><b>지난 주문은 어떠셨나요</b>후기를 남기시면 ${won(set.review.amount)} 쿠폰을 드립니다</span><i>보기</i></button>`).join(''); }
    mine.hidden = !past.length; mine.innerHTML = past.length ? `<h3>이 기기에서 하신 주문</h3>${rows(past)}` : '';
  }
  async function openPast(token, b) {
    b.disabled = true;
    try { const o = await api.see(token); hold(o); seek.close(); showOrder(); scrollTo(0, 0); $$(root, '[data-head]').focus({ preventScroll: true }); }
    catch (x) { $$(b, 'span').lastChild.textContent = x.message; b.disabled = false; }
  }
  seek.addEventListener('click', e => { const b = e.target.closest('[data-open]'); if (b) openPast(b.dataset.open, b); });
  // 새 주문. 적다 만 주문이 있으면 이어서, 없으면 처음부터 시작합니다. 주문 전에 나누던 문의도 이어집니다.
  async function fresh(msg = '') {
    state.token = null; order = null; onState(state); listen(); ask.set([]); draft = null; depth = 0; showForm(msg); scrollTo(0, 0); recall();
    if (asked) try { const o = await api.peek(asked); if (o.status !== 'inquiry') { asked = null; keep('inquiry', null); } else if (!order && $$(root, 'form.page')) { hold(o); ask.set(o.messages); reply(); } } catch {}
  }
  function hold(o) { order = o; if (o.status === 'inquiry') keep('inquiry', asked = o.token); else { note(o.token); if (asked === o.token) keep('inquiry', asked = null); } if (state.token !== o.token) { state.token = o.token; onState(state); listen(); } }
  function listen() { stop?.(); stop = state.token ? api.watch(state.token, o => { const was = order?.status; order = o; saw(); ask.set(o.messages); reply(); if (o.status !== 'inquiry') { if ($$(root, '.after')) paint(was); else showOrder(); } }) : null; }
  // 주문 화면을 보고 계실 때 온 답은 읽으신 것으로 적습니다. 못 보신 답만 알림톡으로 갑니다.
  const saw = () => { if (!document.hidden && root.offsetParent !== null && $$(root, '.after') && order?.seenGuest < order?.messages.length) api.see(state.token).catch(() => {}); };
  document.addEventListener('visibilitychange', () => { saw(); if (!document.hidden && $$(root, '[data-past]')) recall(); });
  // 주문을 적는 중에 매장이 답하면 위쪽 단추로 알립니다.
  function reply() {
    const m = order?.messages || [], s = keep('asked'), n = s?.token === state.token ? s.n : 0;
    if (sheet.open && state.token) keep('asked', { token: state.token, n: m.length });
    const b = $$(root, '.bar [data-do=ask]'); if (!b || $$(root, '.after')) return; const news = !sheet.open && m.slice(n).some(x => x.from === 'shop'); b.textContent = news ? '답이 왔습니다' : '문의하기'; b.classList.toggle('bad', news);
  }
  function openAsk() { ask.set(order?.messages || []); sheet.showModal(); reply(); const l = $$(sheet, '.log'); l.scrollTop = l.scrollHeight; }

  // 주문하기
  const sold = id => set.soldOut.includes(id), first = kind => MENU.find(m => m.kind === kind && m.bean !== false && !sold(m.id))?.id;
  const season = () => { const m = Number(today().slice(5, 7)); return m >= 11 || m <= 3 ? .4 : .2; }; // 따뜻하게 드실 비율
  const spread = n => { const id = first('drink'); if (!id) return {}; const hot = Math.floor(n * season()); return { [`${id}-ice-${draft.split[id][0]}`]: n - hot, [`${id}-hot-${draft.split[id][0]}`]: hot }; };
  const sweets = () => MENU.some(i => i.kind === 'dessert' && draft.qty[i.id]);
  // 1인 포장은 세트면 한 분에 하나, 하나씩 고르실 때는 인원수로 시작해 직접 바꾸실 수 있습니다.
  const qty = () => ({ ...draft.qty, plate: draft.plated ? (draft.mode === 'menu' && draft.plates) || draft.people || 1 : 0 });
  const lines = () => toLines(qty(), set);
  const issue = (date, time) => { const l = lines(); return R.check({ way: 'pickup', date, time, closed: set.closed, lines: l.length ? l : [{ kind: 'drink', price: 1, qty: 1 }] }, now()).problems[0]; };
  const open = d => R.slots(d).some(t => !issue(d, t));
  function showForm(msg = '') {
    tried = false;  set = api.settings(); const on = BEANS.filter(b => set.beans[b.id].on);
    const old = !draft && stash();
    if (old?.qty && old.split) { draft = old; if (!Array.isArray(draft.mine)) draft.mine = []; draft.addr2 ||= ''; for (const k of ['bizName', 'bizCeo', 'cashNo']) draft[k] ||= ''; draft.cashUse ||= 'personal'; draft.warm ||= {}; draft.brew ||= {}; for (const id in draft.brew) if (Object.keys(draft.brew[id]).some(k => !k.includes('-'))) delete draft.brew[id]; draft.mode ||= 'menu'; draft.step ||= 1; }
    if (!draft) { draft = { step: 1, people: 20, split: {}, mode: 'set', kit: null, warm: {}, brew: {}, way: '', date: R.addDays(today(), 1), time: '15:00', name: '', phone: '', addr: '', addr2: '', proof: PROOFS[0], memo: '', bizNo: '', bizEmail: '', bizName: '', bizCeo: '', cashUse: 'personal', cashNo: '', requests: [], mine: [], receive: '', coupon: '', ...last }; draft.fresh = true; }
    for (const m of MENU) if (m.kind === 'drink' && m.bean !== false) { const s = (draft.split[m.id] || []).filter(id => on.some(b => b.id === id)); draft.split[m.id] = s.length ? s : [on[0].id]; }
    if (draft.fresh) { draft.fresh = false; draft.auto = 20; draft.qty = {}; }
    const can = new Set(itemsOf(set).map(i => i.key)); for (const k in draft.qty) if (!can.has(k)) delete draft.qty[k]; // 그사이 품절되거나 꺼진 것
    if (draft.kit) { const l = kitList(); for (const k in draft.kit) { draft.kit[k] = Object.fromEntries(Object.entries(draft.kit[k]).filter(([id, n]) => n && l[k].includes(id))); } if (!Object.keys(draft.kit.dessert).length) draft.kit = null; draft.qty = {}; if (draft.kit) fillKit(); }
    if (!canSet() && draft.mode === 'set') { draft.mode = 'menu'; draft.kit = null; draft.qty = spread(draft.people || 1); }
    while (!R.slots(draft.date).length || draft.date < today() || set.closed.includes(draft.date)) draft.date = R.addDays(draft.date, 1); draft.page = undefined;
    if (!R.slots(draft.date).includes(draft.time)) draft.time = R.slots(draft.date)[0];
    const f = (k, label, attr = '') => `<div class="field"><label for="g-${k}">${label}</label><input id="g-${k}" data-f="${k}" value="${esc(draft[k])}" aria-describedby="e-${k}" ${attr}><p class="bad" id="e-${k}" hidden></p></div>`;
    root.innerHTML = `${bar}<form class="page" novalidate><div class="main"><nav class="steps" aria-label="주문 순서">${PAGES.map((x, i) => `<button type="button" data-go="${i + 1}"><i>${i + 1}</i>${x}</button>`).join('')}</nav>
      ${msg ? `<p class="note bad" role="alert">${esc(msg)}</p>` : ''}
      <section class="past" data-step="1" data-past hidden></section>
      <section class="first" data-step="1"><h1>어떻게 받으시나요</h1><div class="ways" id="ways" role="group" aria-label="받는 방법"><button type="button" data-way="pickup"><b>PICK UP</b><em>매장에 들러 가져갈게요</em><span>한 잔부터</span></button><button type="button" data-way="delivery"><b>DELIVERY</b><em>제가 있는 곳으로 가져다주세요</em><span>12만원부터, 배달비 없음</span></button></div><p class="bad" id="e-way" hidden></p></section>
      <section id="who" data-step="1"><h2><label for="g-people">몇 분이 드시나요</label></h2><div class="big"><button type="button" class="rnd" data-p="-1" aria-label="한 명 줄이기">−</button><span><input id="g-people" data-f="people" inputmode="numeric" maxlength="3" value="${draft.people}">명</span><button type="button" class="rnd" data-p="1" aria-label="한 명 늘리기">+</button></div><p class="sub">길게 누르면 빨리 바뀌고, 숫자를 눌러 적어도 됩니다</p></section>
      <section id="sets" class="first" data-step="2" hidden><h2>무엇을 드릴까요</h2><div class="ways" role="group" aria-label="주문 방식" data-modes></div><div class="kit" data-kit>
        <div class="per"><h3>디저트</h3><div class="chips" role="group" aria-label="한 분에 드릴 디저트 수"><button type="button" data-per="1">한 분에 1개</button><button type="button" data-per="2">한 분에 2개</button></div></div><div class="treats" role="group" aria-label="세트 디저트" data-treats></div>
        <div class="kit" data-drink-box><h3>음료 한 잔</h3><div class="trio" role="group" aria-label="세트 음료" data-sets></div><div class="chips" role="group" aria-label="다른 음료" data-others></div><div class="kit" data-cups></div></div>
        <div class="kit" data-kitend><p data-kitsum aria-live="polite"></p><p class="bad" data-short hidden></p><details class="fold"><summary>여러 음료나 디저트를 섞어 담기</summary><div data-mixes></div></details></div><p class="sub">세트는 전날 낮 12시까지 주문하실 수 있습니다. 음료와 디저트는 따로 담아 드립니다.</p></div></section>
      <section id="menu" data-step="2"><h2>어떤 음료를 드릴까요</h2><div data-drinks></div><p class="sub" data-gap hidden></p></section>
      <section id="sweets" data-step="2"><h2>디저트도 함께 드릴까요</h2><button type="button" class="link" data-do="sweet"></button><details class="fold" ${sweets() ? 'open' : ''}><summary data-sweetsum></summary><div data-sweets></div></details><p class="bad" data-short hidden></p></section>
      <section id="wrap" data-step="2" hidden><h2>디저트 포장을 골라 주세요</h2><div class="ways wraps" role="group" aria-label="디저트 포장"><button type="button" data-wrap="bag"><span class="shot"><img src="img/box-bag.webp?3" width="720" height="720" alt=""></span><b>낱개 포장</b><em>무료</em><span>디저트를 하나씩 봉투에 넣어 큰 봉투 하나에 모아 담습니다.</span></button><button type="button" data-wrap="plate"><span class="shot"><img data-box width="720" height="720" alt=""></span><b>1인 포장</b><em>한 분에 +${won(PLATE.price)}</em><span>한 분 몫씩 용기에 담아 드립니다. 나무 포크와 나이프가 들어 있습니다.</span></button></div>
        <div class="mi" data-plates hidden><div class="nm">1인 포장<span data-platesum aria-live="polite"></span></div><div class="ct"><div class="st on"><button type="button" data-plate="-1" aria-label="1인 포장 하나 빼기">−</button><output data-platen></output><button type="button" data-plate="1" aria-label="1인 포장 하나 더하기">+</button></div></div></div><p data-platesay hidden></p></section>
      <section class="soon" data-step="2" data-soonbox hidden><p class="note" data-soon></p></section>
      <section id="when" class="first" data-step="3"><h2 data-ask="day"></h2><div class="cal" data-cal></div></section>
      <section id="time" data-step="3"><h2 data-ask="hour"></h2><p class="pickd" data-picked aria-live="polite"></p><div data-prob aria-live="polite"></div><div data-times></div></section>
      <section class="first" data-step="4"><h2>연락받으실 분</h2><div class="pair">${f('name', '성함', 'autocomplete="name" maxlength="40"')}${f('phone', '휴대전화', 'type="tel" autocomplete="tel" maxlength="20"')}</div></section>
      <section data-step="4"><h2>증빙을 골라 주세요</h2><div class="chips quad" role="group" aria-label="증빙">${PROOFS.map((x, i) => `<button type="button" data-proof="${i}">${x}</button>`).join('')}</div>
        <div class="chips quad half" role="group" aria-label="현금영수증 종류" data-if="cash"><button type="button" data-cash="personal">개인 소득공제용</button><button type="button" data-cash="business">사업자 지출증빙용</button></div>
        <div data-if="personal">${f('cashNo', '현금영수증 받으실 휴대전화', 'type="tel" maxlength="20"')}</div>
        <div class="pair" data-if="biz">${f('bizNo', '사업자등록번호', 'inputmode="numeric" maxlength="14"')}<div data-if="tax">${f('bizName', '회사 이름', 'autocomplete="organization" maxlength="60"')}</div></div>
        <div class="pair" data-if="tax">${f('bizCeo', '대표자 성함', 'maxlength="40"')}${f('bizEmail', '세금계산서 받으실 이메일', 'type="email" autocomplete="email" maxlength="100"')}</div>
        <p class="sub" data-proofsay></p></section>
      <section data-where-box data-step="4"><h2>어디로 가져다드릴까요</h2>
        <div data-addr><div class="join">${f('addr', '배달받으실 주소', `autocomplete="street-address" maxlength="90" ${draft.byHand ? '' : 'readonly placeholder="도로명이나 건물 이름으로 찾기"'}`)}<button type="button" class="alt" data-do="find" ${draft.byHand ? 'hidden' : ''}>주소 찾기</button></div><p class="sub" data-hand role="status" hidden></p><div data-finder hidden><div data-kakao></div><button type="button" class="link" data-do="byhand">목록에 없으면 직접 적기</button></div>${f('addr2', '상세 주소', 'maxlength="50" placeholder="층, 호수, 부서 이름"')}<p class="sub">배달은 매장에서 먼저 확인한 뒤 결제하실 수 있습니다. 걸어서 10분 안을 기준으로 가져다드립니다.</p></div></section>
      ${set.receive.length ? `<section data-step="4"><h2>어떤 모습으로 받으시나요</h2><div class="recv" role="group" aria-label="받으실 모습">${set.receive.map((x, i) => `<button type="button" data-recv="${i}">${esc(x)}</button>`).join('')}</div><p class="bad" id="e-receive" hidden></p></section>` : ''}
      <section data-step="4"><h2>부탁하실 것이 있나요</h2><details class="fold" ${draft.requests.length || draft.mine.length || draft.memo.trim() || saved().length ? 'open' : ''}><summary data-asked></summary><div><div class="chips" data-reqs></div><div class="field"><label for="g-memo">직접 적기</label><textarea id="g-memo" data-f="memo" maxlength="150">${esc(draft.memo)}</textarea></div><button type="button" class="link" data-do="save" hidden>다음에도 쓰게 저장하기</button></div></details></section>
      </div><aside class="side"><div class="bill"><h2 data-when></h2><p data-where></p><dl class="facts" data-lines></dl><div class="cp" data-cp></div><div class="sum"><span>합계</span><b data-total></b></div><dl class="facts sub" data-due></dl><p class="bad" role="alert" data-err hidden></p><button class="go" data-next></button><button type="button" class="link" data-do="back">이전으로</button><p class="sub agree">주문하기를 누르시면 <a href="/terms" target="_blank">이용약관</a>과 <a href="/refund" target="_blank">취소와 환불 규정</a>에 동의하시는 것으로 봅니다. 적어 주신 정보는 <a href="/privacy" target="_blank">개인정보 처리방침</a>에 따라 주문에만 씁니다.</p>
      <details><summary>취소와 환불</summary><ul><li>음료만 주문하셨다면 받으실 시간 2시간 전까지, 디저트가 있으면 전날 오후 3시까지 전액 환불해 드립니다.</li><li>그 뒤에는 받으실 시간 1시간 전까지 20%, 1시간 안으로 남으면 30%를 빼고 환불해 드립니다.</li><li>음료는 연락 없이 30분이 지나면, 디저트는 그날 영업이 끝날 때까지 찾아가지 않으시면 40%를 빼고 환불해 드립니다.</li></ul></details></div></aside>
      <div class="dock"><button type="button" class="rnd" data-do="back" aria-label="이전으로">‹</button><div><b data-total></b><span class="sub" data-dock></span></div><button class="go" data-next></button></div></form>${FOOT}`;
    reply(); drinks(); sets(); coupon(); draft.step = Math.min(draft.step, stuck()?.step || 4); update();
    const mineCp = keep('coupon'); if (!draft.cp && !draft.noCp && typeof mineCp === 'string') api.coupon(mineCp).then(c => { if (draft && $$(root, '[data-cp]')) { draft.cp = c; coupon(); update(); } }, () => {});
    const form = $$(root, 'form');
    form.oninput = e => { const t = e.target; if (t.dataset.mx) mixTo(t.dataset.mx, t.value); else if (t.dataset.k) { draft.qty[t.dataset.k] = clamp(t.value); if (!t.dataset.k.includes('-')) draft.each = false; } else if (t.dataset.f === 'people') people(t.value); else if (t.dataset.f) { draft[t.dataset.f] = t.value; if (t.dataset.f === 'cashNo') draft.cashOwn = !!t.value.trim(); } update(); };
    $$(root, '#g-addr').onclick = e => { if (e.target.readOnly && $$(root, '[data-finder]').hidden) find(); };
    form.addEventListener('focusout', e => { if (e.target.id === 'g-phone') e.target.value = draft.phone = tel(draft.phone.replace(/\D/g, '')); if (e.target.id === 'g-cashNo') e.target.value = draft.cashNo = tel((draft.cashNo || draft.phone).replace(/\D/g, '')); if (e.target.id === 'g-bizNo') e.target.value = draft.bizNo = bizNo(draft.bizNo) || draft.bizNo; const late = () => setTimeout(() => { if (form.isConnected) update(); }); if (['g-phone', 'g-cashNo'].includes(e.target.id)) late(); if (e.target.dataset.k || e.target.dataset.mx || e.target.id === 'g-people') late(); });
    form.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'g-coupon') { e.preventDefault(); useCoupon(); } });
    form.onsubmit = submit;
    // 맨 아래 주문 단추가 보이면 떠 있는 막대는 숨깁니다.
    const dock = $$(root, '.dock'); new IntersectionObserver(([x]) => dock.classList.toggle('off', x.isIntersecting)).observe($$(root, '.bill .go'));
  }
  // 쿠폰
  function coupon(msg = '') {
    const c = draft.cp;
    $$(root, '[data-cp]').innerHTML = c ? `<p class="cprow"><span>쿠폰</span><b data-cut></b></p><p class="sub" data-cpnote hidden></p><button type="button" class="link" data-do="cpoff">쿠폰 빼기</button>` : draft.cpOpen ? `<div class="field"><label for="g-coupon">쿠폰 번호</label><div class="join"><input id="g-coupon" data-f="coupon" value="${esc(draft.coupon)}" maxlength="20" autocapitalize="characters" autocomplete="off" aria-describedby="e-coupon"><button type="button" class="link" data-do="cpuse">적용하기</button></div><p class="bad" id="e-coupon" role="alert" ${msg ? '' : 'hidden'}>${esc(msg)}</p></div>` : '<button type="button" class="link" data-do="cpopen">쿠폰 쓰기</button>';
  }
  async function useCoupon() { let m = ''; try { draft.cp = await api.coupon(draft.coupon || ''); draft.noCp = false; } catch (e) { m = e.message; } coupon(m); update(); if (m) $$(root, '#g-coupon').focus(); }
  const cutOf = total => draft.cp && total >= draft.cp.min ? draft.cp.amount : 0;
  // 메뉴를 직접 고르신 뒤에는 인원을 바꿔도 고른 메뉴를 지우지 않습니다.
  const custom = () => { const s = spread(draft.auto || 0); return Object.keys({ ...draft.qty, ...s }).some(k => k.includes('-') && (draft.qty[k] || 0) !== (s[k] || 0)); };
  function people(v, refill) {
    const n = clamp(v); draft.people = n; draft.plates = 0; if (!n) return;
    if (draft.mode === 'set') { draft.auto = n; if (draft.kit) fillKit(); return; }
    if (refill || !custom()) {
      const sweet = MENU.filter(i => i.kind === 'dessert').map(i => [i.id, draft.qty[i.id] || 0]);
      draft.auto = n; for (const k in draft.split) draft.split[k].length = 1;
      draft.qty = { ...Object.fromEntries(sweet), ...spread(n) }; drinks();
    }
    if (draft.each && first('dessert')) draft.qty[first('dessert')] = n;
  }
  // 세트. draft.kit은 음료와 디저트를 어떤 비율로 담을지, draft.warm은 음료마다 따뜻하게 드실 비율입니다. 합은 늘 인원수와 같습니다.
  const named = id => MENU.find(m => m.id === id), kitList = () => ({ drink: MENU.filter(m => m.kind === 'drink' && !sold(m.id)).map(m => m.id), dessert: SET_DESSERTS.filter(id => !sold(id)) });
  const canSet = () => { const l = kitList(); return l.drink.length > 0 && l.dessert.length > 0; }, parts = kind => share(draft.kit[kind], allOf(kind));
  // 한 분에 디저트를 하나 또는 둘 담습니다. 둘이면 같은 것 둘이나 하나씩, 고르실 수 있는 짝을 모두 보여 줍니다.
  const per = () => draft.per === 2 ? 2 : 1, allOf = kind => (draft.people || 1) * (kind === 'dessert' ? per() : 1), tally = c => c.reduce((o, id) => ({ ...o, [id]: (o[id] || 0) + 1 }), {});
  const combos = () => { const l = kitList().dessert; return per() === 1 ? l.map(id => [id]) : l.flatMap((a, i) => l.slice(i).map(b => [a, b])); };
  const comboSay = c => c.length === 1 ? named(c[0]).name : Object.entries(tally(c)).map(([id, n]) => `<span class="nw">${named(id).name} ${n}개</span>`).join(' + ');
  function fillKit() {
    draft.qty = parts('dessert'); draft.each = false; for (const id in draft.split) draft.split[id].length = 1;
    for (const [id, n] of Object.entries(parts('drink'))) {
      const m = named(id), ts = tempsOf(m), hot = !ts.includes('ice') ? n : !ts.includes('hot') ? 0 : id in draft.warm ? Math.round(n * draft.warm[id]) : Math.floor(n * season());
      if (m.bean === false) { for (const t of ts) draft.qty[`${id}-${t}`] = t === 'hot' ? hot : n - hot; continue; }
      // 원두를 섞으시면 원두마다 HOT과 ICE를 직접 정하신 만큼만 담습니다.
      const mix = brewOf(id); if (mix) { for (const [k, v] of Object.entries(mix)) draft.qty[`${id}-${k}`] = v; const l = BEANS.filter(b => ts.some(t => mix[`${t}-${b.id}`])).map(b => b.id); if (l.length) draft.split[id] = l; continue; }
      const bean = draft.split[id][0]; for (const t of ts) draft.qty[`${id}-${t}-${bean}`] = t === 'hot' ? hot : n - hot;
    }
  }
  // draft.brew[id]는 { 'hot-cotton': 3 }처럼 원두와 온도마다의 잔 수입니다. 지금 고르실 수 있는 것만 셉니다.
  const brewOf = id => draft.brew[id] && Object.fromEntries(Object.entries(draft.brew[id]).filter(([k, v]) => v && set.beans[k.split('-')[1]]?.on));
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0), left = id => draft.brew[id] ? (parts('drink')[id] || 0) - sum(brewOf(id)) : 0;
  const undone = () => draft.mode === 'set' && draft.kit ? Object.keys(parts('drink')).find(id => parts('drink')[id] && left(id)) : null;
  const leftSay = id => { const n = left(id); return n > 0 ? `${n}잔 남았습니다` : n < 0 ? `${-n}잔 많습니다` : '다 고르셨습니다'; };
  // 1인 세트와 하나씩 고르기를 오가도 양쪽에서 고르신 것을 지우지 않습니다.
  function mode(to) {
    if (to === draft.mode) return; draft.mode = to;
    if (to === 'menu') {
      draft.kitWas = draft.kit; draft.kit = null;
      if (draft.other) ({ qty: draft.qty, split: draft.split } = draft.other); else if (!lines().some(x => x.kind === 'drink')) people(draft.people || 1, true);
      const can = new Set(itemsOf(set).map(i => i.key)); draft.qty = Object.fromEntries(Object.entries(draft.qty).filter(([k]) => can.has(k)));
      draft.from = JSON.stringify(lines()); drinks();
    } else {
      if (draft.other || draft.from !== JSON.stringify(lines())) draft.other = structuredClone({ qty: draft.qty, split: draft.split });
      draft.kit = draft.kitWas || null; draft.qty = {}; if (draft.kit) fillKit(); sets();
    }
  }
  function pickSet(id) {
    draft.people ||= 1; draft.mode = 'set'; draft.kit = { ...draft.kit, drink: { [id]: 1 } }; draft.more = false; fillKit(); sets();
  }
  function pickTreat(id) { draft.people ||= 1; draft.kit = { drink: draft.kit?.drink || {}, dessert: tally(id.split('+')) }; fillKit(); }
  // 나눠 담기. 한쪽을 늘리면 나머지가 그만큼 줄어듭니다. key는 'drink:lat', 'dessert:teg', 'ame:hot'
  const mixList = kind => kind === 'dessert' ? kitList().dessert : kitList().drink.filter(id => SET_DRINKS.includes(id) || id in (draft.kit?.drink || {}));
  const mixAt = key => { const [a, b] = key.split(':'), [brew, id] = a.split('/'); return id ? brewOf(id)?.[b] || 0 : a in draft.kit ? parts(a)[b] || 0 : Object.keys(draft.qty).reduce((n, k) => n + (k === `${a}-${b}` || k.startsWith(`${a}-${b}-`) ? draft.qty[k] : 0), 0); };
  // 한쪽을 n으로 두고 나머지를 지금 비율대로 다시 나눕니다.
  const retune = (now, ids, b, n, all) => { const rest = Object.fromEntries(ids.filter(id => id !== b).map(id => [id, now[id] || 0])), l = Object.keys(rest); if (!l.length) return now; if (!l.some(id => rest[id])) rest[l[0]] = 1; return { ...share(rest, all - n), [b]: n }; };
  function mixTo(key, v) {
    const [a, b] = key.split(':'), id = a.split('/')[1], all = a in draft.kit ? allOf(a) : parts('drink')[id || a] || 0, n = Math.min(all, clamp(v)); if (!all) return;
    if (id) { const now = mixAt(key); draft.brew[id] = { ...brewOf(id), [b]: Math.min(clamp(v), now + Math.max(0, left(id))) }; }
    else if (a in draft.kit) draft.kit[a] = retune(parts(a), mixList(a), b, n, all);
    else draft.warm[a] = (b === 'hot' ? n : all - n) / all;
    fillKit();
  }
  const beanCost = b => set.beans[b.id].extra ? `+${won(set.beans[b.id].extra)}` : '';
  // 원두 고르기: 제목 줄에 나누는 버튼을, 그 아래에 이름과 맛이 보이는 칸을 둡니다.
  const beanBox = (head, link, body, attr = '') => `<div class="pick" ${attr}>${head ? `<div class="hd"><b>${head}</b>${link}</div>` : ''}${body}</div>`;
  const beanTiles = (name, on, tile) => `<div class="tiles" role="group" aria-label="${name} 원두">${on.map(b => `<button type="button" ${tile(b)}><b>${b.short}</b>${b.taste ? `<span>${b.taste}</span>` : ''}${beanCost(b) ? `<span>${beanCost(b)}</span>` : ''}</button>`).join('')}</div>`;
  const mixer = (key, label, name) => `<div class="st on" data-mix="${key}"><span>${label}</span><button type="button" data-mx="${key}" data-by="-1" aria-label="${name} 하나 빼기">−</button><input id="x-${key.replace(/[:/]/g, '-')}" data-mx="${key}" inputmode="numeric" maxlength="3" aria-label="${name} 수량"><button type="button" data-mx="${key}" data-by="1" aria-label="${name} 하나 더하기">+</button></div>`;
  function sets() {
    const l = kitList(); if (!canSet()) return; const row = (name, id, list) => `<div class="mi" data-row="${id}"><div class="nm">${name}</div><div class="tp">${list.map(x => mixer(...x)).join('')}</div></div>`;
    const low = (ids, f) => Math.min(...ids.map(f)), quick = SET_DRINKS.filter(id => l.drink.includes(id)), more = l.drink.filter(id => !quick.includes(id)), price = id => named(id).price;
    $$(root, '[data-modes]').innerHTML = `<button type="button" data-mode="set"><b>1인 세트</b><em>음료 한 잔 + 디저트 1개나 2개</em><span>${won(low(l.drink, price) + low(l.dessert, price))}부터</span></button><button type="button" data-mode="menu"><b>하나씩 고르기</b><em>음료만 주문해도 좋아요</em><span>${won(low(l.drink, price))}부터</span></button>`;
    $$(root, '[data-sets]').innerHTML = quick.map(id => `<button type="button" data-set="${id}"><b>${named(id).name}</b><span data-cost></span></button>`).join('') + (more.length ? '<button type="button" data-do="more"><b>다른 음료</b><span data-other></span></button>' : '');
    $$(root, '[data-others]').innerHTML = more.map(id => `<button type="button" data-set="${id}">${named(id).name}${named(id).group === '차' ? ` <small>${named(id).note}</small>` : ''}</button>`).join('');
    $$(root, '[data-treats]').innerHTML = combos().map(c => `<button type="button" data-treat="${c.join('+')}">${c.length > 1 ? '<span class="phs">' : ''}${c.map(id => `<span class="ph"><img src="img/${id}.webp?2" width="336" height="336" alt=""></span>`).join('')}${c.length > 1 ? '</span>' : ''}<span><b>${comboSay(c)}</b><span data-cost></span></span></button>`).join(''); $$(root, '[data-treats]').classList.toggle('two-each', per() === 2);
    const d = mixList('drink'); $$(root, '[data-mixes]').innerHTML = (d.length > 1 ? row('음료', 'drink', d.map(id => [`drink:${id}`, named(id).name, named(id).name])) : '') + (l.dessert.length > 1 ? row('디저트', 'dessert', l.dessert.map(id => [`dessert:${id}`, named(id).name, named(id).name])) : '');
    const on = BEANS.filter(b => set.beans[b.id].on);
    // 고르신 음료마다 온도와 원두를 바로 아래에서 고릅니다. 고를 것이 없는 쪽은 나오지 않습니다.
    $$(root, '[data-cups]').innerHTML = d.map(id => { const m = named(id), ts = tempsOf(m), bean = m.bean !== false && draft.split[id][0]; return `<div class="cup" role="group" aria-label="${m.name}" data-cup="${id}"><div class="mi"><div class="nm">${m.name}<span data-n></span></div>${draft.brew[id] && bean ? '<b data-left aria-live="polite"></b>' : ts.length > 1 ? `<div class="duo">${ts.map(t => mixer(`${id}:${t}`, TEMPS[t], `${m.name} ${TEMPS[t]}`)).join('')}</div>` : `<b>${TEMPS[ts[0]]}만 됩니다</b>`}</div>${!bean ? '' : draft.brew[id] ? beanBox('원두별 잔 수', `<button type="button" class="link" data-brew="${id}">한 가지로</button>`, `<div class="brew" role="group" aria-label="${m.name} 원두 섞기">${on.map(b => `<div><div class="nm">${b.short}${beanCost(b) ? `<span>${beanCost(b)}</span>` : ''}</div><div class="duo">${ts.map(t => mixer(`brew/${id}:${t}-${b.id}`, TEMPS[t], `${m.name} ${b.short} ${TEMPS[t]}`).replace('class="st on"', `class="st on ${t}"`)).join('')}</div></div>`).join('')}</div>`)
      : beanBox('원두', on.length > 1 ? `<button type="button" class="link" data-brew="${id}">섞어 담기</button>` : '', beanTiles(m.name, on, b => `data-kb="${id}:${b.id}" aria-pressed="${b.id === bean}"`))}</div>`; }).join('');
  }
  const costOf = (drink, dessert) => named(drink).price + (named(drink).bean === false ? 0 : Math.min(...draft.split[drink].map(b => set.beans[b].extra))) + dessert.reduce((a, id) => a + named(id).price, 0);
  const varies = id => named(id).bean !== false && new Set(draft.split[id].map(b => set.beans[b].extra)).size > 1 ? '부터' : ''; // 섞은 원두의 값이 다를 때
  function kits() {
    const q = x => $$(root, x), on = draft.mode === 'set', k = on && draft.kit, d = k ? parts('drink') : {}, s = k ? parts('dessert') : {}, top = o => Object.keys(o).sort((a, b) => o[b] - o[a])[0];
    q('#sets').hidden = !canSet(); q('[data-kit]').hidden = !on; q('[data-drink-box]').hidden = !k; q('[data-kitend]').hidden = !k || !top(d); q('#menu').hidden = q('#sweets').hidden = on; if (!canSet()) return;
    for (const b of root.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', String(b.dataset.mode === draft.mode)); if (!on) return;
    const l = kitList(), low = (ids, f) => Math.min(...ids.map(f)), isOn = c => per() === 1 ? !!s[c[0]] : Object.entries(tally(c)).every(([id, n]) => s[id] === n * (draft.people || 1)), all = combos(), sweet = per() === 1 && top(s) ? [top(s)] : all.find(isOn) || (k && all.find(c => c[0] !== c[1])) || all[0], extra = Object.keys(d).filter(id => d[id] && !SET_DRINKS.includes(id)), m = q('[data-do=more]');
    for (const b of root.querySelectorAll('[data-set]')) { b.setAttribute('aria-pressed', String(!!d[b.dataset.set])); const c = $$(b, '[data-cost]'); if (c) c.textContent = varies(b.dataset.set) ? `${won(costOf(b.dataset.set, sweet))}부터` : `1인 ${won(costOf(b.dataset.set, sweet))}`; }
    if (m) { m.setAttribute('aria-pressed', String(extra.length > 0)); m.setAttribute('aria-expanded', String(!!draft.more)); $$(m, '[data-other]').textContent = extra.length ? extra.map(id => named(id).name).join(', ') : `${root.querySelectorAll('[data-others] button').length}가지 보기`; }
    q('[data-others]').hidden = !draft.more;
    for (const b of root.querySelectorAll('[data-per]')) b.setAttribute('aria-pressed', String(Number(b.dataset.per) === per()));
    for (const b of root.querySelectorAll('[data-treat]')) { const c = b.dataset.treat.split('+'); b.setAttribute('aria-pressed', String(isOn(c))); $$(b, '[data-cost]').textContent = top(d) ? `1인 ${won(costOf(top(d), c))}${varies(top(d))}` : `1인 ${won(low(l.drink, id => costOf(id, c)))}부터`; }
    if (!k) return;
    q('[data-kitsum]').innerHTML = undone() ? `<b>${named(undone()).name} 원두를 정해 주세요. ${leftSay(undone())}.</b>` : `<b>1인 세트 ${draft.people || 1}명분을 담았습니다.</b>${per() === 2 ? ` 디저트는 모두 ${allOf('dessert')}개입니다.` : ''}`;
    for (const e of root.querySelectorAll('[data-cup]')) { const n = d[e.dataset.cup] || 0; e.hidden = !n; $$(e, '[data-n]').textContent = `${n}잔`;
      const x = $$(e, '[data-left]'); if (x) { x.textContent = leftSay(e.dataset.cup); x.classList.toggle('bad', left(e.dataset.cup) < 0 || tried && left(e.dataset.cup) > 0); } }
    for (const e of root.querySelectorAll('[data-mix]')) { const i = $$(e, 'input'); if (i !== document.activeElement) i.value = mixAt(e.dataset.mix); const id = e.dataset.mix.split(/[/:]/); if (id[0] === 'brew') { e.classList.toggle('on', mixAt(e.dataset.mix) > 0); $$(e, '[data-by="-1"]').setAttribute('aria-disabled', String(!mixAt(e.dataset.mix))); $$(e, '[data-by="1"]').setAttribute('aria-disabled', String(left(id[1]) <= 0)); } }
  }
  const stepper = (key, label, name) => `<div class="st" data-st="${key}">${label ? `<span>${label}</span>` : ''}<button type="button" data-k="${key}" data-d="-1" aria-label="${name} 하나 빼기">−</button><input id="g-${key}" data-k="${key}" inputmode="numeric" maxlength="3" aria-label="${name} 수량"><button type="button" data-k="${key}" data-d="1" aria-label="${name} 하나 더하기">+</button></div>`;
  function drinks() {
    const it = itemsOf(set), on = BEANS.filter(b => set.beans[b.id].on), nm = m => `<div class="nm">${m.name}<span>${won(m.price)}</span></div>`;
    const steps = list => `<div class="ct">${list.map(i => stepper(i.key, i.temp ? TEMPS[i.temp] : '', i.label)).join('')}</div>`;
    const off = m => `<div class="nm">${m.name}<span>품절. 지금은 주문받지 않습니다</span></div>`;
    const row = (m, list) => `<div class="mi"><span class="ph">${m.photo ? `<img src="img/${m.id}.webp?2" width="336" height="336" alt="" loading="lazy">` : '사진<br>준비 중'}</span>${sold(m.id) ? off(m) : nm(m) + steps(list)}</div>`;
    const pick = (m, n, bean) => beanBox(n === draft.split[m.id].length - 1 && n < on.length - 1 || !n ? '원두' : '', n === draft.split[m.id].length - 1 && n < on.length - 1 ? `<button type="button" class="link" data-split="${m.id}">나눠 담기</button>` : '', beanTiles(m.name, on, b => `data-bean="${m.id}:${n}:${b.id}" aria-pressed="${b.id === bean}" ${b.id !== bean && draft.split[m.id].includes(b.id) ? 'disabled' : ''}`), `data-pick="${m.id}-${bean}"`);
    // 이름과 가격, HOT, ICE를 한 줄에 둡니다. 한쪽만 되는 음료는 다른 칸을 비웁니다.
    const duo = list => `<div class="duo">${list.map(i => stepper(i.key, TEMPS[i.temp], i.label).replace('class="st"', `class="st ${i.temp}"`)).join('')}</div>`;
    const dr = m => sold(m.id) ? `<div class="dr"><div class="mi">${off(m)}</div></div>`
      : `<div class="dr">${m.bean === false ? `<div class="mi">${nm(m)}${duo(it.filter(i => i.id === m.id))}</div>${m.note ? `<p class="sub nt">${m.note}</p>` : ''}`
        : draft.split[m.id].map((bean, n) => `<div class="mi">${n ? `<div class="nm">${m.name}<button type="button" class="link" data-unsplit="${m.id}:${n}">빼기</button></div>` : nm(m)}${duo(it.filter(i => i.id === m.id && i.bean === bean))}</div>${pick(m, n, bean)}`).join('')}</div>`;
    const list = MENU.filter(m => m.kind === 'drink');
    $$(root, '[data-drinks]').innerHTML = [...new Set(list.map(m => m.group))].map(g => `<div class="grp" role="group" aria-label="${g}"><h3>${g}</h3><div>${list.filter(m => m.group === g).map(dr).join('')}</div></div>`).join('');
    $$(root, '[data-sweets]').innerHTML = MENU.filter(m => m.kind === 'dessert').map(m => row(m, it.filter(i => i.id === m.id))).join('');
  }
  // 고르신 디저트가 담긴 모습. 사진은 세트 디저트로만 찍었으므로 다른 디저트는 두 가지를 담은 사진으로 보여 드립니다.
  const boxOf = l => { const s = l.filter(x => x.kind === 'dessert'), one = s.length === 1 && SET_DESSERTS.includes(s[0].key) && s[0].key, two = draft.mode === 'set' ? per() === 2 : s.reduce((a, x) => a + x.qty, 0) > (draft.people || 1); return !one ? SET_DESSERTS.join('-') : two ? `${one}-${one}` : one; };
  function wraps(l) {
    const q = s => $$(root, s), n = l.reduce((a, x) => a + (x.kind === 'dessert' ? x.qty : 0), 0), p = l.find(x => x.kind === 'plate'), own = draft.mode === 'menu';
    q('#wrap').hidden = !n || (!own && !l.some(x => x.kind === 'drink')); for (const b of root.querySelectorAll('[data-wrap]')) b.setAttribute('aria-pressed', String((b.dataset.wrap === 'plate') === !!draft.plated));
    if (n) { const src = `img/box-${boxOf(l)}.webp?3`, i = q('[data-box]'); if (i.getAttribute('src') !== src) i.src = src; }
    q('[data-plates]').hidden = !p || !own; q('[data-platesay]').hidden = !p || own; if (!p) return;
    q('[data-platesay]').innerHTML = `<b>1인 포장 ${p.qty}개, ${won(p.price * p.qty)}</b>이 더해집니다.`; q('[data-platen]').textContent = p.qty; q('[data-platesum]').textContent = `${won(p.price * p.qty)}, 하나에 디저트 ${PLATE.max}개까지`;
    q('[data-plate="-1"]').setAttribute('aria-disabled', String(p.qty <= Math.ceil(n / PLATE.max))); q('[data-plate="1"]').setAttribute('aria-disabled', String(p.qty >= n));
  }
  function calendar() {
    const wd = d => new Date(d + 'T00:00:00Z').getUTCDay(), base = R.addDays(today(), -wd(today())), last = R.addDays(today(), R.RULES.maxDays), pages = Math.floor((Date.parse(last) - Date.parse(base)) / 86400000 / 28), had = document.activeElement?.dataset?.day;
    draft.page = Math.max(0, Math.min(pages, draft.page ?? Math.floor((Date.parse(draft.date) - Date.parse(base)) / 86400000 / 28)));
    const first = R.addDays(base, draft.page * 28), days = Array.from({ length: 28 }, (_, i) => R.addDays(first, i)), mon = [...new Set(days.filter(d => d >= today() && d <= last).map(d => Number(d.slice(5, 7))))];
    $$(root, '[data-cal]').innerHTML = `<div class="mon"><button type="button" class="rnd" data-m="-1" aria-label="앞의 4주" ${draft.page ? '' : 'disabled'}>‹</button><b aria-live="polite">${mon.map(m => m + '월').join(', ')}</b><button type="button" class="rnd" data-m="1" aria-label="다음 4주" ${draft.page < pages ? '' : 'disabled'}>›</button></div><div class="grid">${[...'일월화수목금토'].map(d => `<span>${d}</span>`).join('')}${days.map(d => { const ok = d >= today() && d <= last && open(d); return `<button type="button" data-day="${d}" class="${d === today() ? 'today' : ''}" aria-pressed="${d === draft.date}" aria-label="${full(d, '00:00').replace(/\).*/, ')')}" ${ok || d === draft.date ? '' : 'disabled'}>${d.endsWith('-01') ? `<small>${Number(d.slice(5, 7))}월</small>` : d === today() ? '<small>오늘</small>' : ''}${Number(d.slice(8))}</button>`; }).join('')}</div>`;
    if (had) $$(root, `[data-day="${had}"]`)?.focus({ preventScroll: true });
    // 시간을 먼저, 그 시간의 분을 다음에 고릅니다.
    const hs = R.hoursIn(draft.date), at = document.activeElement?.closest?.('[data-times]') && Object.entries(document.activeElement.dataset)[0], cur = draft.time.slice(0, 2), none = l => l.every(t => issue(draft.date, t)), spoken = t => full(draft.date, t).replace(/^.*?\) /, '');
    const hour = ([h, l]) => `<button type="button" data-hour="${h}" aria-label="${spoken(h + ':00')}" aria-pressed="${h === cur}" ${h !== cur && none(l) ? 'disabled' : ''}>${h % 12 || 12}시</button>`;
    const min = t => `<button type="button" data-time="${t}" aria-label="${spoken(t)}" aria-pressed="${t === draft.time}" ${t !== draft.time && issue(draft.date, t) ? 'disabled' : ''}>${t.endsWith('00') ? '정각' : Number(t.slice(3)) + '분'}</button>`;
    const part = (name, list, f) => list.length ? `<div role="group" aria-label="${name}"><h3>${name}</h3><div class="times">${list.map(f).join('')}</div></div>` : '';
    $$(root, '[data-times]').innerHTML = part('오전', hs.filter(x => x[0] < '12'), hour) + part('오후', hs.filter(x => x[0] >= '12'), hour) + part('분', hs.find(x => x[0] === cur)?.[1] || [], min) + (hs.some(x => x[1].some(t => issue(draft.date, t))) ? '<p class="sub">흐린 시간은 지금 담으신 양으로는 준비가 어렵습니다.</p>' : '');
    $$(root, '[data-picked]').textContent = full(draft.date, draft.time);
    if (at) $$(root, `[data-times] [data-${at[0]}="${at[1]}"]`)?.focus({ preventScroll: true });
  }
  const pickDay = d => { draft.date = d; const s = R.slots(d); if (!s.includes(draft.time) || issue(d, draft.time)) draft.time = s.find(t => t >= draft.time && !issue(d, t)) || s.find(t => !issue(d, t)) || s[0]; };
  const pickHour = h => { const l = R.hoursIn(draft.date).find(x => x[0] === h)[1], ok = l.filter(t => !issue(draft.date, t)), same = `${h}:${draft.time.slice(3)}`; draft.time = ok.includes(same) ? same : ok[0] || l[0]; };
  const saved = () => (keep('requests') || []).filter(x => typeof x === 'string').slice(0, 8);
  function requests() {
    const at = document.activeElement?.closest?.('[data-reqs]') && Object.entries(document.activeElement.dataset)[0];
    const mine = saved(); draft.mine = draft.mine.filter(x => mine.includes(x));
    $$(root, '[data-reqs]').innerHTML = set.requests.map((x, i) => `<button type="button" data-req="${i}" aria-pressed="${draft.requests.includes(x)}">${esc(x)}</button>`).join('') + mine.map((x, i) => `<span class="own"><button type="button" data-own="${i}" aria-pressed="${draft.mine.includes(x)}">${esc(x)}</button><button type="button" data-del="${i}" aria-label="저장한 요청 지우기: ${esc(x)}">×</button></span>`).join('');
    if (at) ($$(root, `[data-${at[0]}="${at[1]}"]`) || $$(root, '#g-memo')).focus({ preventScroll: true });
    $$(root, '[data-asked]').textContent = [...draft.requests, ...draft.mine, draft.memo.trim()].filter(Boolean).join(', ') || '요청사항 고르거나 적기';
    const b = $$(root, '[data-do=save]'); b.hidden = !draft.memo.trim() || mine.includes(draft.memo.trim());
  }
  // 증빙마다 필요한 것만 묻습니다. 현금영수증 번호는 따로 적지 않으시면 연락처와 같습니다.
  const SAY = ['카드로 결제하시면 결제 뒤 이 화면에서 바로 보실 수 있습니다. 사업자 비용 처리에도 쓰실 수 있습니다.', '계좌이체로 결제하시면 발행해 드립니다.', '계좌이체로 결제하시면 이메일로 보내 드립니다. 카드로 결제하시면 카드 영수증이 세금계산서를 대신합니다.', ''];
  const proofIs = () => { const cash = draft.proof === '현금영수증', tax = draft.proof === '세금계산서', own = draft.cashUse === 'personal'; return { cash, tax, personal: cash && own, biz: tax || (cash && !own) }; };
  function proofs(total) {
    const on = proofIs(), n = $$(root, '#g-cashNo'); for (const e of root.querySelectorAll('[data-if]')) e.hidden = !on[e.dataset.if];
    if (!draft.cashOwn && n !== document.activeElement) n.value = draft.cashNo = draft.phone;
    for (const b of root.querySelectorAll('[data-proof]')) b.setAttribute('aria-pressed', String(PROOFS[b.dataset.proof] === draft.proof)); for (const b of root.querySelectorAll('[data-cash]')) b.setAttribute('aria-pressed', String(b.dataset.cash === draft.cashUse));
    const p = $$(root, '[data-proofsay]'); p.textContent = api.off ? `결제 방법은 주문을 확정하면서 알려 드립니다. ${['매장에서 카드로 결제하실 때 드립니다. 계좌로 입금하신다면 현금영수증이나 세금계산서를 골라 주세요.', '계좌로 입금하시면 발행해 드립니다.', '계좌로 입금하시면 이메일로 보내 드립니다.', ''][PROOFS.indexOf(draft.proof)] || ''}`.trim() : R.byShop(total) ? `${won(R.payMax())}이 넘는 주문은 매장에서 확정한 뒤 결제 방법을 따로 알려 드립니다.` : total > R.RULES.cardMax ? `카드로는 한 번에 ${won(R.RULES.cardMax)}까지 결제하실 수 있어, 이 주문은 계좌이체로 결제하시게 됩니다. ${draft.proof === '카드 영수증' ? '증빙이 필요하시면 현금영수증이나 세금계산서를 골라 주세요.' : draft.proof === '필요 없음' ? '' : SAY[1]}`.trim() : SAY[PROOFS.indexOf(draft.proof)]; p.hidden = !p.textContent;
  }
  const missing = (on = proofIs()) => [[draft.way, 'PICK UP과 DELIVERY 중에서 골라 주세요.', 'way'], [draft.way !== 'delivery' || draft.addr.trim(), draft.byHand ? '배달받으실 주소를 적어 주세요.' : '주소 찾기를 눌러 배달받으실 주소를 골라 주세요.', 'addr'], [draft.way !== 'delivery' || draft.addr2.trim(), '층이나 호수를 적어 주세요. 예: 8층', 'addr2'], [!set.receive.length || set.receive.includes(draft.receive), '받으실 모습을 골라 주세요.', 'receive'], [draft.name.trim(), '성함을 적어 주세요.', 'name'], [R.phoneOk(draft.phone), '휴대전화 번호를 끝까지 적어 주세요.', 'phone'], [!on.personal || R.phoneOk(draft.cashNo), '현금영수증 받으실 번호를 끝까지 적어 주세요.', 'cashNo'], [!on.biz || R.bizOk(draft.bizNo), '사업자등록번호 10자리를 다시 확인해 주세요.', 'bizNo'], [!on.tax || draft.bizName.trim(), '회사 이름을 적어 주세요.', 'bizName'], [!on.tax || draft.bizCeo.trim(), '대표자 성함을 적어 주세요.', 'bizCeo'], [!on.tax || /^\S+@\S+\.\S+$/.test(draft.bizEmail), '이메일을 확인해 주세요.', 'bizEmail']].filter(x => !x[0]);
  const place = () => [draft.addr.trim(), draft.addr2.trim()].filter(Boolean).join(', ');
  // 주소 찾기. 열리지 않거나 목록에 없으면 직접 적습니다.
  function byHand(msg = '') {
    draft.byHand = true; const a = $$(root, '#g-addr'), p = $$(root, '[data-hand]'); a.readOnly = false; a.placeholder = '도로명 주소와 건물 이름';
    $$(root, '[data-finder]').hidden = $$(root, '[data-do=find]').hidden = true; p.textContent = msg; p.hidden = !msg; a.focus();
  }
  async function find() {
    const box = $$(root, '[data-finder]'); if (!box.hidden) { box.hidden = true; return; } box.hidden = false;
    try { await api.findAddress($$(box, '[data-kakao]'), addr => { draft.addr = $$(root, '#g-addr').value = addr.slice(0, 90); box.hidden = true; update(); $$(root, '#g-addr2').focus(); }); }
    catch (e) { if (box.isConnected) { byHand(e.message); update(); } }
  }
  function update() {
    const q = s => $$(root, s), l = lines(), r = R.check({ ...draft, lines: l, closed: set.closed }, now()), some = l.length > 0, active = document.activeElement;
    if (q('#g-people') !== active) q('#g-people').value = draft.people || '';
    for (const e of root.querySelectorAll('[data-st]')) { const n = draft.qty[e.dataset.st] || 0, i = $$(e, 'input'); if (i !== active) i.value = n; e.classList.toggle('on', n > 0); $$(e, '[data-d="-1"]').setAttribute('aria-disabled', String(!n)); }
    const cups = (id, bean) => Object.keys(TEMPS).reduce((a, t) => a + (draft.qty[`${id}-${t}-${bean}`] || 0), 0);
    for (const e of root.querySelectorAll('[data-pick]')) { const [id, bean] = e.dataset.pick.split('-'); e.hidden = !cups(id, bean) && draft.split[id].length === 1; } // 담은 음료만 원두를 보여 줍니다.
    for (const e of root.querySelectorAll('[data-split]')) e.hidden = draft.split[e.dataset.split].some(b => !cups(e.dataset.split, b));
    const all = l.reduce((a, x) => a + (x.kind === 'drink' ? x.qty : 0), 0), gap = q('[data-gap]'); gap.hidden = !draft.people || !all || all === draft.people; if (!gap.hidden) gap.innerHTML = `${draft.people}명이 드시는데 음료는 ${all}잔입니다. <button type="button" class="link" data-do="refill">인원에 맞춰 다시 채우기</button>`;
    kits(); wraps(l);
    q('[data-sweetsum]').textContent = l.filter(x => x.kind === 'dessert').map(x => `${x.label} ${x.qty}개`).join(', ') || '디저트 골라 담기';
    q('[data-do=sweet]').hidden = !first('dessert'); q('[data-do=sweet]').textContent = sweets() ? '디저트 모두 빼기' : first('dessert') === 'fpl' ? '휘낭시에를 한 분에 하나씩 담기' : `${MENU.find(m => m.id === first('dessert'))?.name}, 한 분에 하나씩 담기`;
    for (const b of root.querySelectorAll('[data-way]')) b.setAttribute('aria-pressed', String(b.dataset.way === draft.way)); for (const b of root.querySelectorAll('[data-recv]')) b.setAttribute('aria-pressed', String(set.receive[b.dataset.recv] === draft.receive));
    q('[data-where-box]').hidden = draft.way !== 'delivery'; for (const e of root.querySelectorAll('[data-ask]')) e.textContent = ASK[draft.way || 'none'][e.dataset.ask]; proofs(r.total - cutOf(r.total));
    calendar(); requests();
    const bad = some ? r.problems.filter(x => x.code !== 'delivery') : [], notes = some ? r.notices : [];
    q('[data-prob]').innerHTML = bad.length || notes.length ? `<div class="note">${bad.map(x => `<p class="bad">${esc(x.text)}</p>${x.times.length ? `<div>${x.times.map(t => `<button type="button" class="alt" data-time="${t}">${full(draft.date, t).replace(/^.*?\) /, '')} 고르기</button>`).join('')}</div>` : ''}`).join('')}${notes.map(n => `<p>${esc(n)}</p>`).join('')}</div>` : '';
    const step = draft.step, page = q('form.page'); page.dataset.at = step;
    for (const b of root.querySelectorAll('[data-go]')) { const n = Number(b.dataset.go); b.disabled = n > step; b.classList.toggle('on', n <= step); if (n === step) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); }
    for (const b of root.querySelectorAll('[data-next]')) b.textContent = step < 4 ? '다음' : '주문하기'; for (const b of root.querySelectorAll('[data-do=back]')) b.hidden = step === 1;
    const day = some && step === 2 && (draft.mode === 'menu' || r.cups) ? soon() : null; q('[data-soonbox]').hidden = !day; if (day) q('[data-soon]').innerHTML = `<span>지금 담으신 메뉴는 <b>${full(...day)}</b>부터 ${draft.way === 'delivery' ? '가져다드릴 수 있습니다' : '가져가실 수 있습니다'}.</span>`;
    q('[data-when]').textContent = step < 3 ? '주문 내용' : full(draft.date, draft.time); q('[data-where]').textContent = draft.way === 'delivery' ? place() || 'DELIVERY, 가져다드립니다' : draft.way ? 'PICK UP, 매장에서 가져가기' : '받는 방법을 아직 고르지 않으셨습니다';
    q('[data-lines]').innerHTML = l.map(x => `<dt>${esc(x.label)}</dt><dd>${x.qty}${UNIT[x.kind]}</dd>`).join('') || '<dt>아직 담은 것이 없습니다</dt><dd></dd>';
    const off = cutOf(r.total); if (draft.cp) { q('[data-cut]').textContent = off ? `−${won(off)}` : ''; const n = q('[data-cpnote]'); n.hidden = !!off; n.textContent = `${won(draft.cp.min)}부터 쓰실 수 있는 ${won(draft.cp.amount)} 쿠폰이 있습니다.`; }
    for (const e of root.querySelectorAll('[data-total]')) e.textContent = won(r.total - off);
    const late = bad.some(x => x.code !== 'empty'), dock = q('[data-dock]'), stop = stuck(r); dock.classList.toggle('bad', (step > 2 && late) || (tried && !!stop && stop.step <= step));
    dock.textContent = step === 1 ? draft.way ? `${draft.way === 'pickup' ? 'PICK UP' : 'DELIVERY'}, ${draft.people || 0}명` : '받는 방법을 골라 주세요' : step === 2 ? draft.mode === 'set' && !draft.kit ? '디저트를 골라 주세요' : undone() ? `원두 ${leftSay(undone())}` : !some || (draft.mode === 'set' && !r.cups) ? '음료를 골라 주세요' : r.short ? `배달까지 ${won(r.short)}` : [r.cups && `음료 ${r.cups}잔`, r.dessert && `디저트 ${r.dessert}개`].filter(Boolean).join(', ') : late ? '시간을 다시 골라 주세요' : full(draft.date, draft.time);
    q('[data-due]').innerHTML = some && step > 2 && r.deadline ? `<dt>주문 마감</dt><dd>${R.say(r.deadline)}</dd><dt>전액 환불</dt><dd>${R.say(r.freeCancel)}까지</dd>` : '';
    const miss = missing(), err = q('[data-err]'), n = miss.length, less = r.short && some && (draft.mode === 'menu' || r.cups) ? `배달은 12만원부터입니다. ${won(r.short)} 더 담으시거나 PICK UP으로 바꿔 주세요.` : '';
    for (const p of root.querySelectorAll('[data-short]')) { p.hidden = !less; p.textContent = less; }
    for (const p of root.querySelectorAll('.field>p[id^=e-],#e-receive,#e-way')) { const k = p.id.slice(2); if (k === 'coupon') continue; const m = tried && miss.find(x => x[2] === k); p.hidden = !m; p.textContent = m ? m[1] : ''; q(`#g-${k}`)?.setAttribute('aria-invalid', String(!!m)); }
    err.textContent = !tried || !stop || stop.step > step ? '' : stop.step === 4 && n > 1 ? `${n}곳을 더 채워 주세요.` : stop.text; err.hidden = !err.textContent;
    stash({ ...draft, page: undefined });
    return r;
  }
  // 지금 담으신 메뉴로 가장 빨리 받으실 수 있는 날짜와 시간
  function soon() {
    const last = R.addDays(today(), R.RULES.maxDays);
    for (let d = today(); d <= last; d = R.addDays(d, 1)) { const t = R.slots(d).find(t => !issue(d, t)); if (t) return [d, t]; }
    return null;
  }
  // 아직 정하지 않으신 것 가운데 가장 앞의 것
  function stuck(r = R.check({ ...draft, lines: lines(), closed: set.closed }, now())) {
    const food = draft.mode === 'set' ? '#sets' : '#menu', miss = missing(), p = r.problems.find(x => !['empty', 'delivery'].includes(x.code));
    if (!draft.way) return { step: 1, text: miss[0][1], to: '#ways' };
    if (!draft.people) return { step: 1, text: '몇 분이 드시는지 적어 주세요.', to: '#g-people' };
    if (draft.mode === 'set' && !draft.kit) return { step: 2, text: '세트 디저트를 골라 주세요.', to: '[data-treats]' };
    if (undone()) return { step: 2, text: `${named(undone()).name} 원두를 정해 주세요. ${leftSay(undone())}.`, to: `[data-cup="${undone()}"] .brew` };
    if (draft.mode === 'set' && !r.cups) return { step: 2, text: '세트 음료를 골라 주세요.', to: '[data-sets]' };
    if (!r.cups && !r.dessert) return { step: 2, text: '메뉴를 골라 주세요.', to: food };
    if (r.short) return { step: 2, text: `배달은 12만원부터입니다. ${won(r.short)} 더 담으시거나 PICK UP으로 바꿔 주세요.`, to: food };
    if (p) return { step: 3, text: p.text, to: p.code === 'far' ? '#when' : '#time' };
    return miss.length ? { step: 4, text: miss[0][1], to: miss[0][2] === 'receive' ? '.recv' : `#g-${miss[0][2]}` } : null;
  }
  // 화면 옮기기. 휴대전화의 뒤로 가기로도 앞 화면에 갑니다.
  function turn(n) {
    if (n === 3 && !draft.dated && issue(draft.date, draft.time)) { const x = soon(); if (x) { pickDay(x[0]); draft.page = undefined; } } // 날짜를 고르시기 전이면 받을 수 있는 첫날로
    draft.step = n; tried = false; update(); scrollTo(0, 0); const h = $$(root, `.first[data-step="${n}"] :is(h1,h2)`); h.tabIndex = -1; h.focus({ preventScroll: true });
  }
  function go(n) {
    const by = draft.step - n; if (!by) return;
    if (by > 0 && depth >= by) { const from = draft.step; history.go(-by); setTimeout(() => { if (draft?.step === from) { depth = 0; turn(n); } }, 400); return; }
    if (by < 0) try { history.pushState({ step: n }, ''); depth++; } catch {}
    turn(n);
  }
  addEventListener('popstate', e => {
    if (!draft || !$$(root, 'form.page')) return; const n = Math.min(e.state?.step || 1, stuck()?.step || 4);
    depth = Math.max(0, depth + n - draft.step); if (n !== draft.step) turn(n);
  });
  async function submit(e) {
    e.preventDefault(); const bad = stuck();
    if (bad && bad.step <= draft.step) { if (bad.step < draft.step) go(bad.step); setTimeout(() => { tried = true; update(); const to = $$(root, bad.to); to.scrollIntoView({ block: 'center' }); (to.matches('input') ? to : $$(to, 'button:not(:disabled)'))?.focus({ preventScroll: true }); }, bad.step < draft.step ? 450 : 0); return; }
    if (draft.step < 4) return go(draft.step + 1);
    const r = update(), err = $$(root, '[data-err]');
    const btns = root.querySelectorAll('.go'); btns.forEach(b => { b.disabled = true; });
    try { hold(await api.order({ ...draft, qty: qty(), addr: place(), coupon: cutOf(r.total) ? draft.cp.code : undefined, memo: [...draft.mine, draft.memo.trim()].filter(Boolean).join(', ').slice(0, 300), token: order?.status === 'inquiry' ? state.token : undefined })); last = { name: draft.name, phone: draft.phone, addr: draft.addr, addr2: draft.addr2, byHand: draft.byHand }; draft.cp = null; stash(null); showOrder(); scrollTo(0, 0); $$(root, '[data-head]').focus({ preventScroll: true }); }
    catch (x) { err.textContent = x.message; err.hidden = false; err.scrollIntoView({ block: 'center' }); btns.forEach(b => { b.disabled = false; }); }
  }

  // 주문한 뒤
  const STEPS = [['접수', ['review']], ['확정', ['pay']], ['결제', ['paid']], ['준비', ['making', 'ready']], ['배달', ['out']], ['전달', ['done']]];
  function showOrder(msg = '') {
    root.innerHTML = `${bar}<div class="page after"><section class="hero"><h1 data-head tabindex="-1"></h1><p data-note hidden></p>${msg ? `<p class="bad" role="alert">${esc(msg)}</p>` : ''}<ol class="path"></ol><div class="pays" data-pay hidden><button class="go" data-pay-by="CARD"></button><button class="alt" data-pay-by="TRANSFER">계좌이체로 결제하기</button><p class="sub" data-paysay></p></div><p class="bad" role="alert" data-err hidden></p><button type="button" class="alt anew" data-do="again">새로 주문하기</button></section><section data-rev hidden></section><aside class="side"><div class="bill"><h2 data-when></h2><p data-where></p><dl class="facts" data-lines></dl><div class="sum"><span>합계</span><b data-total></b></div><dl class="facts sub" data-due></dl><div data-extra class="acts"></div></div></aside><section><h2>매장과 이야기하기</h2><div data-chat></div></section></div>${FOOT}`; revKey = null;
    talk = chat($$(root, '[data-chat]'), { me: 'guest', send: async t => { hold(await api.ask(state.token, t)); talk.set(order.messages); } });
    paint();
  }
  let revKey = null;
  function review() { // 쓰시는 중에 지워지지 않도록 상태가 바뀔 때만 다시 그립니다.
    const o = order, box = $$(root, '[data-rev]'), key = o.id + o.status + (o.review?.at || ''); if (key === revKey) return; revKey = key; box.hidden = o.status !== 'done'; if (box.hidden) return;
    const w = api.settings().review, v = o.review, c = v?.coupon;
    box.innerHTML = v ? `<h2 tabindex="-1">후기 감사합니다</h2>${c ? `<div class="gift"><p>다음 주문에 쓰실 ${won(c.amount)} 쿠폰</p><b data-code>${esc(c.code)}</b><p class="sub">${won(c.min)}부터, ${R.say(c.until).replace(/\).*/, ')')}까지 쓰실 수 있습니다. 이 기기에서 주문하시면 자동으로 들어갑니다.</p><button type="button" class="link" data-do="copy">번호 복사하기</button></div>` : ''}<p><span class="stars" role="img" aria-label="별점 ${v.stars}점">${stars(v.stars)}</span><br>${esc(v.text)}</p>`
      : `<h2>어떠셨나요</h2>${w.on ? `<p>후기를 남겨 주시면 다음 주문에 쓰실 ${won(w.amount)} 쿠폰을 바로 드립니다. 별점과 관계없이 같은 금액입니다.</p>` : ''}<form data-revform novalidate><fieldset class="rate"><legend>별점</legend>${[5, 4, 3, 2, 1].map(n => `<input type="radio" name="stars" id="r${n}" value="${n}"><label for="r${n}"><span aria-hidden="true">★</span><span class="vh">${n}점</span></label>`).join('')}</fieldset><div class="field"><label for="r-text">후기 (열 글자 이상)</label><textarea id="r-text" name="text" maxlength="500"></textarea></div><label class="set"><input type="checkbox" name="open">매장에서 이 후기를 소개해도 좋습니다.${w.on ? ' 쿠폰을 받고 쓴 후기라고 함께 적습니다.' : ''}</label><p class="bad" role="alert" data-reverr hidden></p><button class="go">후기 남기기</button></form>`;
  }
  root.addEventListener('submit', async e => {
    if (!e.target.matches('[data-revform]')) return; e.preventDefault(); const x = new FormData(e.target), b = $$(e.target, '.go'); b.disabled = true;
    try { hold(await api.review(state.token, { stars: Number(x.get('stars')), text: x.get('text'), open: x.has('open') })); if (order.review.coupon) keep('coupon', order.review.coupon.code); paint(); $$(root, '[data-rev] h2').focus(); }
    catch (er) { const p = $$(root, '[data-reverr]'); p.textContent = er.message; p.hidden = false; b.disabled = false; }
  });
  function paint(was) {
    const o = order, q = s => $$(root, s), live = ['review', 'pay', 'paid', 'making', 'ready', 'out', 'done'].includes(o.status), steps = STEPS.filter(s => s[0] !== '배달' || o.way === 'delivery'), at = steps.findIndex(s => s[1].includes(o.status)), facts = l => l.filter(Boolean).map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('');
    q('[data-note]').hidden = o.status !== 'review' && !o.checking; q('[data-note]').textContent = o.checking ? '다시 결제하지 마시고 잠시만 기다려 주세요. 매장에서 확인하고 이곳으로 알려 드리겠습니다.' : api.notify && !api.off && !R.byShop(o.total) ? '매장에서 확정하면 카카오톡으로 알려 드립니다. 결제는 이 화면에서 하시고, 화면을 닫으셨다면 위의 주문 찾기에서 다시 여실 수 있습니다.' : api.off || R.byShop(o.total) ? '매장에서 확정하면 이곳으로 결제 방법을 알려 드립니다. 화면을 닫으셨다면 위의 주문 찾기에서 다시 여실 수 있습니다.' : '매장에서 확정하면 이 화면에 결제 버튼이 나타납니다. 화면을 닫으셨다면 위의 주문 찾기에서 다시 여실 수 있습니다.';
    q('[data-head]').textContent = o.checking ? '결제 결과를 확인하고 있습니다.' : HEAD[o.status](o); q('.path').hidden = !live; q('.path').innerHTML = steps.map((s, i) => `<li class="${i <= at ? 'on' : ''} ${i === at ? 'now' : ''}" ${i === at ? 'aria-current="step"' : ''}>${s[0]}</li>`).join('');
    q('[data-pay]').hidden = o.status !== 'pay' || o.checking; const byBank = ['세금계산서', '현금영수증'].includes(o.proof), card = q('[data-pay-by=CARD]'), bank = q('[data-pay-by=TRANSFER]'), direct = !!o.direct, over = o.total > R.RULES.cardMax, first = byBank || over; card.hidden = over || direct; bank.hidden = direct; bank.style.gridColumn = over ? '1/-1' : ''; card.textContent = byBank ? '카드로 결제하기' : `${won(o.total)} 결제하기`; bank.textContent = first ? `계좌이체로 ${won(o.total)} 결제하기` : '계좌이체로 결제하기'; card.className = first ? 'alt' : 'go'; bank.className = first ? 'go' : 'alt'; bank.style.order = first ? -1 : 0; q('[data-paysay]').classList.toggle('info', !!o.payInfo); q('[data-paysay]').textContent = direct ? o.payInfo ? `${won(o.total)}을 ${R.say(o.deadline)}까지 결제해 주세요.\n${o.payInfo}` : '결제 방법을 매장에서 채팅이나 전화로 알려 드리겠습니다.' : over ? `카드로는 한 번에 ${won(R.RULES.cardMax)}까지 결제하실 수 있어 계좌이체로 받습니다.${o.proof === '카드 영수증' ? ' 현금영수증이나 세금계산서가 필요하시면 채팅으로 알려 주세요.' : ''}` : byBank ? `카드로 결제하시면 ${o.proof} 대신 카드 영수증이 나옵니다.` : o.proof === '카드 영수증' ? '계좌이체로 결제하시면 카드 영수증이 나오지 않습니다.' : ''; q('[data-paysay]').hidden = !q('[data-paysay]').textContent; review();
    q('[data-when]').textContent = full(o.date, o.time); q('[data-where]').textContent = o.way === 'delivery' ? o.addr : '매장에서 받기'; q('[data-total]').textContent = won(o.total);
    q('[data-lines]').innerHTML = facts([...o.lines.map(l => [l.label, `${l.qty}${UNIT[l.kind]}`]), o.coupon && ['쿠폰', `−${won(o.coupon.amount)}`]]);
    q('[data-due]').innerHTML = facts([o.receive && ['받으실 모습', o.receive], (o.requests?.length || o.memo) && ['요청', [...(o.requests || []), o.memo].filter(Boolean).join(', ')], o.status === 'pay' && (!o.direct || o.payInfo) && ['결제 마감', R.say(o.deadline)], o.payment?.refunded && ['환불', won(o.payment.refunded)], ['증빙', o.proof], ['주문 번호', o.id]]);
    const rc = o.payment?.receipt; q('[data-extra]').innerHTML = (/^https:\/\//.test(rc || '') ? `<a class="alt" href="${esc(rc)}" target="_blank" rel="noopener">영수증 보기</a>` : '') + (['review', 'pay', 'paid', 'making'].includes(o.status) && !o.checking ? '<button class="link" data-do="quote">주문 취소하기</button>' : '');
    talk.set(o.messages); if (was && was !== o.status) q('[data-err]').hidden = true;
  }
  const fail = e => { const el = $$(root, '[data-err]'); if (el) { el.textContent = e.message; el.hidden = false; el.scrollIntoView({ block: 'center' }); } };
  root.addEventListener('keydown', e => { const d = e.target.dataset?.day, by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]; if (!d || !by) return; e.preventDefault(); let t = R.addDays(d, by); for (let i = 0; i < 8 && $$(root, `[data-day="${t}"]`)?.disabled; i++) t = R.addDays(t, by); $$(root, `[data-day="${t}"]`)?.focus(); });
  // 인원의 −, + 는 누르고 있으면 계속 바뀝니다.
  let held = false, hold1; const step = by => people(Math.max(1, (draft.people || 0) + Number(by))), letGo = () => clearTimeout(hold1);
  root.addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-p]'); held = false; letGo(); if (!b || e.button) return;
    const more = () => { if (!b.isConnected) return; held = true; step(b.dataset.p); update(); hold1 = setTimeout(more, 90); }; hold1 = setTimeout(more, 450);
  });
  for (const x of ['pointerup', 'pointercancel']) addEventListener(x, letGo);
  root.addEventListener('pointerout', e => { if (e.target.closest('[data-p]')) letGo(); });
  root.addEventListener('contextmenu', e => { if (e.target.closest('[data-p]')) e.preventDefault(); });
  root.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b || !root.contains(b)) return; const d = b.dataset, flip = (a, x) => a.includes(x) ? a.filter(y => y !== x) : [...a, x];
    if (d.k && d.d) { draft.qty[d.k] = clamp((draft.qty[d.k] || 0) + Number(d.d)); if (!d.k.includes('-')) draft.each = false; }
    else if (d.set) { pickSet(d.set); $$(root, SET_DRINKS.includes(d.set) ? `[data-set="${d.set}"]` : '[data-do=more]')?.focus({ preventScroll: true }); } else if (d.per) { draft.per = Number(d.per); if (draft.kit) fillKit(); sets(); } else if (d.treat) pickTreat(d.treat); else if (d.wrap) { draft.plated = d.wrap === 'plate'; draft.plates = 0; } else if (d.plate) { draft.plates = Math.max(1, lines().find(x => x.kind === 'plate').qty + Number(d.plate)); draft.plates = lines().find(x => x.kind === 'plate').qty; } else if (d.kb) { const [id, to] = d.kb.split(':'); draft.split[id] = [to]; delete draft.brew[id]; fillKit(); sets(); $$(root, `[data-kb="${d.kb}"]`).focus({ preventScroll: true }); } else if (d.brew) {
      const id = d.brew, b = brewOf(id); if (b) { // 한 가지로 돌아가면 가장 많이 고르신 원두로
        const by = x => sum(Object.fromEntries(Object.entries(b).filter(([k]) => k.endsWith(x)))), top = BEANS.map(x => x.id).sort((x, y) => by(y) - by(x))[0]; if (by(top)) draft.split[id] = [top]; delete draft.brew[id];
      } else draft.brew[id] = {};
      fillKit(); sets(); $$(root, `[data-brew="${id}"]`).focus({ preventScroll: true });
    } else if (d.mx) mixTo(d.mx, mixAt(d.mx) + Number(d.by));
    else if (d.mode) { mode(d.mode); $$(root, `[data-mode="${d.mode}"]`)?.focus({ preventScroll: true }); } else if (d.do === 'more') draft.more = !draft.more; else if (d.go) return go(Number(d.go)); else if (d.do === 'back') return go(draft.step - 1);
    else if (d.p) { if (held && e.detail) { held = false; return; } step(d.p); }
    else if (d.m) { draft.page += Number(d.m); update(); ($$(root, `[data-m="${d.m}"]:not(:disabled)`) || $$(root, '[data-m]:not(:disabled)'))?.focus({ preventScroll: true }); return; }
    else if (d.day) { draft.dated = true; pickDay(d.day); } else if (d.time) draft.time = d.time; else if (d.hour) pickHour(d.hour);
    else if (d.bean) { const [id, n, to] = d.bean.split(':'), from = draft.split[id][n]; if (to !== from) { for (const t of tempsOf(named(id))) { draft.qty[`${id}-${t}-${to}`] = draft.qty[`${id}-${t}-${from}`] || 0; draft.qty[`${id}-${t}-${from}`] = 0; } draft.split[id][n] = to; drinks(); $$(root, `[data-bean="${d.bean}"]`).focus({ preventScroll: true }); } }
    else if (d.split) { const s = draft.split[d.split]; s.push(BEANS.find(x => set.beans[x.id].on && !s.includes(x.id)).id); drinks(); $$(root, `[data-k^="${d.split}-"][data-k$="-${s.at(-1)}"][data-d="1"]`).focus({ preventScroll: true }); }
    else if (d.unsplit) { const [id, n] = d.unsplit.split(':'), [gone] = draft.split[id].splice(n, 1); for (const t in TEMPS) draft.qty[`${id}-${t}-${gone}`] = 0; drinks(); $$(root, `[data-split="${id}"]`)?.focus({ preventScroll: true }); }
    else if (d.proof) { draft.proof = PROOFS[d.proof]; tried = false; } else if (d.cash) { draft.cashUse = d.cash; tried = false; }
    else if (d.way) draft.way = d.way; else if (d.recv) draft.receive = set.receive[d.recv];
    else if (d.req) draft.requests = flip(draft.requests, set.requests[d.req]); else if (d.own) draft.mine = flip(draft.mine, saved()[d.own]); else if (d.del) keep('requests', saved().filter((_, i) => i !== Number(d.del)));
    else if (d.do === 'save') { const m = draft.memo.trim(); keep('requests', [...saved(), m].slice(-8)); if (saved().includes(m)) { draft.mine.push(m); draft.memo = $$(root, '#g-memo').value = ''; } }
    else if (d.do === 'find') return find(); else if (d.do === 'byhand') byHand();
    else if (d.do === 'refill') people(draft.people, true);
    else if (d.do === 'cpopen') { draft.cpOpen = true; coupon(); $$(root, '#g-coupon').focus(); }
    else if (d.do === 'cpoff') { draft.cp = null; draft.noCp = true; draft.cpOpen = false; coupon(); }
    else if (d.do === 'cpuse') return useCoupon();
    else if (d.do === 'sweet') { const on = sweets(); for (const i of MENU) if (i.kind === 'dessert') draft.qty[i.id] = 0; draft.each = !on; if (!on) draft.qty[first('dessert')] = draft.people || 1; }
    else return after(b, d);
    update();
  });
  async function after(b, d) {
    if (d.do === 'lookup') { $$(seek, '.bad').hidden = true; seek.showModal(); recall(); return; }
    if (d.do === 'ask') { if ($$(root, '.after')) { $$(root, '[data-chat]').scrollIntoView({ block: 'center' }); $$(root, '[data-chat] textarea').focus({ preventScroll: true }); } else openAsk(); }
    else if (d.payBy) { b.disabled = true; try { const o = await api.pay(order, d.payBy); if (o) { order = o; paint('pay'); } } catch (x) { fail(x); } b.disabled = false; }
    else if (d.do === 'quote') { try { const q = await api.quote(state.token); $$(root, '[data-extra]').innerHTML = `<p>${!order.payment ? '아직 결제 전이라 바로 취소됩니다.' : q.fee ? `지금 취소하시면 ${won(q.fee)}을 빼고 ${won(q.refund)}을 돌려드립니다.` : `지금 취소하시면 ${won(q.refund)} 전액을 돌려드립니다.`}</p><button class="alt" data-do="cancel">취소하기</button><button class="link" data-do="keep">그대로 두기</button>`; } catch (x) { fail(x); } }
    else if (d.do === 'cancel') { b.disabled = true; try { order = await api.cancel(state.token); paint(); $$(root, '[data-head]').focus(); } catch (x) { fail(x); paint(); } }
    else if (d.do === 'keep') paint();
    else if (d.do === 'copy') { try { await navigator.clipboard.writeText(order.review.coupon.code); b.textContent = '복사했습니다'; } catch { b.textContent = '번호를 길게 눌러 복사해 주세요'; } }
    else if (d.open) return openPast(d.open, b);
    else if (d.do === 'again') { fresh(); $$(root, 'h1').tabIndex = -1; $$(root, 'h1').focus({ preventScroll: true }); }
  }
  document.body.append(sheet, seek);
  (async () => {
    // 주소에 주문이 적혀 있으면(알림톡 링크, 결제 뒤) 그 주문을, 그냥 들어오셨으면 새 주문을 엽니다.
    if (state.home) { const t = state.token; if (t) try { const o = await api.peek(t); if (o.status === 'inquiry') keep('inquiry', asked = t); else note(t); } catch (e) { if (e.status !== 404) note(t); } return fresh(notice); }
    if (state.token) try { hold(await api.see(state.token)); ask.set(order.messages); } catch (e) { if (e.status === 404) { state.token = null; onState(state); } }
    listen(); if (order && order.status !== 'inquiry') showOrder(notice); else showForm(notice); recall();
  })();
  return { refresh() { if (!order || order.status === 'inquiry') { showForm(); recall(); } else { const l = $$(root, '[data-chat] .log'); if (l) l.scrollTop = l.scrollHeight; } } };
}
