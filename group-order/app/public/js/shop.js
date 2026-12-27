import * as R from '../shared/rules.js';
import { STATUS, LIVE } from '../shared/core.js';
import { BEANS } from '../shared/menu.js';
import { logoSvg } from './logo.js';
import { esc, $$, chat, tel } from './ui.js';

const won = R.won, MAKE = 0.5, WRAP = 10, WALK = 10; // 한 잔 30초(30잔 15분), 포장과 이동은 10분씩으로 잡은 어림값
const unread = o => o.messages.slice(o.seenShop).filter(m => m.from === 'guest').length;
const when = o => R.at(o.date, o.time), startAt = o => when(o) - (o.cups * MAKE + WRAP + (o.way === 'delivery' ? WALK : 0)) * 60000;
export const slip = o => `<div class="slip"><h3>${R.say(when(o))}</h3><p>${o.way === 'delivery' ? `배달, ${esc(o.addr)}` : '매장 픽업'}</p><hr><ul>${o.lines.map(l => `<li><span>${esc(l.label)}</span><span>${l.qty}</span></li>`).join('')}</ul>${o.receive || o.requests?.length || o.memo ? `<hr><p>${esc([o.receive && `받는 모습: ${o.receive}`, ...(o.requests || []), o.memo].filter(Boolean).join('\n'))}</p>` : ''}<hr><p>${esc(o.name)} ${tel(o.phone)}\n${won(o.total)} ${o.payment ? '결제 완료' : '결제 전'}\n증빙: ${esc(o.proof)}\n${esc(o.id)}</p></div>`;

