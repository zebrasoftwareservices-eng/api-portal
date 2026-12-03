// SPDX-License-Identifier: Apache-2.0
import type { Config } from 'tailwindcss';
export default {
  content: [],
  theme: {
    extend: {
      colors: Object.fromEntries(
        [
          'background',
          'foreground',
          'card',
          'popover',
          'primary',
          'secondary',
          'muted',
          'accent',
          'destructive',
          'border',
          'input',
          'ring',
          'code-bg',
          'code-fg',
          'code-muted',
          'code-border',
          'proposal',
          'proposal-fg',
          'm-get',
          'm-get-bg',
          'm-post',
          'm-post-bg',
          'm-patch',
          'm-patch-bg',
          'm-delete',
          'm-delete-bg',
        ].map((n) => [n, `var(--${n})`]),
      ),
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      boxShadow: {
        card: 'var(--portal-shadow-card)',
        overlay: 'var(--portal-shadow-overlay)',
        hover: 'var(--hover-shadow)',
      },
      fontSize: {
        code: 'var(--portal-text-code)',
        hero: 'var(--portal-text-hero)',
      },
      fontFamily: {
        sans: ['var(--portal-font-sans)'],
        mono: ['var(--portal-font-mono)'],
      },
    },
  },
} satisfies Config;
