import { describe, expect, it } from 'vitest';
import { applyLook, checkLook, LOOK_KEYS, lookCss, NATIVE, refusal } from './looks.js';
import { DENSITIES, SCALES, sizes } from './tokens.js';

describe('sizes', () => {
  it('are whole pixels in every density and scale', () => {
    for (const density of DENSITIES) {
      for (const scale of SCALES) {
        for (const [name, px] of Object.entries(sizes(density, scale))) {
          expect(Number.isInteger(px), `${density}/${scale} ${name}=${String(px)}`).toBe(true);
        }
      }
    }
  });

  it('keep the band concentric and inside the panel at every scale', () => {
    for (const density of DENSITIES) {
      for (const scale of SCALES) {
        const s = sizes(density, scale);
        expect(s['grid-band-radius']).toBe(s['grid-panel-radius'] - s['grid-inset']);
        expect(s['grid-band-radius']).toBeGreaterThan(0);
        // A row fits its icon with room for the band's padding above and below.
        expect(s['grid-row'] - s['grid-icon']).toBeGreaterThanOrEqual(8);
        // Rows, fields and controls are even, so a centred icon lands on whole pixels.
        for (const key of ['grid-row', 'grid-field', 'grid-control', 'rail-item-height'] as const) {
          expect(s[key] % 2, `${density}/${scale} ${key}`).toBe(0);
        }
        expect(s['rail-pitch']).toBe(s['rail-item-height'] + s['rail-gap']);
      }
    }
  });

  it('grow with the interface scale and never shrink a row below its text', () => {
    for (const density of DENSITIES) {
      const small = sizes(density, 'small');
      const large = sizes(density, 'large');
      expect(large['grid-row']).toBeGreaterThan(small['grid-row']);
      for (const scale of SCALES) {
        const s = sizes(density, scale);
        expect(s['grid-row']).toBeGreaterThanOrEqual(s['text-size'] * 2);
      }
    }
  });
});

describe('looks', () => {
  it('the house look sets every key in dark', () => {
    const missing = LOOK_KEYS.filter(
      (key) => key !== 'grid-panel-radius' && NATIVE.dark[key] === undefined,
    );
    expect(missing).toEqual([]);
  });

  it('refuses keys and values a look must not set', () => {
    expect(refusal('grid-row', '40px')).toMatch(/not something a look can change/);
    expect(refusal('text', 'red; background: url(x)')).not.toBeNull();
    expect(refusal('accent', 'url(https://example.com/x.png)')).not.toBeNull();
    expect(refusal('radius-panel', '40px')).toMatch(/up to 24px/);
    expect(refusal('font', '"Inter", sans-serif')).toBeNull();
    expect(refusal('accent', 'oklch(70% 0.1 250)')).toBeNull();
    expect(refusal('glass-blur', 'blur(12px) saturate(120%)')).toBeNull();
  });

  it('keeps what passes and says why the rest did not', () => {
    const candidate: Record<string, unknown> = { accent: '#ff8800', 'grid-row': '50px', text: 7 };
    const { tokens, refused } = checkLook(candidate);
    expect(tokens).toEqual({ accent: '#ff8800' });
    expect(refused).toHaveLength(2);
  });

  it('a layered look guards its dark set so light stays the house look where it says nothing', () => {
    const css = lookCss({ id: 'x', name: 'X', dark: { accent: '#f80' }, light: {} }, '[data-look]');
    expect(css).toContain('@media (prefers-color-scheme: dark)');
    expect(css).not.toMatch(/^:root\[data-look\] \{/m);
  });

  it('applies over the house look and comes off again', () => {
    // The tests run without a DOM; this is the little of one that applyLook touches.
    const nodes = new Map<string, { id: string; textContent: string; remove: () => void }>();
    const doc = {
      documentElement: { dataset: {} as Record<string, string | undefined> },
      getElementById: (id: string) => nodes.get(id) ?? null,
      createElement: () => {
        const node = { id: '', textContent: '', remove: () => nodes.delete(node.id) };
        return node;
      },
      head: {
        append: (node: { id: string; textContent: string; remove: () => void }) =>
          nodes.set(node.id, node),
      },
    } as unknown as Document;
    const refused = applyLook(doc, {
      id: 'warm',
      name: 'Warm',
      // A look from disk may carry keys it must not; the cast stands for that file.
      dark: { accent: '#ffb347', 'grid-row': '40px' } as Record<string, string>,
      light: {},
    });
    expect(refused).toHaveLength(1);
    expect(doc.documentElement.dataset.look).toBe('warm');
    expect(doc.getElementById('bezier-look')?.textContent).toContain('--accent: #ffb347');
    applyLook(doc, null);
    expect(doc.getElementById('bezier-look')).toBeNull();
    expect(doc.documentElement.dataset.look).toBeUndefined();
  });
});
