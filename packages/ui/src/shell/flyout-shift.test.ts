import { describe, expect, it } from 'vitest';
import { flyoutShift } from './flyout-shift.js';

describe('flyoutShift', () => {
  it('does not move a flyout that fits', () => {
    expect(flyoutShift(0, 300, 35)).toBe(0);
    expect(flyoutShift(-20, 300, 35)).toBe(0);
  });

  it('moves in whole rows, so the icons stay on the rail rows', () => {
    expect(flyoutShift(7, 300, 35)).toBe(35);
    expect(flyoutShift(70, 300, 35)).toBe(70);
    expect(flyoutShift(71, 300, 35)).toBe(105);
    expect(flyoutShift(13, 300, 31)).toBe(31);
  });

  it('never moves past the top margin', () => {
    expect(flyoutShift(200, 120, 35)).toBe(120);
    expect(flyoutShift(50, 0, 35)).toBe(0);
  });
});
