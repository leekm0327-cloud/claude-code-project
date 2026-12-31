import { createRequire } from 'node:module';
import test from '@tossplace/pos-plugin-test';
export default test.createWebpackConfig(createRequire(import.meta.url)('./package.json'));
