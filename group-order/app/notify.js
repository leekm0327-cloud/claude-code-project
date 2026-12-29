// 손님과 매장에 보내는 안내. 솔라피(SOLAPI)로 카카오 알림톡만 보냅니다.
// 솔라피는 해외 서버의 문자를 막습니다. 문자 대체 발송을 켜면 알림톡까지 거절되므로 끕니다.
import { createHmac, randomBytes } from 'node:crypto';
import { at, say } from './public/shared/rules.js';

const SHOP = '070-7717-0613', PLACE = '서울 중구 소월로2길 30, 남산트라팰리스 상가동 107호';
// 카카오에 등록하는 글과 한 글자도 다르면 안 됩니다. 고치면 docs/알림톡_템플릿.md도 고치고 심사를 다시 받아야 합니다.
export const TEMPLATES = {
  ok: ['주문 확정', `[니트커피] 주문이 확정되었습니다

#{이름} 님, 신청하신 단체주문을 확정했습니다.

▶ 받으실 때: #{일시}
▶ 받으실 곳: #{장소}
▶ 합계: #{금액}
▶ 결제 마감: #{마감}
▶ 주문 번호: #{주문번호}

주문하신 화면에서 마감 전까지 결제해 주세요. 화면을 닫으셨다면 니트커피 단체주문 사이트의 '주문 찾기'에 주문 번호와 휴대전화 번호를 적으시면 됩니다. 마감까지 결제하지 않으시면 주문이 취소됩니다.

문의 ${SHOP}`],
  no: ['주문 취소', `[니트커피] 주문이 취소되었습니다

#{이름} 님, 신청하신 단체주문이 취소되었습니다. 결제된 금액은 없습니다.

▶ 받으실 때: #{일시}
▶ 이유: #{이유}

문의 ${SHOP}`],
  ready: ['준비 완료', `[니트커피] 주문하신 메뉴가 준비되었습니다

#{이름} 님, 주문하신 단체주문의 포장을 마쳤습니다. 매장에서 받아 가세요.

▶ 받으실 때: #{일시}
▶ 주문 내용: #{메뉴}
▶ 매장: ${PLACE}

문의 ${SHOP}`],
  out: ['배달 출발', `[니트커피] 배달을 출발했습니다

#{이름} 님, 주문하신 단체주문이 매장에서 출발했습니다. 약속한 시간에 맞춰 도착하겠습니다.

▶ 받으실 때: #{일시}
▶ 받으실 곳: #{장소}
▶ 주문 내용: #{메뉴}

문의 ${SHOP}`],
  time: ['시간 변경', `[니트커피] 받으실 시간이 바뀌었습니다

#{이름} 님, 주문하신 단체주문을 받으실 시간을 바꿨습니다.

▶ 바뀐 시간: #{일시}
▶ 받으실 곳: #{장소}
▶ 주문 내용: #{메뉴}

문의 ${SHOP}`],
  refund: ['환불', `[니트커피] 환불 안내

#{이름} 님, 단체주문 결제 금액 중 #{환불금액}을 환불했습니다. 카드사나 은행에 따라 며칠 뒤에 보일 수 있습니다.

▶ 받으실 때: #{일시}
▶ 이유: #{이유}

문의 ${SHOP}`],
  say: ['매장 답장', `[니트커피] 매장에서 답을 남겼습니다

#{이름} 님, 단체주문 대화에 매장의 답이 있습니다.

▶ 받으실 때: #{일시}
▶ 주문 번호: #{주문번호}

주문하신 화면에서 확인해 주세요. 화면을 닫으셨다면 니트커피 단체주문 사이트의 '주문 찾기'에 주문 번호와 휴대전화 번호를 적으시면 됩니다.

문의 ${SHOP}`],
  // 매장 휴대전화로 보내는 알림. 주문한 손님의 연락처는 넣지 않습니다.
  shop: ['매장 알림', `[니트커피] 단체주문 상태 알림

매장에서 확인할 단체주문이 있습니다.

▶ 상태: #{상태}
▶ 받으실 때: #{일시}
▶ 받는 방법: #{방법}
▶ 주문 내용: #{메뉴}
▶ 합계: #{금액}
▶ 주문 번호: #{주문번호}

받기 한 시간 전까지 확정하지 않은 주문은 자동으로 취소됩니다.`],
};
const ALERTS = { new: '새 주문, 확정 대기', late: '아직 확정하지 않은 주문', cancel: '손님이 취소한 주문' };
// 결제 화면으로 이어질 수 있는 안내에는 단추를 달지 않습니다. 카카오는 등록된 결제업체에만 허용합니다.
const LINKED = ['no', 'ready', 'out', 'time', 'refund'];
const FAILED = { 3104: '카카오톡을 쓰지 않는 번호입니다.', 3107: '알림톡을 막아 두었거나 카카오톡을 한동안 쓰지 않은 번호입니다.' };
const won = n => n.toLocaleString('ko-KR') + '원';
const values = (o, why, amount) => ({
  이름: o.name, 주문번호: o.id, 방법: o.way === 'delivery' ? '배달' : '픽업', 일시: say(at(o.date, o.time)), 장소: o.way === 'delivery' ? o.addr : '니트커피 매장',
  금액: won(o.total), 마감: o.deadline ? say(o.deadline) : '-', 메뉴: o.lines[0].label + (o.lines.length > 1 ? ` 외 ${o.lines.length - 1}가지` : ''), 이유: why || '준비가 어려운 시간입니다.', 환불금액: won(amount || 0),
});

