import test from 'node:test';
import http from 'node:http';
import { strict as a } from 'node:assert';
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createApp } from '../server.js';
import { TEMPLATES } from '../notify.js';
import { at } from '../public/shared/rules.js';

const PW = 'only-for-this-test', DAY = '2027-01-13';
const order = (x = {}) => ({ way: 'pickup', date: DAY, time: '15:00', qty: { 'ame-ice-cotton': 10, 'lat-hot-cotton': 4 }, name: '홍길동', phone: '010-0000-0000', proof: '카드 영수증', ...x });
const wait = async f => { for (let i = 0; i < 100; i++) { if (f()) return; await new Promise(r => setTimeout(r, 10)); } throw new Error('기다리다 끝남'); };
// 승인받은 템플릿과 그 번호. 받은 변수를 넣어 손님이 보실 글로 되돌립니다.
const KAKAO = { KAKAO_PF_ID: 'PF', ...Object.fromEntries(Object.keys(TEMPLATES).map(k => [`KAKAO_T_${k.toUpperCase()}`, `T-${k}`])) };
const read = m => ({ ...m, text: TEMPLATES[m.kakaoOptions.templateId.slice(2)][1].replace(/#\{[^}]+\}/g, k => m.kakaoOptions.variables[k]) });
// 솔라피 흉내: 실제로는 아무에게도 보내지 않습니다.
async function boot(extra = {}) {
  const sent = [], all = [], act = { fail: null, status: 200, seen: '4000' };
  const fake = http.createServer(async (q, s) => {
    let b = ''; for await (const c of q) b += c;
    const h = Object.fromEntries(q.headers.authorization.replace('HMAC-SHA256 ', '').split(', ').map(x => x.split('='))), good = h.signature === createHmac('sha256', 'secret').update(h.date + h.salt).digest('hex');
    const out = (c, j) => { s.writeHead(c, { 'content-type': 'application/json' }); s.end(JSON.stringify(j)); };
    if (!good) return out(403, { errorCode: 'SignatureDoesNotMatch', errorMessage: '서명이 다릅니다' });
    if (q.url === '/cash/v1/balance') return out(200, { balance: 12000, point: 300 });
    if (q.url.startsWith('/messages/v4/list?groupId=G')) { act.looks = (act.looks || 0) + 1; return out(200, { messageList: { M: { statusCode: act.seen, reason: '알 수 없음' } } }); }
    a.equal(q.url, '/messages/v4/send-many/fast'); all.push(JSON.parse(b).messages); sent.push(read(all.at(-1)[0]));
    if (act.status !== 200) return out(act.status, {}); out(200, { failedMessageList: act.fail ? [{ statusCode: '1030', statusMessage: act.fail }] : [], groupInfo: { groupId: 'G1' } });
  });
  await new Promise(r => fake.listen(0, r));
  const clock = { t: at(DAY, '08:00') }, app = createApp({ SHOP_PASSWORD: PW, DB_FILE: ':memory:', PUBLIC_URL: 'https://order.example.com', SOLAPI_API_KEY: 'key', SOLAPI_API_SECRET: 'secret', SOLAPI_FROM: '07000000000', SOLAPI_API: `http://localhost:${fake.address().port}`, ...KAKAO, ...extra }, { now: () => clock.t });
  await new Promise(r => app.server.listen(0, r)); const base = `http://localhost:${app.server.address().port}`;
  const f = async (p, body, cookie) => { const r = await fetch(base + p, { method: body ? 'POST' : 'GET', headers: { ...(body && { 'content-type': 'application/json' }), ...(cookie && { cookie }) }, body: body && JSON.stringify(body) }); return { s: r.status, c: r.headers.get('set-cookie')?.split(';')[0], j: await r.json() }; };
  const { c } = await f('/api/shop/login', { password: PW }); await f('/api/shop/settings', { ...(await f('/api/config')).j.settings, payInfo: '예시은행 000-000' }, c); // 온라인 결제가 없으므로 결제 안내를 적어 둔 매장으로 시험합니다.
  return { app, core: app.core, sent, all, act, clock, f, get: o => app.store.get(o.id), close: async () => { await app.close(); fake.closeAllConnections(); await new Promise(r => fake.close(r)); } };
}

test('확정하면 결제 안내를 알림톡으로 보내고, 접수만 했을 때는 보내지 않는다', async () => {
  const x = await boot(), o = x.core.guest.order(order()); x.core.tick(); await new Promise(r => setTimeout(r, 30)); a.equal(x.sent.length, 0);
  await x.core.shop.act(o.id, 'approve'); await wait(() => x.get(o).note.sent); const m = x.sent[0];
  a.deepEqual([x.sent.length, m.to, m.from, m.type], [1, '01000000000', '07000000000', 'ATA']); a.match(m.text, /홍길동 님/); a.match(m.text, /합계: [\d,]+원/); a.match(m.text, /1월 13일\(수\) 오후 3시/); a.ok(m.text.includes(o.id)); a.ok(!JSON.stringify(m).includes(o.token)); /* 결제로 이어지는 열쇠는 넣지 않습니다 */ a.doesNotMatch(m.text, /#\{|undefined/);
  a.equal(x.core.forGuest(x.get(o)).note, undefined); x.core.tick(); await new Promise(r => setTimeout(r, 30)); a.equal(x.sent.length, 1); await x.close();
});
test('알림톡만 보내고 문자 대체 발송은 끈다', async () => {
  const x = await boot(), o = x.core.guest.order(order());
  await x.core.shop.act(o.id, 'decline', { reason: '그 시간에는 어렵습니다.' }); await wait(() => x.get(o).note.sent); const m = x.sent[0], k = m.kakaoOptions;
  a.deepEqual([m.type, k.pfId, k.templateId, k.disableSms], ['ATA', 'PF', 'T-no', true]); a.equal(k.variables['#{이유}'], '그 시간에는 어렵습니다.'); a.equal(k.variables['#{주문열쇠}'], o.token);
  const keys = [...TEMPLATES.no[1].matchAll(/#\{[^}]+\}/g)].map(v => v[0]); for (const v of keys) a.ok(k.variables[v], v); await x.close();
});
test('픽업은 준비 완료, 배달은 출발할 때 알린다', async () => {
  const x = await boot(), pay = async i => { const o = x.core.guest.order(order(i)); await x.core.shop.act(o.id, 'approve'); await x.core.confirmPayment(o.id, o.total, 'k' + o.id, async () => ({ method: '카드' })); await x.core.shop.act(o.id, 'make'); x.sent.length = 0; return o; };
  const p = await pay(); await x.core.shop.act(p.id, 'ready'); await wait(() => x.get(p).note.sent && x.sent.length); a.match(x.sent[0].text, /준비되었습니다/); a.match(x.sent[0].text, /외 1가지/);
  const d = await pay({ way: 'delivery', addr: '예시 빌딩 8층', time: '16:30', qty: { 'ame-ice-cotton': 40 } }); await x.core.shop.act(d.id, 'ready'); await new Promise(r => setTimeout(r, 30)); a.equal(x.sent.length, 0);
  await x.core.shop.act(d.id, 'out'); await wait(() => x.sent.length); a.match(x.sent[0].text, /출발했습니다[\s\S]*예시 빌딩 8층/); await x.close();
});
test('매장이 답하지 못했거나 결제 마감이 지나면 취소를 알린다', async () => {
  const x = await boot(), late = x.core.guest.order(order()), due = x.core.guest.order(order({ time: '16:00' })); await x.core.shop.act(due.id, 'approve'); await wait(() => x.sent.length); x.sent.length = 0;
  x.clock.t = at(DAY, '15:01'); x.core.tick(); await wait(() => x.sent.length === 2); a.deepEqual([x.get(late).status, x.get(due).status], ['cancelled', 'expired']); a.ok(x.sent.every(m => /취소되었습니다/.test(m.text))); await x.close();
});
test('거절되면 네 번까지 보내고, 답이 없으면 한 번만 더 보낸다. 주문은 그대로 진행된다', async () => {
  const x = await boot(); x.act.fail = '잔액이 부족합니다.'; const o = x.core.guest.order(order()); a.equal((await x.core.shop.act(o.id, 'approve')).status, 'pay'); await wait(() => x.get(o).note.tries === 1);
  for (let i = 0; i < 8; i++) { x.clock.t += 5 * 60000; x.core.tick(); await new Promise(r => setTimeout(r, 25)); } a.equal(x.sent.length, 4); a.equal(x.get(o).note.error, '잔액이 부족합니다.'); a.equal(x.get(o).status, 'pay');
  x.sent.length = 0; x.act.status = 502; const n = x.core.guest.order(order({ time: '17:00' })); await x.core.shop.act(n.id, 'approve'); await wait(() => x.get(n).note.tries); for (let i = 0; i < 5; i++) { x.clock.t += 5 * 60000; x.core.tick(); await new Promise(r => setTimeout(r, 25)); } a.equal(x.sent.length, 2); await x.close();
});
test('그사이 결제가 끝나면 밀린 결제 안내를 보내지 않는다', async () => {
  const x = await boot(); x.act.fail = '잠시 안 됨'; const o = x.core.guest.order(order()); await x.core.shop.act(o.id, 'approve'); await wait(() => x.get(o).note.tries === 1);
  await x.core.confirmPayment(o.id, o.total, 'k', async () => ({ method: '카드' })); x.act.fail = null; x.clock.t += 600000; x.core.tick(); await new Promise(r => setTimeout(r, 30)); a.equal(x.sent.length, 1); await x.close();
});
test('체험 서버는 손님께 보내지 않고, 매장의 시험 발송만 보낸다', async () => {
  const x = await boot({ DEMO: '1' }), o = x.core.guest.order(order()); await x.core.shop.act(o.id, 'approve'); x.core.tick(); await new Promise(r => setTimeout(r, 30)); a.equal(x.sent.length, 0); a.equal((await x.f('/api/config')).j.notify, false);
  a.equal((await x.f('/api/shop/note', { kind: 'ok', phone: '01000000000' })).s, 401); const { c } = await x.f('/api/shop/login', { password: PW });
  a.deepEqual((await x.f('/api/shop/note', null, c)).j, { on: true, ok: true, live: false, shops: 0, balance: 12300, kakao: Object.keys(TEMPLATES) });
  a.deepEqual((await x.f('/api/shop/note', { kind: 'out', phone: '010-0000-0000' }, c)).j, { by: '알림톡' }); a.equal(x.sent.length, 1);
  a.equal((await x.f('/api/shop/note', { kind: 'ok', phone: '02-000-0000' }, c)).s, 502); a.equal((await x.f('/api/shop/note', { kind: 'toString', phone: '01000000000' }, c)).s, 400); a.equal(x.sent.length, 1); await x.close();
});
test('알림 설정이 모자라면 서버가 시작하지 않는다', () => { const e = { SHOP_PASSWORD: PW, DB_FILE: ':memory:', SOLAPI_API_KEY: 'k' }; a.throws(() => createApp(e), /SOLAPI/); a.throws(() => createApp({ ...e, SOLAPI_API_SECRET: 's', SOLAPI_FROM: '07000000000' }), /https/); });
test('카카오에 등록할 글과 실제로 보내는 글이 같다', () => { const doc = readFileSync(new URL('../../docs/알림톡_템플릿.md', import.meta.url), 'utf8'); for (const [name, body] of Object.values(TEMPLATES)) a.ok(doc.includes(body), name); });

// 매장 알림과 결제 뒤 안내
const SHOPS = { SHOP_ALERT_TO: '010-1111-1111, 01022222222' }, still = () => new Promise(r => setTimeout(r, 30));
const paid = async (x, i) => { const o = x.core.guest.order(order(i)); await x.core.shop.act(o.id, 'approve'); await x.core.confirmPayment(o.id, o.total, 'k' + o.id, async () => ({ method: '카드' })); await still(); x.sent.length = 0; return o; };
test('새 주문과 늦어지는 주문을 매장 휴대전화로 한 번씩 알린다', async () => {
  const x = await boot(SHOPS), o = x.core.guest.order(order()); await wait(() => x.get(o).alert.sent); a.deepEqual(x.all.at(-1).map(m => m.to), ['01011111111', '01022222222']);
  const m = x.sent[0]; a.match(m.text, /상태: 새 주문, 확정 대기[\s\S]*오후 3시/); a.doesNotMatch(m.text, /undefined|01000000000/); a.ok(!JSON.stringify(m).includes(o.token)); a.equal(x.core.forGuest(x.get(o)).alert, undefined);
  x.core.tick(); await still(); a.equal(x.sent.length, 1); x.clock.t = at(DAY, '13:01'); x.core.tick(); await wait(() => x.sent.length === 2); a.match(x.sent[1].text, /아직 확정하지 않은/); x.core.tick(); await still(); a.equal(x.sent.length, 2); await x.close();
});
test('결제한 손님이 취소하면 매장에 알리고, 확인할 때까지 남긴다', async () => {
  const x = await boot(SHOPS), o = await paid(x); await x.core.shop.act(o.id, 'make'); x.app.core.guest.cancel(o.token).catch(() => {}); await still();
  // 결제가 연결되지 않은 서버라 환불이 막혀 환불 확인으로 남습니다. 매장이 마치면 손님께 환불을 알립니다.
  a.equal(x.get(o).status, 'making'); a.ok(x.get(o).owed); await x.core.shop.act(o.id, 'gaveback'); await wait(() => x.sent.length); a.match(x.sent[0].text, /환불했습니다/); a.equal(x.get(o).status, 'cancelled'); await x.close();
});
test('결제한 뒤 시간 변경, 환불, 못 본 답장을 손님께 알림톡으로 알린다', async () => {
  const x = await boot(), o = await paid(x); await x.core.shop.act(o.id, 'time', { date: DAY, time: '16:00' }); await wait(() => x.sent.length); a.match(x.sent[0].text, /바뀐 시간: 1월 13일\(수\) 오후 4시/);
  x.sent.length = 0; x.core.guest.see(o.token); x.core.shop.say(o.id, '첫 답'); x.core.shop.say(o.id, '둘째 답'); x.core.tick(); await still(); a.equal(x.sent.length, 0);
  x.clock.t += 61000; x.core.tick(); await wait(() => x.sent.length); a.match(x.sent[0].text, /매장의 답이 있습니다/); a.doesNotMatch(x.sent[0].text, /첫 답/); x.core.shop.say(o.id, '셋째 답'); x.clock.t += 61000; x.core.tick(); await still(); a.equal(x.sent.length, 1);
  x.core.guest.see(o.token); x.core.shop.say(o.id, '화면에서 본 답'); x.core.guest.see(o.token); x.clock.t += 61000; x.core.tick(); await still(); a.equal(x.sent.length, 1); await x.close();
});
test('매장 번호가 이상하거나 솔라피가 없으면 시작하지 않는다', () => { a.throws(() => createApp({ SHOP_PASSWORD: PW, DB_FILE: ':memory:', ...SHOPS }), /SHOP_ALERT_TO/); a.throws(() => createApp({ SHOP_PASSWORD: PW, DB_FILE: ':memory:', PUBLIC_URL: 'https://order.example.com', SOLAPI_API_KEY: 'k', SOLAPI_API_SECRET: 's', SOLAPI_FROM: '07000000000', SHOP_ALERT_TO: '02-000-0000' }), /SHOP_ALERT_TO/); });
test('승인되지 않은 안내는 보내지 않고 매장에 알린다', async () => {
  const x = await boot({ KAKAO_T_OK: '' }), o = x.core.guest.order(order()); await x.core.shop.act(o.id, 'approve'); await wait(() => x.get(o).note.tries === 1);
  a.equal(x.sent.length, 0); a.match(x.get(o).note.error, /승인되지/); a.equal((await x.f('/api/config')).j.notify, false); await x.close();
});
test('카카오톡이 없는 손님께 닿지 않으면 매장이 전화하도록 알린다', async () => {
  const x = await boot(); x.act.seen = '3000'; const o = x.core.guest.order(order()); await x.core.shop.act(o.id, 'approve'); await wait(() => x.get(o).note.sent); x.core.tick(); await still(); a.equal(x.act.looks, undefined);
  x.clock.t += 61000; x.core.tick(); await wait(() => x.get(o).note.looks === 1); a.ok(x.get(o).note.sent); x.act.seen = '3104'; x.clock.t += 121000; x.core.tick(); await wait(() => !x.get(o).note.sent);
  a.match(x.get(o).note.error, /카카오톡을 쓰지 않는/); a.equal(x.get(o).note.tries, 4); x.clock.t += 600000; x.core.tick(); await still(); a.deepEqual([x.sent.length, x.act.looks], [1, 2]); await x.close();
});
test('닿은 것을 확인하면 더 묻지 않는다', async () => {
  const x = await boot(), o = x.core.guest.order(order()); await x.core.shop.act(o.id, 'approve'); await wait(() => x.get(o).note.sent); x.clock.t += 61000; x.core.tick(); await wait(() => x.get(o).note.group === null); x.clock.t += 600000; x.core.tick(); await still(); a.equal(x.act.looks, 1); a.ok(x.get(o).note.sent); await x.close();
});
test('주문 번호와 휴대전화가 모두 맞아야 주문을 찾는다', async () => {
  const x = await boot(), o = x.core.guest.order(order()), find = (id, phone) => x.f('/api/find', { id, phone }); const r = await find(` ${o.id.toLowerCase()} `, '01000000000'); a.deepEqual([r.s, r.j.token, r.j.note], [200, o.token, undefined]);
  const [p, q] = [await find(o.id, '010-1234-5678'), await find('KN000000-000000', '010-0000-0000')]; a.deepEqual([p.s, q.s, p.j.error], [404, 404, q.j.error]); a.equal((await find(null, null)).s, 404);
  for (let i = 0; i < 6; i++) await find('x', '1'); a.equal((await find(o.id, '01000000000')).s, 429); await x.close();
});
