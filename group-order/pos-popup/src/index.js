const { posPluginSdk } = require('@tossplace/pos-plugin-sdk');
const { createWatch } = require('./watch.js');

const check = createWatch(posPluginSdk);
posPluginSdk.order.on('add', check);
setInterval(check, 30000); // 밖에서 넣은 주문에도 'add'가 오는지 문서에 없어서 30초마다 함께 봅니다.
check();
