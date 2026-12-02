import { describe, expect, it } from 'vitest';
import { constrain, parseNumber, scrubbed, shown, stepped } from './number-math.js';

const rules = { step: 0.5, digits: 2, min: 0, max: 100 };

describe('parseNumber', () => {
  it('reads plain numbers, a decimal comma and a true minus', () => {
    expect(parseNumber('12')).toBe(12);
    expect(parseNumber('1,5')).toBe(1.5);
    expect(parseNumber('−3')).toBe(-3);
    expect(parseNumber(' .5 ')).toBe(0.5);
  });
  it('reads sums, products and brackets', () => {
    expect(parseNumber('12+3')).toBe(15);
    expect(parseNumber('2*(4+1)')).toBe(10);
    expect(parseNumber('10/4')).toBe(2.5);
    expect(parseNumber('-(2+3)')).toBe(-5);
  });
  it('reads a length unit for millimetres and its own unit otherwise', () => {
    expect(parseNumber('2.5cm', 'mm')).toBe(25);
    expect(parseNumber('1in', 'mm')).toBeCloseTo(25.4);
    expect(parseNumber('45°', '°')).toBe(45);
    expect(parseNumber('45mm', '°')).toBeNull();
  });
  it('refuses what is not a number', () => {
    expect(parseNumber('')).toBeNull();
    expect(parseNumber('abc')).toBeNull();
    expect(parseNumber('1+')).toBeNull();
    expect(parseNumber('2 3')).toBeNull();
  });
});

describe('stepping', () => {
  it('steps by the step, ten times as much with Shift, a tenth with Alt', () => {
    expect(stepped(10, 1, {}, rules)).toBe(10.5);
    expect(stepped(10, 1, { shift: true }, rules)).toBe(15);
    expect(stepped(10, -1, { alt: true }, rules)).toBe(9.95);
  });
  it('stops at the ends', () => {
    expect(stepped(100, 1, {}, rules)).toBe(100);
    expect(stepped(0, -1, { shift: true }, rules)).toBe(0);
  });
  it('scrubs by the pixel, up is more', () => {
    expect(scrubbed(10, 4, {}, rules)).toBe(12);
    expect(scrubbed(10, -4, {}, rules)).toBe(8);
    expect(scrubbed(10, 4, { shift: true }, rules)).toBe(30);
  });
  it('keeps a value to its places and never shows -0', () => {
    expect(constrain(1.23456, rules)).toBe(1.23);
    expect(shown(-0.001, 2)).toBe('0');
    expect(shown(2.5, 2)).toBe('2.5');
  });
});
