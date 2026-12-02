import { type RefObject, useRef, useState } from 'react';
import { isApple } from '../../shell/shortcut.js';

/** Whether a key press is meant for a text field or a menu: what a shortcut must leave alone. */
export function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    target.closest('input, textarea, select, [contenteditable="true"], [role="textbox"]') !== null
  );
}

/**
 * Whether the system turns scrolling round so content follows the fingers. WebKit, which draws the
 * Mac app, says so on the event. Elsewhere it is read from the platform.
 */
export function naturalScroll(event: WheelEvent): boolean {
  const told = (event as WheelEvent & { webkitDirectionInvertedFromDevice?: boolean })
    .webkitDirectionInvertedFromDevice;
  return typeof told === 'boolean' ? told : isApple();
}

/** Whether the pointer is over an element, for what a hover decides in script (typing a digit). */
export function useHovered<T extends HTMLElement>(): {
  hovered: boolean;
  ref: RefObject<T | null>;
  bind: { onPointerEnter: () => void; onPointerLeave: () => void };
} {
  const [hovered, setHovered] = useState(false);
  const ref = useRef<T | null>(null);
  return {
    hovered,
    ref,
    bind: { onPointerEnter: () => setHovered(true), onPointerLeave: () => setHovered(false) },
  };
}
