import { describe, expect, it } from 'vitest';
import { GESTURE_GAP_MS, ScrollDeviceGuess } from './scroll-device.js';
import type { WheelShape } from './wheel-input.js';

/** WebKit's shape for a small whole step: a wheel notch and a finger look the same. */
const webkitStep = (deltaY: number): WheelShape => ({
  deltaX: 0,
  deltaY,
  deltaMode: 0,
  ctrlKey: false,
  wheelDeltaY: -3 * deltaY,
});
const chromiumNotch: WheelShape = { deltaX: 0, deltaY: 100, deltaMode: 0, ctrlKey: false };
const fingers = (deltaY: number, deltaX = 0): WheelShape => ({
  deltaX,
  deltaY,
  deltaMode: 0,
  ctrlKey: false,
});

/** Feeds a scroll and returns what each event was read as, and the time after it. */
function scroll(guess: ScrollDeviceGuess, start: number, gap: number, shapes: WheelShape[]) {
  const read = shapes.map((shape, i) => guess.read(shape, start + i * gap));
  return { read, end: start + (shapes.length - 1) * gap + GESTURE_GAP_MS + 1 };
}
const notches = (count: number) => Array.from({ length: count }, () => webkitStep(4));
/** A two-finger scroll in WebKit: whole steps that rise, then a glide down to a pixel. */
const fingerStream = [2, 4, 6, 8, 8, 6, 4, 3, 2, 1, 1, 1].map(webkitStep);

describe('learning which device scrolls', () => {
  it('reads a first ambiguous step by its shape, as before', () => {
    expect(new ScrollDeviceGuess().read(webkitStep(4), 0)).toBe('trackpad');
  });

  it('takes up a wheel after its spaced notches', () => {
    const guess = new ScrollDeviceGuess();
    const first = scroll(guess, 0, 80, notches(4));
    const next = scroll(guess, first.end, 80, notches(3));
    expect(next.read).toEqual(['mouse', 'mouse', 'mouse']);
  });

  it('learns a wheel from two single notches in a row, not from one', () => {
    const guess = new ScrollDeviceGuess();
    const first = scroll(guess, 0, 0, notches(1));
    expect(guess.read(webkitStep(4), first.end)).toBe('trackpad');
    expect(guess.read(webkitStep(4), 2 * first.end)).toBe('mouse');
  });

  it('goes back to the trackpad once the fingers stream', () => {
    const guess = new ScrollDeviceGuess();
    guess.pressed(1);
    const { read, end } = scroll(guess, 0, 16, fingerStream);
    // Read as the wheel until the stream shows, then as fingers to the end of it.
    expect(read.slice(0, 5)).toEqual(Array(5).fill('mouse'));
    expect(read.at(-1)).toBe('trackpad');
    expect(guess.read(webkitStep(4), end)).toBe('trackpad');
    expect(guess.remembered).toBe('trackpad');
  });

  it('goes back at once when the fingers move sideways', () => {
    const guess = new ScrollDeviceGuess();
    guess.pressed(1);
    expect(guess.read(fingers(3, 1), 0)).toBe('trackpad');
    expect(guess.remembered).toBe('trackpad');
  });

  it('takes a middle press as a mouse', () => {
    const guess = new ScrollDeviceGuess();
    guess.pressed(0);
    guess.pressed(2);
    expect(guess.remembered).toBeNull();
    guess.pressed(1);
    expect(guess.read(webkitStep(4), 0)).toBe('mouse');
  });

  it('lets a clear event decide whatever was learned', () => {
    const guess = new ScrollDeviceGuess();
    guess.pressed(1);
    expect(guess.read(fingers(3.5), 0)).toBe('trackpad');
    const later = GESTURE_GAP_MS + 1;
    expect(guess.read(chromiumNotch, later)).toBe('mouse');
    expect(guess.read({ ...webkitStep(3), deltaMode: 1 }, 2 * later)).toBe('mouse');
  });

  it('keeps a fast push a trackpad scroll, and learns nothing from its large steps', () => {
    const guess = new ScrollDeviceGuess();
    const { read } = scroll(guess, 0, 16, [fingers(3.5), chromiumNotch, chromiumNotch]);
    expect(read).toEqual(['trackpad', 'trackpad', 'trackpad']);
    expect(guess.remembered).toBe('trackpad');
  });

  it('changes nothing on a scroll that shows neither', () => {
    const guess = new ScrollDeviceGuess();
    guess.pressed(1);
    // A wheel spun fast: whole steps of a few pixels, close together.
    const { end } = scroll(guess, 0, 20, notches(10));
    expect(guess.read(webkitStep(4), end)).toBe('mouse');
    const fresh = new ScrollDeviceGuess();
    scroll(fresh, 0, 20, notches(10));
    expect(fresh.read(webkitStep(4), end)).toBe('trackpad');
  });

  it('learns nothing from a Ctrl scroll and zooms with it outside a trackpad scroll', () => {
    const guess = new ScrollDeviceGuess();
    const ctrl = { ...webkitStep(2), ctrlKey: true };
    expect(guess.read(ctrl, 0)).toBe('mouse');
    expect(guess.remembered).toBeNull();
    guess.read(fingers(3.5), 10);
    expect(guess.read(ctrl, 20)).toBe('trackpad');
  });

  it('keeps Shift with a sideways wheel going the trackpad way without learning from it', () => {
    const guess = new ScrollDeviceGuess();
    guess.pressed(1);
    const shifted = { ...fingers(0, 100), shiftKey: true };
    expect(guess.read(shifted, 0)).toBe('trackpad');
    expect(guess.remembered).toBe('mouse');
  });
});
