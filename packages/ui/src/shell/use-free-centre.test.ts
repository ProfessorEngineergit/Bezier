import { describe, expect, it } from 'vitest';
import { freeBand } from './use-free-centre.js';

const rect = (left: number, width: number) =>
  ({ left, right: left + width, width, top: 0, bottom: 10, height: 10 }) as DOMRect;
const stage = rect(0, 1440);

describe('freeBand', () => {
  it('runs from the innermost thing at each edge', () => {
    // The rail beside the items panel on the left; the right rail beside an inspector.
    expect(freeBand(stage, [rect(8, 44), rect(8, 316)], [rect(1392, 40), rect(1126, 306)])).toEqual(
      { left: 324, right: 314 },
    );
  });

  it('is the whole stage with nothing at its edges', () => {
    expect(freeBand(stage, [], [])).toEqual({ left: 0, right: 0 });
  });

  it('leaves out a panel dragged across the middle', () => {
    // A docked panel moved to the left half no longer stands at the right edge.
    expect(freeBand(stage, [rect(8, 44)], [rect(1392, 40), rect(200, 280)])).toEqual({
      left: 52,
      right: 48,
    });
  });
});
