import { createRequire } from 'node:module';
import test from '@tossplace/pos-plugin-test';
// 견본 설정은 eval을 쓰는 개발용 묶음이라 작고 안전한 실서비스용으로 바꿉니다.
export default { ...test.createWebpackConfig(createRequire(import.meta.url)('./package.json')), mode: 'production', devtool: false, optimization: { minimize: false } };
