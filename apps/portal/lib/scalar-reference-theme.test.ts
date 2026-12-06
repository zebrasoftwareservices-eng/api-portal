// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function block(css: string, start: string) {
  const at = css.indexOf(start);
  expect(at, start).toBeGreaterThan(-1);
  return css.slice(at, css.indexOf('}', at));
}

describe('Scalar reference theme', () => {
  const css = readFileSync(join(process.cwd(), '../../packages/ui/src/styles.css'), 'utf8');

  it('maps GET and the Test Request button onto portal tokens for both Scalar modes', () => {
    const modes = block(css, '.light-mode,\n.dark-mode {');
    expect(modes).toContain('--scalar-color-blue: var(--m-get)');
    expect(modes).toContain('--scalar-color-yellow: var(--m-patch)');
    expect(modes).toContain('--scalar-color-purple: var(--m-get)');
    expect(modes).toContain('--scalar-button-1: var(--primary)');
    expect(modes).toContain('--scalar-button-1-color: var(--primary-foreground)');
    expect(modes).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });

  it('keeps the reference chrome on the page palette and the sample card on the code palette', () => {
    const page = block(css, 'body.light-mode,\nbody.dark-mode {');
    expect(page).toContain('--scalar-background-1: var(--background)');
    expect(page).toContain('--scalar-color-1: var(--foreground)');
    expect(page).toContain('--scalar-border-color: var(--border)');
    const card = block(css, '.request-card.dark-mode {');
    expect(card).toContain('--scalar-background-1: var(--code-bg)');
    expect(card).toContain('--scalar-color-1: var(--code-fg)');
    expect(card).toContain('--scalar-color-blue: var(--m-get)');
    expect(card).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });
});