export function createNotify({ key, secret, from, pf, templates = {}, shops = [], base = 'https://api.solapi.com' }) {
  async function call(method, path, body) {
    const date = new Date().toISOString(), salt = randomBytes(16).toString('hex'), signature = createHmac('sha256', secret).update(date + salt).digest('hex');
    let r; try { r = await fetch(base + path, { method, signal: AbortSignal.timeout(8000), headers: { Authorization: `HMAC-SHA256 apiKey=${key}, date=${date}, salt=${salt}, signature=${signature}`, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) }); }
    catch { throw Object.assign(new Error('솔라피에서 답이 오지 않았습니다.'), { unknown: true }); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.errorMessage || `솔라피 응답 ${r.status}`), { unknown: r.status >= 500 });
    return j;
  }
  const mobile = p => { const n = String(p ?? '').replace(/\D/g, ''); if (!/^01\d{8,9}$/.test(n)) throw new Error('휴대전화 번호가 아닙니다.'); return n; };
  const kinds = Object.keys(TEMPLATES).filter(k => pf && templates[k]);
  // 보낸 묶음의 번호를 돌려줍니다. 카카오톡이 없는 번호인지는 나중에 result로 압니다.
  async function post(kind, phones, v) {
    if (!kinds.includes(kind)) throw new Error(`'${TEMPLATES[kind][0]}' 알림톡이 아직 승인되지 않았습니다.`);
    const variables = Object.fromEntries([...TEMPLATES[kind][1].matchAll(/#\{([^}]+)\}/g)].map(([k, n]) => [k, String(v[n])]));
    if (LINKED.includes(kind)) variables['#{주문열쇠}'] = v.주문열쇠;
    const j = await call('POST', '/messages/v4/send-many/fast', { messages: phones.map(to => ({ to, from, type: 'ATA', kakaoOptions: { pfId: pf, templateId: templates[kind], disableSms: true, variables } })), allowDuplicates: false, showMessageList: false });
    const bad = j.failedMessageList || []; if (bad.length >= phones.length) throw new Error(bad[0].statusMessage || `발송이 거절되었습니다. (${bad[0].statusCode})`);
    return { by: '알림톡', group: j.groupInfo?.groupId || null, count: phones.length - bad.length };
  }
  return {
    shops: shops.length, kinds,
    // 한 대라도 받으면 보낸 것으로 봅니다. 모두 거절되면 다시 보냅니다.
    alert: (kind, o) => post('shop', shops, { ...values(o), 상태: ALERTS[kind] }),
    send: async (kind, o, why, amount) => post(kind, [mobile(o.phone)], { ...values(o, why, amount), 주문열쇠: o.token }),
    // 실제로 닿았는지 봅니다. 아직 모르면 null, 한 대라도 받았으면 ok, 모두 못 받았으면 이유를 돌려줍니다.
    async result(group) {
      const all = Object.values((await call('GET', `/messages/v4/list?groupId=${encodeURIComponent(group)}`)).messageList || {});
      if (all.some(m => m.statusCode === '4000')) return { ok: true };
      if (!all.length || all.some(m => !m.statusCode || ['2000', '3000'].includes(m.statusCode))) return null;
      return { ok: false, error: FAILED[all[0].statusCode] || all[0].reason || `받지 못했습니다. (${all[0].statusCode})` };
    },
    // 잔액을 읽어 키가 맞는지 봅니다. 아무것도 보내지 않습니다.
    async check() { const j = await call('GET', '/cash/v1/balance'); return { balance: Math.floor((j.balance || 0) + (j.point || 0)), kakao: kinds }; },
  };
}
