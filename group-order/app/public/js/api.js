// 실제 서버와 이야기하는 부분
let skew = 0;
const call = async (path, { body, token } = {}) => {
  let r; try { r = await fetch('/api/' + path, { method: body ? 'POST' : 'GET', headers: { ...(body && { 'Content-Type': 'application/json' }), ...(token && { 'X-Order': token }) }, body: body && JSON.stringify(body) }); } catch { throw new Error('인터넷 연결을 확인하고 다시 해 주세요.'); }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || '처리하지 못했습니다. 잠시 뒤 다시 해 주세요.'), { status: r.status }); return j;
};
// 서버가 다시 켜지는 동안 오류를 답하면 브라우저는 다시 연결하지 않습니다. 그때는 간격을 늘려 가며 새로 엽니다.
const listen = (path, cb, again, state) => {
  let s, timer, lost = false, wait = 1000;
  const open = () => {
    s = new EventSource('/api/' + path); s.onmessage = e => cb(JSON.parse(e.data));
    s.onopen = () => { wait = 1000; state?.(true); if (lost) { lost = false; again?.(); } };
    s.onerror = () => { lost = true; state?.(false); if (s.readyState === 2) { timer = setTimeout(open, wait); wait = Math.min(wait * 2, 8000); } };
  };
  open(); return () => { clearTimeout(timer); s.close(); };
};
// 체험 모드나 KCP 시험용 사이트코드로 켠 서버에서는 진짜 주문으로 오해하지 않도록 맨 위에 알립니다.
const demoBar = msg => { if (document.querySelector('.demo')) return; const p = document.createElement('p'); p.className = 'demo'; p.textContent = msg; document.body.prepend(p); };
export const config = async () => { const c = await call('config'); skew = c.now - Date.now(); if (c.demo) demoBar('체험용입니다. 접수와 결제가 실제로 되지 않으니 실제 연락처는 적지 말아 주세요.'); else if (c.pay === 'test') demoBar('문 열기 전 시험 운영 중입니다. 결제하셔도 메뉴가 준비되지 않습니다. 카카오페이머니는 시험 중에도 돈이 실제로 나가니 고르지 말아 주세요.'); return c; };
const now = () => Date.now() + skew;
const script = (src, has, fail) => new Promise((ok, no) => { if (has()) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error(fail)); }; document.head.append(s); });
// 카카오 우편번호 서비스. 키가 필요 없고, 손님이 고른 주소만 받아 옵니다.
async function findAddress(host, done) {
  await script('https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js', () => window.kakao?.Postcode, '주소 찾기를 열지 못했습니다. 주소를 직접 적어 주세요.');
  host.textContent = '';
  new window.kakao.Postcode({
    oncomplete: d => done((d.roadAddress || d.autoRoadAddress || d.jibunAddress) + (d.buildingName ? ` (${d.buildingName})` : '')),
    onresize: s => { host.style.height = s.height + 'px'; }, width: '100%', height: '100%', maxSuggestItems: 5,
  }).embed(host);
}
export const guestApi = cfg => ({
  findAddress, notify: cfg.notify, off: !cfg.demo && !cfg.pay, // off: 온라인 결제가 없어 매장이 직접 결제받습니다.
  now, settings: () => cfg.settings, order: x => call('orders', { body: x }), find: (id, phone) => call('find', { body: { id, phone } }), ask: (token, text) => call('ask', { body: { token, text } }), see: token => call('mine', { token }), peek: token => call('mine/peek', { token }), quote: token => call('mine/quote', { token }), cancel: token => call('mine/cancel', { token, body: {} }), review: (token, x) => call('mine/review', { token, body: x }), coupon: code => call('coupon', { body: { code } }), watch: (token, cb) => listen(`mine/${token}/live`, cb),
  async pay(o, method) {
    if (cfg.demo) return call('mine/demo-pay', { token: o.token, body: {} });
    // KCP 결제창은 화면 전체를 옮겨서 엽니다. 아이패드는 맥으로 표시되어 손가락 입력으로 가립니다.
    const phone = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
    const { url, fields } = await call('mine/pay', { token: o.token, body: { method, phone } }), f = document.createElement('form');
    f.method = 'post'; f.action = url; f.hidden = true; for (const k in fields) { const i = document.createElement('input'); i.type = 'hidden'; i.name = k; i.value = fields[k]; f.append(i); }
    document.body.append(f); f.submit(); await new Promise(r => setTimeout(r, 8000)); f.remove();
  },
});
export const shopApi = { now, settings: async () => (await call('config')).settings, saveSettings: s => call('shop/settings', { body: s }), posCheck: () => call('shop/pos'), posSample: () => call('shop/pos', { body: {} }), noteCheck: () => call('shop/note'), noteSample: (kind, phone) => call('shop/note', { body: { kind, phone } }), list: () => call('shop/orders'), login: password => call('shop/login', { body: { password } }), see: id => call('shop/orders/' + id, { body: { action: 'see' } }), say: (id, text) => call('shop/orders/' + id, { body: { action: 'say', text } }), act: (id, action, arg) => call('shop/orders/' + id, { body: { ...arg, action } }), watch: (cb, again, state) => listen('shop/live', cb, again, state) };