export function mountShop(root, api, { state = {}, print = null } = {}) {
  let orders = new Map(), talk = null, seenPaid = null, form = '';
  root.innerHTML = `<div class="shop"><nav class="list" aria-label="주문 목록"><header>${logoSvg('mark')}<span class="sub" data-day></span><button class="link" data-set>설정</button></header><div data-rows></div>${print ? '<label class="set"><input type="checkbox" data-auto>확정되면 주문서 자동 출력</label>' : ''}</nav><main class="det"></main></div>`;
  const shell = $$(root, '.shop'), det = $$(root, '.det'), cur = () => orders.get(state.id), auto = $$(root, '[data-auto]');
  if (auto) { try { auto.checked = localStorage.getItem('auto') === '1'; } catch {} auto.onchange = () => { try { localStorage.setItem('auto', auto.checked ? '1' : '0'); } catch {} }; }

  function rows() {
    const all = [...orders.values()], today = R.dateOf(api.now()), by = (a, b) => when(a) - when(b), used = new Set();
    const groups = [['먼저 볼 것', all.filter(o => o.status === 'review' || unread(o)).sort((a, b) => a.createdAt - b.createdAt)], ['오늘', all.filter(o => LIVE.includes(o.status) && o.date <= today).sort(by)], ['다가오는 주문', all.filter(o => LIVE.includes(o.status)).sort(by)], ['결제 기다리는 중', all.filter(o => o.status === 'pay').sort(by)], ['지난 주문과 문의', all.sort((a, b) => b.createdAt - a.createdAt)]];
    $$(root, '[data-day]').textContent = R.say(R.at(today, '00:00')).replace(/\).*/, ')');
    $$(root, '[data-rows]').innerHTML = groups.map(([name, list]) => { list = list.filter(o => !used.has(o.id)); list.forEach(o => used.add(o.id)); return list.length ? `<h2>${name}</h2>${list.slice(0, 60).map(o => `<button class="row" data-id="${esc(o.id)}" aria-current="${o.id === state.id}"><b>${o.date ? o.date === today ? esc(o.time) : esc(o.date.slice(5).replace('-', '.')) : '문의'}</b><span>${esc(o.name || '손님')}</span><span class="${unread(o) ? 'new' : 'sub'}">${unread(o) ? `새 메시지 ${unread(o)}` : STATUS[o.status]}</span>${o.lines ? `<span class="sub more">${[o.cups && `${o.cups}잔`, o.desserts && `디저트 ${o.desserts}개`, o.way === 'delivery' ? '배달' : '픽업', o.status === 'paid' && `${R.timeOf(startAt(o))} 시작`].filter(Boolean).join(', ')}</span>` : ''}</button>`).join('')}` : ''; }).join('') || '<p class="none sub">아직 주문이 없습니다. 손님이 주문하면 바로 나타납니다.</p>';
    const n = all.reduce((a, o) => a + unread(o) + (o.status === 'review'), 0); if (api.title !== false) document.title = n ? `(${n}) 니트커피 주문` : '니트커피 주문';
  }
  const NEXT = { review: [['approve', '받겠다고 답하기'], ['time', '시간 바꾸기'], ['decline', '어렵다고 답하기']], pay: [['time', '시간 바꾸기'], ['decline', '주문 닫기']], paid: [['make', '만들기 시작'], ['time', '시간 바꾸기'], ['refund', '환불하기']], making: [['ready', '포장 완료'], ['refund', '환불하기']], ready: [['done', '전달 완료'], ['noshow', '안 찾아가심'], ['refund', '환불하기']], out: [['done', '전달 완료'], ['refund', '환불하기']], done: [['refund', '환불하기']] };
  function acts(o) {
    let a = [...(NEXT[o.status] || [])]; if (o.status === 'ready' && o.way === 'delivery') a = [['out', '배달 출발'], ['refund', '환불하기']];
    if (o.payment && !o.proofDone && ['현금영수증', '세금계산서'].includes(o.proof) && [...LIVE, 'done'].includes(o.status)) a.push(['proof', `${o.proof} 발행함`]);
    const main = !['done', 'pay'].includes(o.status);
    return a.map(([k, t], i) => `<button class="${i || !main ? 'alt' : 'go'}" data-act="${k}">${t}</button>`).join('');
  }
  const FORMS = {
    time: o => { const t = R.dateOf(api.now()), ds = Array.from({ length: 31 }, (_, i) => R.addDays(t, i)).filter(d => R.slots(d).length); return `<div class="field"><label for="s-date">날짜</label><select id="s-date" name="date">${ds.map(d => `<option value="${d}" ${d === o.date ? 'selected' : ''}>${R.say(R.at(d, '00:00')).replace(/\).*/, ')')}</option>`).join('')}</select></div><div class="field"><label for="s-time">시간</label><select id="s-time" name="time">${R.slots(o.date).map(x => `<option ${x === o.time ? 'selected' : ''}>${x}</option>`).join('')}</select></div><button class="go">이 시간으로 바꾸기</button>`; },
    decline: () => '<div class="field"><label for="s-reason">손님께 드릴 말씀</label><input id="s-reason" name="reason" maxlength="200" value="그 시간에는 주문이 몰려 있습니다."></div><button class="go">답하기</button>',
    refund: o => `<div class="field"><label for="s-amount">금액 (최대 ${won(o.payment.amount - o.payment.refunded)})</label><input id="s-amount" name="amount" inputmode="numeric" required></div><div class="field"><label for="s-reason">손님께 보일 이유</label><input id="s-reason" name="reason" maxlength="200" required placeholder="예: 라떼 한 잔이 빠졌습니다."></div><button class="go">환불하기</button>`,
    noshow: () => '<p style="flex:1 1 100%">40%를 빼고 나머지를 바로 환불합니다.</p><button class="go">환불하고 닫기</button>',
  };
  let shownId = null;
  function detail(force) {
    const o = cur(); shell.classList.toggle('open', !!o || state.id === 'set');
    if (!o && state.id === 'set') return settings();
    if (!o) { shownId = null; det.innerHTML = '<p class="empty">왼쪽에서 주문을 고르세요.</p>'; return; }
    if (force || shownId !== o.id) {
      shownId = o.id; form = '';
      det.innerHTML = `<div><button class="link back" data-back>목록으로</button><h1 data-h></h1><p class="sub" data-s></p></div><div><div class="acts" data-acts></div><p class="sub" style="margin-top:12px"><span data-pos></span> <button class="link" data-posgo data-act="pos">지금 넣기</button></p><form class="ask" data-form hidden style="margin-top:12px"></form><p class="bad" role="alert" data-err hidden></p></div><div class="two"><section><h2 style="margin-bottom:14px">손님과 이야기하기</h2><div data-chat></div></section><section data-paper><h2 style="margin-bottom:14px">주문서</h2><div data-slip></div>${print ? '<button class="alt" data-print style="margin-top:14px">출력하기</button>' : ''}</section></div>`;
      talk = chat($$(det, '[data-chat]'), { me: 'shop', quick: ['확인하고 바로 말씀드리겠습니다.', '몇 층으로 가져다드리면 될까요?', '5분 뒤 도착합니다.'], send: async t => take(await api.say(o.id, t)) });
      }
    if (unread(o) && root.offsetParent !== null && !document.hidden) api.see(o.id).then(take, () => {});
    const q = s => $$(det, s), has = !!o.lines;
    q('[data-h]').textContent = has ? `${R.say(when(o))} ${o.way === 'delivery' ? '배달' : '픽업'}` : '주문 전 문의'; q('[data-s]').textContent = [has && `${o.name} ${tel(o.phone)}`, STATUS[o.status], o.status === 'review' && `확인할 것: ${o.why.join(', ')}`, o.status === 'paid' && `${R.timeOf(startAt(o))}에 만들기 시작하면 맞습니다`, o.biz && `사업자번호 ${o.biz.no}, ${o.biz.email}`, o.payment?.refunded && `환불 ${won(o.payment.refunded)}`].filter(Boolean).join('. ');
    q('[data-acts]').innerHTML = acts(o); q('[data-pos]').textContent = posText(o); q('[data-posgo]').hidden = !(api.pos && o.payment && LIVE.includes(o.status) && !o.pos?.id); q('[data-paper]').hidden = !has; talk.set(o.messages);
    if (has) q('[data-slip]').innerHTML = slip(o);
  }
  const posText = o => !o.payment || !api.pos ? '' : o.pos?.cancelled ? '토스 포스에서도 취소했습니다.' : o.pos?.id ? (o.payment.refunded ? '토스 포스에 넣은 뒤 일부를 환불했습니다. 포스 매출은 직접 맞춰 주세요.' : '토스 포스에 넣고 주문서를 뽑았습니다.') : o.pos?.error ? `토스 포스에 넣지 못했습니다: ${o.pos.error}. 자동으로 다시 시도합니다.` : LIVE.includes(o.status) ? '토스 포스에는 받는 날 문 여는 시간에 자동으로 들어갑니다.' : '';
  async function settings() {
    if (shownId === 'set') return; shownId = 'set'; const s = await api.settings(); if (state.id !== 'set') return;
    det.innerHTML = `<div><button class="link back" data-back>목록으로</button><h1>설정</h1></div><form class="conf" data-conf><section><h2>원두</h2>${BEANS.map(b => `<div class="cb"><label class="set"><input type="checkbox" name="on-${b.id}" ${s.beans[b.id].on ? 'checked' : ''}>${b.name}</label><div class="field"><label for="x-${b.id}">한 잔에 더 받을 금액</label><input id="x-${b.id}" name="ex-${b.id}" inputmode="numeric" value="${s.beans[b.id].extra}"></div></div>`).join('')}</section><section><h2>미리 저장해 둔 요청</h2><div class="field"><label for="x-req">한 줄에 하나씩, 12개까지</label><textarea id="x-req" name="requests" rows="8">${esc(s.requests.join('\n'))}</textarea></div></section><section><h2>받으실 모습</h2><div class="field"><label for="x-rec">한 줄에 하나씩, 4개까지. 비워 두면 손님에게 보이지 않습니다</label><textarea id="x-rec" name="receive" rows="4">${esc(s.receive.join('\n'))}</textarea></div></section><div class="acts"><button class="go">저장하기</button><p data-saved role="status"></p></div></form>`;
  }
  function take(o) { orders.set(o.id, o); rows(); if (o.id === state.id) detail(); }
  function live(o) { const old = orders.get(o.id), fresh = unread(o) > (old ? unread(old) : 0) || (o.status === 'review' && old?.status !== 'review'); const sheet = o.status === 'paid' && o.payment && !seenPaid.has(o.id); if (o.payment) seenPaid.add(o.id); take(o); if (sheet && auto?.checked) print(slip(o)); if (fresh || sheet) beep(); }
  let ac; const beep = () => { if (!ac) return; const g = ac.createGain(), s = ac.createOscillator(); s.frequency.value = 660; g.gain.setValueAtTime(.12, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + .5); s.connect(g).connect(ac.destination); s.start(); s.stop(ac.currentTime + .5); };
  root.addEventListener('pointerdown', () => { try { ac ||= new AudioContext(); } catch {} }, { once: true });
  const run = async (action, arg) => { const er = $$(det, '[data-err]'); try { const o = await api.act(state.id, action, arg); form = ''; $$(det, '[data-form]').hidden = true; er.hidden = true; take(o); } catch (e) { er.textContent = e.message; er.hidden = false; } };
  root.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if ('set' in d) { state.id = 'set'; rows(); detail(); if (innerWidth <= 900) scrollTo(0, 0); }
    else if (d.id) { state.id = d.id; rows(); detail(true); if (innerWidth <= 900) scrollTo(0, 0); }
    else if ('back' in d) { state.id = null; rows(); detail(); }
    else if (d.act) { const f = $$(det, '[data-form]'); if (FORMS[d.act]) { if (form === d.act) { form = ''; f.hidden = true; } else { form = d.act; f.innerHTML = FORMS[d.act](cur()); f.hidden = false; } } else { b.disabled = true; await run(d.act); } }
    else if ('print' in d) print(slip(cur()));
  });
  root.addEventListener('change', e => { if (e.target.name === 'date') $$(det, '#s-time').innerHTML = R.slots(e.target.value).map(x => `<option>${x}</option>`).join(''); });
  root.addEventListener('submit', async e => { if (e.target.matches('[data-conf]')) { e.preventDefault(); const x = new FormData(e.target), p = $$(det, '[data-saved]'); try { await api.saveSettings({ beans: Object.fromEntries(BEANS.map(b => [b.id, { on: x.has('on-' + b.id), extra: Number(String(x.get('ex-' + b.id)).replace(/\D/g, '')) }])), requests: x.get('requests').split('\n'), receive: x.get('receive').split('\n') }); shownId = null; await settings(); $$(det, '[data-saved]').textContent = '저장했습니다. 새 주문부터 적용됩니다.'; } catch (er) { p.textContent = er.message; } return; } if (!e.target.matches('[data-form]')) return; e.preventDefault(); const x = Object.fromEntries(new FormData(e.target)); if (x.amount) x.amount = Number(String(x.amount).replace(/\D/g, '')); run(form, x); });
  const load = async () => { const list = await api.list(); orders = new Map(list.map(o => [o.id, o])); seenPaid ||= new Set(list.filter(o => o.payment).map(o => o.id)); rows(); detail(); };
  load().then(() => api.watch(live, load)); setInterval(rows, 60000);
  document.addEventListener('visibilitychange', () => detail());
  return { refresh: load };
}
