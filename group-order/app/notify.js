// 손님에게 보내는 안내. 솔라피(SOLAPI)로 카카오 알림톡이나 문자를 보냅니다.
// 카카오에서 승인받은 템플릿 번호를 넣은 안내는 알림톡으로, 나머지는 문자로 나갑니다.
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

주문 화면에서 마감 전까지 결제해 주세요. 그때까지 결제하지 않으시면 주문이 취소됩니다.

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

#{이름} 님, 주문하신 단체주문이 매장에서 출발했습니다. 걸어서 10분 안에 도착합니다.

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

#{이름} 님, 단체주문에 남긴 매장의 답입니다.

#{답}

답장은 주문 화면에서 보내실 수 있습니다.

문의 ${SHOP}`],
};
// 매장 휴대전화로 보내는 알림. 주문한 손님의 연락처는 넣지 않습니다.
const ALERTS = {
  new: ['새 단체주문', '확인하고 확정해 주세요. 받기 한 시간 전까지 확정하지 않으면 자동으로 취소됩니다.'],
  late: ['아직 확정하지 않은 주문', '받기 한 시간 전이 되면 자동으로 취소됩니다. 지금 확인해 주세요.'],
  cancel: ['손님이 취소했습니다', '만들고 있었다면 멈춰 주세요.'],
};
const won = n => n.toLocaleString('ko-KR') + '원';
const values = (o, why, amount) => ({
  이름: o.name, 일시: say(at(o.date, o.time)), 장소: o.way === 'delivery' ? o.addr : '니트커피 매장',
  금액: won(o.total), 마감: o.deadline ? say(o.deadline) : '-', 메뉴: o.lines[0].label + (o.lines.length > 1 ? ` 외 ${o.lines.length - 1}가지` : ''), 이유: why || '준비가 어려운 시간입니다.', 답: why, 환불금액: won(amount || 0),
});
const fill = (t, v) => t.replace(/#\{([^}]+)\}/g, (_, k) => v[k]);

export function createNotify({ key, secret, from, pf, templates = {}, shops = [], origin, base = 'https://api.solapi.com' }) {
  async function call(method, path, body) {
    const date = new Date().toISOString(), salt = randomBytes(16).toString('hex'), signature = createHmac('sha256', secret).update(date + salt).digest('hex');
    let r; try { r = await fetch(base + path, { method, signal: AbortSignal.timeout(8000), headers: { Authorization: `HMAC-SHA256 apiKey=${key}, date=${date}, salt=${salt}, signature=${signature}`, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) }); }
    catch { throw Object.assign(new Error('솔라피에서 답이 오지 않았습니다.'), { unknown: true }); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.errorMessage || `솔라피 응답 ${r.status}`), { unknown: r.status >= 500 });
    return j;
  }
  const mobile = p => { const n = String(p ?? '').replace(/\D/g, ''); if (!/^01\d{8,9}$/.test(n)) throw new Error('휴대전화 번호가 아닙니다.'); return n; };
  const post = async messages => (await call('POST', '/messages/v4/send-many/fast', { messages, allowDuplicates: false, showMessageList: false })).failedMessageList || [];
  const refused = bad => new Error(bad.statusMessage || `발송이 거절되었습니다. (${bad.statusCode})`);
  return {
    shops: shops.length,
    // 한 대라도 받으면 보낸 것으로 봅니다. 모두 거절되면 다시 보냅니다.
    async alert(kind, o) {
      const [title, todo] = ALERTS[kind], text = `[니트커피] ${title}\n\n${say(at(o.date, o.time))} ${o.way === 'delivery' ? '배달' : '픽업'}\n${o.name} 님, ${values(o).메뉴}, ${won(o.total)}\n\n${todo}\n${origin}/shop`;
      const bad = await post(shops.map(to => ({ to, from, type: 'LMS', subject: `[니트커피] ${title}`, text }))); if (bad.length >= shops.length) throw refused(bad[0]);
      return `${shops.length - bad.length}/${shops.length}`;
    },
    // 잔액을 읽어 키가 맞는지 봅니다. 아무것도 보내지 않습니다.
    async check() { const j = await call('GET', '/cash/v1/balance'); return { balance: Math.floor((j.balance || 0) + (j.point || 0)), kakao: Object.keys(TEMPLATES).filter(k => templates[k]) }; },
    async send(kind, o, why, amount) {
      const to = mobile(o.phone), v = values(o, why, amount), body = TEMPLATES[kind][1], talk = pf && templates[kind];
      const message = talk
        ? { to, from, type: 'ATA', kakaoOptions: { pfId: pf, templateId: templates[kind], disableSms: false, variables: { ...Object.fromEntries([...body.matchAll(/#\{[^}]+\}/g)].map(([k]) => [k, v[k.slice(2, -1)]])), '#{주문열쇠}': o.token } } }
        : { to, from, type: 'LMS', subject: '[니트커피] 단체주문 안내', text: `${fill(body, v)}\n\n주문 화면\n${origin}/#o=${o.token}&m=1` };
      const [bad] = await post([message]); if (bad) throw refused(bad);
      return talk ? '알림톡' : '문자';
    },
  };
}
