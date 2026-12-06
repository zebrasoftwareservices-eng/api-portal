// SPDX-License-Identifier: Apache-2.0
import root from '../../eslint.config.mjs';
import { tokenLiteralRestrictions } from '../../packages/ui/eslint-tokens.mjs';

export default [
  ...root,
  {
    files: ['components/**/*.{ts,tsx}'],
    ignores: ['**/*.test.ts', '**/*.test.tsx'],
    rules: tokenLiteralRestrictions,
  },
];
