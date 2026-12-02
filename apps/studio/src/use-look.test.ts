import type { InstalledPlugin } from '@bezier/lessons';
import { describe, expect, it } from 'vitest';
import { looksOf } from './use-look.js';

const plugin = (over: Partial<InstalledPlugin>, look?: object): InstalledPlugin =>
  ({
    id: 'ada.ember',
    enabled: true,
    granted: ['ui:look'],
    manifest: { name: 'Ember', look },
    ...over,
  }) as InstalledPlugin;

describe('looks from plugins', () => {
  it('offers a look only when it is on and was given ui:look', () => {
    const look = { dark: { accent: '#ff7a45' } };
    expect(looksOf([plugin({}, look)])).toEqual([
      { id: 'ada.ember', name: 'Ember', dark: { accent: '#ff7a45' }, light: {} },
    ]);
    expect(looksOf([plugin({ enabled: false }, look)])).toEqual([]);
    expect(looksOf([plugin({ granted: [] }, look)])).toEqual([]);
    expect(looksOf([plugin({})])).toEqual([]);
  });
});
