import { config } from './api.js';
import { logoSvg } from './logo.js';
import { FOOT } from './foot.js';
document.body.insertAdjacentHTML('afterbegin', `<header class="bar"><a href="/" aria-label="니트커피 단체주문">${logoSvg('mark')}</a><a class="link" href="/">주문하기</a></header>`);
document.body.insertAdjacentHTML('beforeend', FOOT);
config().catch(() => {});
