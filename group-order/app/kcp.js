// NHN KCP LITE PAY 연결. 개인키와 인증서는 이 파일 밖으로 나가지 않습니다.
// 규격: https://developer.kcp.co.kr/guide/litepay
import { createPrivateKey, sign, randomBytes } from 'node:crypto';

const WAYS = { CARD: ['C', 'CARD', 'PACA', '카드'], TRANSFER: ['B', 'BANK', 'PABK', '계좌이체'] };
const LINK = /^(KN\d{6}-[0-9A-F]{6})-([CB])[0-9a-f]{8}$/;
const plain = (s, n) => String(s).replace(/[,&;\\|'"‘’“”<>\n]/g, ' ').replace(/ +/g, ' ').trim().slice(0, n); // KCP가 받지 않는 글자
const wayOf = ref => Object.values(WAYS).find(w => w[0] === LINK.exec(ref)?.[2]);
// 서버 설정 칸에 한 줄로 붙여 넣었거나 줄바꿈이 \n 글자로 남아 있어도 읽습니다.
const pem = s => { const m = /-----BEGIN ([A-Z ]+)-----([\s\S]+?)-----END \1-----/.exec(String(s || '').replaceAll('\\n', '\n')); return m && { name: m[1], body: m[2].replace(/\s+/g, '') }; };

export function createKcp({ site, cert, key, password, base }) {
  const test = site === 'T0000', c = pem(cert), k = pem(key);
  if (!/^[A-Z0-9]{5}$/.test(site)) throw new Error('KCP_SITE_CODE는 영문 대문자와 숫자 다섯 자리입니다.');
  if (c?.name !== 'CERTIFICATE') throw new Error('KCP_CERT에 서비스 인증서 파일의 내용을 처음부터 끝까지 넣어 주세요.');
  if (!k?.name.endsWith('PRIVATE KEY')) throw new Error('KCP_KEY에 개인키 파일의 내용을 처음부터 끝까지 넣어 주세요.');
  let secret; try { secret = createPrivateKey({ key: `-----BEGIN ${k.name}-----\n${k.body.match(/.{1,64}/g).join('\n')}\n-----END ${k.name}-----\n`, passphrase: password }); } catch { throw new Error('KCP 개인키를 열지 못했습니다. KCP_KEY와 KCP_KEY_PASSWORD를 확인해 주세요.'); }
  const url = base || (test ? 'https://stg-spl.kcp.co.kr' : 'https://spl.kcp.co.kr'), kcp_cert_info = `-----BEGIN CERTIFICATE-----${c.body}-----END CERTIFICATE-----`;
  const seal = (...x) => sign('sha256', Buffer.from([site, ...x].join('^')), secret).toString('base64');
  // 답을 받지 못하면 unknown. 돈이 나갔는지 알 수 없다는 뜻이라 실패와 구분합니다.
  async function call(path, body) {
    try {
      const r = await fetch(url + path, { method: 'POST', signal: AbortSignal.timeout(25000), headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify({ site_cd: site, kcp_cert_info, ...body }) });
      const j = await r.json(); if (typeof (j.res_cd ?? j.Code) !== 'string') throw new Error(`HTTP ${r.status}`); return j;
    } catch (e) { throw Object.assign(new Error('KCP에서 답을 받지 못했습니다. KCP 파트너관리자에서 이 주문을 확인해 주세요.', { cause: e }), { status: 502, unknown: true }); }
  }
  const no = (j, m) => { throw Object.assign(new Error(`${m} ${String(j.res_msg ?? j.Message ?? '').slice(0, 100)} (${j.res_cd ?? j.Code})`), { status: 402 }); };
  return {
    test, link: ref => LINK.exec(ref)?.[1],
    // 결제창 열기 전에 주문을 등록합니다. 주문번호 뒤에 붙는 글자는 다시 시도할 때마다 달라집니다.
    async open(o, method, phone, home) {
      const w = WAYS[method]; if (!w) throw Object.assign(new Error('결제 방법을 골라 주세요.'), { status: 400 });
      const ref = `${o.id}-${w[0]}${randomBytes(4).toString('hex')}`, good_mny = String(o.total), reg_type = phone ? 'mobile' : 'web', first = o.lines[0].label;
      const j = await call('/std/brpay/treg', { ordr_idxx: ref, pay_method: w[1], good_mny, good_name: plain(o.lines.length > 1 ? `${first} 외 ${o.lines.length - 1}가지` : first, 33), reg_type, ret_URL: `${home}/pay/back/${ref}`, fail_url: `${home}/pay/back/${ref}`, kcp_sign_data: seal(good_mny, w[1], reg_type, ref) });
      if (j.Code !== '0000' || !/^https?:\/\//.test(j.pay_url || '')) no(j, '결제창을 열지 못했습니다.');
      return { url: j.pay_url, fields: { ordr_idxx: ref, shop_user_id: o.id, buyr_name: plain(o.name, 12), site_name: '니트커피' } };
    },
    // 금액, 결제 방법, 주문번호를 함께 보내 결제창에서 바뀐 값이 있으면 KCP가 거절하게 합니다.
    async approve(ref, amount, { enc_data, enc_info, tran_cd, cash_yn }) {
      const w = wayOf(ref), j = await call('/gw/enc/v1/payment', { enc_data, enc_info, tran_cd, ordr_mony: String(amount), pay_type: w[2], ordr_no: ref });
      if (j.res_cd !== '0000') no(j, '결제가 승인되지 않았습니다.');
      if (!j.tno || Number(j.amount) !== amount) throw Object.assign(new Error('승인된 금액이 주문과 다릅니다. KCP 파트너관리자에서 이 주문을 확인해 주세요.'), { status: 502, unknown: true });
      // 결제창에서 현금영수증까지 나갔으면 승인번호가 함께 옵니다. 신청만 하고 번호가 없으면 매장이 확인하도록 빈 값으로 남깁니다.
      const issued = String(j.cash_authno || j.cash_no || '').trim(), cash = issued ? { no: issued.slice(0, 40) } : [cash_yn, j.cash_yn].includes('Y') ? {} : null;
      return { key: j.tno, ...this.about(ref, j.tno, amount, j.card_name || j.bank_name), cash };
    },
    // 승인 답을 못 받아 매장이 거래번호로 확인한 계좌이체는 현금영수증이 나갔는지 알 수 없습니다(cash: {}).
    about: (ref, tno, amount, name) => { const bank = wayOf(ref)[0] === 'B'; return { ...(bank && { cash: {} }), method: name ? `${wayOf(ref)[3]} (${name})` : wayOf(ref)[3], receipt: test ? null : `https://partner.kcp.co.kr/bill/${bank ? 'acnt?cmd=acnt_bill' : 'card?cmd=card_bill'}&${new URLSearchParams({ tno, order_no: ref, trade_mony: amount })}` }; },
    // 일부만 돌려줄 때는 남은 금액도 보냅니다. 같은 요청이 두 번 가면 남은 금액이 달라 KCP가 거절합니다.
    async refund(o, amount, reason) {
      const p = o.payment, left = p.amount - p.refunded, all = amount === p.amount, mod_type = all ? 'STSC' : 'STPC';
      const j = await call('/gw/mod/v1/cancel', { tno: p.key, mod_type, ...(!all && { mod_mny: String(amount), rem_mny: String(left) }), mod_desc: reason.slice(0, 30), kcp_sign_data: seal(p.key, mod_type) });
      if (j.res_cd !== '0000') no(j, '환불이 거절되었습니다.');
    },
  };
}
