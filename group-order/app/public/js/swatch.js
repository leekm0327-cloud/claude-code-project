// 한 잔에 한 코씩, 고른 원두 색으로 짜이는 편물. 색은 style.css의 --cotton 등에서 정합니다.
const leg = 'M-4.700-5C-4.900-.800-1.700.600-1.300 4.600';
export const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><g id="stitch" fill="none" stroke-linecap="round">${[1, -1].map(s => `<g transform="scale(${s} 1)"><path d="${leg}" stroke="currentColor" stroke-width="4.700"/><path d="M-5.300-4.600C-5.300-1.200-2.700.200-2.200 3.600M-3.900-5C-3.900-1.900-1.300-.600-.900 2.800" stroke="#fff" stroke-opacity=".2" stroke-width=".55"/></g>`).join('')}</g></defs></svg>`;
export function swatch(lines, was = 0) {
  const all = lines.flatMap(l => Array(l.qty).fill(l.bean || 'sweet')).slice(0, 600), n = all.length, cols = Math.max(6, Math.ceil(Math.sqrt(n * .98))), rows = Math.max(1, Math.ceil(n / cols));
  const w = cols * 12.4, h = rows * 8.6 + 4;
  return { n, html: `<svg class="swatch" viewBox="${-w * .06} ${-h * .06} ${w * 1.12} ${h * 1.12}" aria-hidden="true">${all.map((c, i) => `<use href="#stitch" class="${c}${i >= was ? ' new' : ''}" x="${(i % cols * 12.4 + 6.2).toFixed(1)}" y="${((rows - 1 - Math.floor(i / cols)) * 8.6 + 6.5).toFixed(1)}"/>`).join('')}</svg>` };
}
