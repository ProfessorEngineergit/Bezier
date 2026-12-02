/**
 * Which device the scrolls come from, learned as the person uses it. Browsers do not say, and one
 * event alone is often ambiguous: WebKit sends a mouse wheel's notches as small whole steps, the
 * same shape as a two-finger scroll. A whole scroll says more than one event, so each finished
 * scroll is read as a gesture and the device it shows is remembered for the next ambiguous one.
 * That way a mouse plugged in is taken up after its first scrolls, and the trackpad again once
 * the fingers are back.
 *
 * An event with a clear shape decides on its own, as before: a fraction or a sideways move is a
 * trackpad, lines or pages or a large whole notch are a wheel. Only an ambiguous event (a small
 * whole step straight up or down) asks what was learned. Signs that teach, from the strongest:
 * - a middle-button press: only a mouse has one;
 * - a clear event of either kind;
 * - a scroll of many events close together, some of a pixel or two (a finger stream and its
 *   glide), reads as a trackpad;
 * - spaced steps of a few pixels each read as a wheel's notches: several in one scroll, or two
 *   single-step scrolls in a row.
 * A scroll that shows neither changes nothing.
 */

import { isTrackpadScroll } from './navigation-map.js';
import type { WheelShape } from './wheel-input.js';

export type ScrollDevice = 'mouse' | 'trackpad';

/** A pause this long ends a scroll; a trackpad's glide never leaves one. */
export const GESTURE_GAP_MS = 250;
/** Finger streams arrive with every frame; a hand turning a wheel spaces its notches. */
const STREAM_GAP_MS = 25;
const NOTCH_GAP_MS = 35;
/** Events in a scroll before its rhythm counts. */
const STREAM_EVENTS = 6;
/** A notch moves at least this far; a slow finger moves a pixel or two at a time. */
const NOTCH_PX = 3;

interface Gesture {
  device: ScrollDevice;
  events: number;
  first: number;
  last: number;
  smallest: number;
}

/** What one event shows by itself, or null when its shape fits both. */
export function clearDevice(shape: WheelShape): ScrollDevice | null {
  if (shape.deltaMode !== 0) return 'mouse';
  // With Shift a wheel scrolls sideways; without it, only fingers do.
  if (shape.deltaX !== 0 && shape.shiftKey !== true) return 'trackpad';
  if (!Number.isInteger(shape.deltaY)) return 'trackpad';
  const y = Math.abs(shape.deltaY);
  if (y >= 50 && (y % 100 === 0 || y % 120 === 0)) return 'mouse';
  // The legacy delta tells a pixel-precise device from a notch where the browser keeps it apart.
  // Pixel-precise steps come back as -3 times the delta; a large one is a wheel all the same.
  if (shape.wheelDeltaY !== undefined && shape.wheelDeltaY !== 0) {
    if (shape.wheelDeltaY !== -3 * shape.deltaY || y >= 50) return 'mouse';
  }
  return null;
}

export class ScrollDeviceGuess {
  #remembered: ScrollDevice | null = null;
  #gesture: Gesture | null = null;
  /** The last scroll was a single notch-sized step: one alone is not enough to go by. */
  #lastSingle = false;

  /** The device learned so far, or null before any sign. */
  get remembered(): ScrollDevice | null {
    return this.#remembered;
  }

  /** A press of the middle button: a mouse is attached. */
  pressed(button: number): void {
    if (button === 1) this.#remembered = 'mouse';
  }

  /** The device for one wheel event (not a pinch), at `time` ms. */
  read(shape: WheelShape, time: number): ScrollDevice {
    const open = this.#gesture;
    if (open !== null && time - open.last > GESTURE_GAP_MS) this.#finish(open);
    const gesture = this.#gesture;
    // A Ctrl scroll zooms whatever sends it, so it teaches nothing; inside a trackpad scroll it
    // stays part of it.
    if (shape.ctrlKey) {
      if (gesture?.device !== 'trackpad') return 'mouse';
      gesture.last = time;
      return 'trackpad';
    }
    const clear = clearDevice(shape);
    const step = Math.abs(shape.deltaY);

    if (gesture !== null) {
      gesture.events++;
      gesture.last = time;
      gesture.smallest = Math.min(gesture.smallest, step);
      // A fast push mixes in large steps that look like a wheel, so a scroll that reads as a
      // trackpad stays one to its end. One that began as a wheel turns when the fingers show.
      if (gesture.device === 'mouse' && (clear === 'trackpad' || this.#streaming(gesture))) {
        gesture.device = 'trackpad';
      }
      // A wheel-shaped step inside a trackpad scroll teaches nothing; fingers always do.
      if (clear === 'trackpad' || (clear === 'mouse' && gesture.device === 'mouse')) {
        this.#remembered = clear;
      }
      return gesture.device;
    }

    if (clear !== null) this.#remembered = clear;
    const device: ScrollDevice =
      clear ??
      // Shift with a sideways step has always gone the trackpad's way (the Shift gesture); it
      // still does, it just teaches nothing.
      (shape.deltaX !== 0 && shape.deltaY === 0 ? 'trackpad' : null) ??
      this.#remembered ??
      (isTrackpadScroll(shape) ? 'trackpad' : 'mouse');
    this.#gesture = { device, events: 1, first: time, last: time, smallest: step };
    return device;
  }

  /** Many events close together, some of them a pixel or two: fingers, not notches. */
  #streaming(gesture: Gesture): boolean {
    if (gesture.events < STREAM_EVENTS) return false;
    const gap = (gesture.last - gesture.first) / (gesture.events - 1);
    return gap < STREAM_GAP_MS && gesture.smallest < NOTCH_PX;
  }

  #finish(gesture: Gesture): void {
    this.#gesture = null;
    const single = gesture.events === 1 && gesture.smallest >= NOTCH_PX;
    const lastSingle = this.#lastSingle;
    this.#lastSingle = single;
    if (this.#streaming(gesture)) {
      this.#remembered = 'trackpad';
      return;
    }
    // Spaced notches, in one scroll or as two single steps in a row; a lone step could be a
    // light touch of the fingers.
    const gap = gesture.events > 1 ? (gesture.last - gesture.first) / (gesture.events - 1) : 0;
    const spaced = gesture.events > 1 && gap >= NOTCH_GAP_MS && gesture.smallest >= NOTCH_PX;
    if (spaced || (single && lastSingle)) this.#remembered = 'mouse';
  }
}

/** One guess for the whole app: the device belongs to the machine, not to one view. */
export const scrollDevices = new ScrollDeviceGuess();
