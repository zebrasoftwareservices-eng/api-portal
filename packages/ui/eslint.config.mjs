// SPDX-License-Identifier: Apache-2.0
import root from '../../eslint.config.mjs';
import { tokenLiteralRestrictions } from './eslint-tokens.mjs';

export default [
  ...root,
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['**/*.test.ts', '**/*.test.tsx', 'src/styles.css'],
    rules: tokenLiteralRestrictions,
  },
];
