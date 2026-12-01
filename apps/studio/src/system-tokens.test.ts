import { readFileSync, writeFileSync } from 'node:fs';
import { systemCss } from '@bezier/ui/system';
import { expect, it } from 'vitest';

// The design system's sheet is generated from TypeScript (packages/ui/src/system). `pnpm tokens`
// runs this test with UPDATE_TOKENS=1 to write it; otherwise it fails when the file is stale.
it('the generated token sheet matches its sources (run `pnpm tokens` after changing them)', () => {
  const target = new URL('../../../packages/ui/src/system/tokens.generated.css', import.meta.url);
  if (process.env.UPDATE_TOKENS === '1') writeFileSync(target, systemCss());
  expect(readFileSync(target, 'utf8')).toBe(systemCss());
});
