// 토스 포스에 '접수 전' 단체주문이 들어오면 팝업을 띄우고 짧은 소리를 냅니다.
const SOUND = { url: 'https://order.knitcoffee.co.kr/sound/new-order.mp3', volume: 40 };
const day = ms => new Date(ms).toISOString().slice(0, 10);
const ours = o => o.orderState === 'REQUESTED' && /^KN.+-R$/.test(o.orderKey);
const line = o => [o.lineItems.find(l => l.item.category.title === '단체주문 시간')?.item.title, ...(o.memo || '').split('\n').filter(s => /^(이름|수량|합계): /.test(s)).map(s => s.replace(/^.+?: /, ''))].filter(Boolean).join(', ');

exports.createWatch = (sdk, now = Date.now) => {
  const seen = new Set();
  return async function check() {
    try {
      // shortcut: 최근 7일에 들어온 접수 전 주문 100건까지만 봅니다. 그보다 많이 쌓이면 page를 넘겨야 합니다.
      const list = await sdk.order.getOrders({ start: day(now() - 7 * 864e5), end: day(now() + 864e5), size: 100, orderStates: ['REQUESTED'] });
      const fresh = list.filter(o => ours(o) && !seen.has(o.id));
      if (!fresh.length) return;
      for (const o of fresh) seen.add(o.id);
      sdk.sound.play(SOUND);
      sdk.alert.open({ message: [`새 단체주문 ${fresh.length}건`, ...fresh.map(line), '현황에서 접수해 주세요.'].join('\n') });
    } catch (e) { console.error(e); } // 다음 확인 때 다시 합니다.
  };
};
