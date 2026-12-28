import { timeOf, dateOf } from '../shared/rules.js';
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const node = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
export const $$ = (root, sel) => root.querySelector(sel);
export const bizNo = n => String(n ?? '').replace(/\D/g, '').replace(/^(\d{3})(\d{2})(\d{5})$/, '$1-$2-$3');
export const tel = p => esc(p).replace(/^(02|\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3');
// 글씨 쓰던 자리를 지키며 새 메시지만 덧붙이는 채팅
export function chat(host, { me, send, quick = [], fill = false, text = '' }) {
  host.classList.add('chat');
  host.innerHTML = `<ul class="log" aria-live="polite" tabindex="0" aria-label="대화"></ul><div><div class="quick">${quick.map(q => `<button type="button">${esc(q)}</button>`).join('')}</div><p class="bad" role="alert" hidden></p></div><form class="send"><textarea aria-label="메시지" placeholder="메시지를 적어 주세요" maxlength="1000"></textarea><button>보내기</button></form>`;
  const log = $$(host, '.log'), box = $$(host, 'textarea'), err = $$(host, '.bad'); let shown = 0, busy = false; box.value = text; log.onscroll = () => log.classList.toggle('cut', log.scrollTop > 4);
  const out = async text => { if (!text.trim() || busy) return false; busy = true; try { await send(text); err.hidden = true; return true; } catch (e) { err.textContent = e.message; err.hidden = false; return false; } finally { busy = false; } };
  $$(host, 'form').onsubmit = async e => { e.preventDefault(); const v = box.value; if (await out(v) && box.value === v) box.value = ''; };
  box.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $$(host, 'form').requestSubmit(); } };
  $$(host, '.quick').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (fill) { box.value = b.textContent; box.focus(); } else out(b.textContent); };
  return { text: () => box.value, set(messages) {
    if (messages.length < shown) { log.innerHTML = ''; shown = 0; }
    for (const m of messages.slice(shown)) log.append(node(`<li class="${m.from === me ? 'me' : m.from === 'system' ? 'sys' : ''}"><span>${esc(m.text)}</span><time>${dateOf(m.at).slice(5).replace('-', '.')} ${timeOf(m.at)}</time></li>`));
    if (messages.length !== shown) { shown = messages.length; log.scrollTop = log.scrollHeight; }
  } };
}
export const stars = n => '★'.repeat(n) + '☆'.repeat(5 - n);
// 새로 고쳐도 적던 주문이 남도록 이 창에만 잠깐 둡니다.
export const hold = v => { try { if (v === undefined) return JSON.parse(sessionStorage.getItem('draft')); if (v) sessionStorage.setItem('draft', JSON.stringify(v)); else sessionStorage.removeItem('draft'); } catch { return null; } };
export const keep = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)); } catch { return null; } };
