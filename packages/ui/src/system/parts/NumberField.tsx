/**
 * The one number in the application. Wherever a box shows a number a person may set, it is this,
 * so all of them can be set the same ways, with no box that looks like a field and is not one:
 *
 * - typed: click and type, or just type a digit while the pointer is over it; Enter keeps, Escape
 *   puts back, leaving keeps. Sums and units are read (`12+3`, `2.5cm`).
 * - stepped: ↑ and ↓ by the step, Shift ten times, Alt a tenth, Page keys ten steps, Home and End
 *   the ends.
 * - dragged: up and down over the box, or sideways on its name, raises and lowers it, Shift ten
 *   times faster and Alt ten times finer. The pointer says so before it is pressed.
 * - reset: double-clicking its name sets the default, where it has one.
 *
 * The rules of the numbers are in `logic/number-math.ts`. It draws a `bz-field`, so it sits on the
 * panel grid like every other field.
 */

import { type CSSProperties, type PointerEvent, useEffect, useId, useRef, useState } from 'react';
import { isTyping, useHovered } from '../logic/hooks.js';
import {
  constrain,
  type Modifiers,
  type NumberRules,
  parseNumber,
  scrubbed,
  shown,
  stepped,
} from '../logic/number-math.js';
import { cx } from './Panel.js';

export interface NumberFieldProps {
  label: string;
  value: number;
  /** A change that is kept: typed, stepped, or the end of a drag. */
  onChange: (value: number) => void;
  /** The value while it is dragged, for a live preview. It is not kept until the drag ends. */
  onScrub?: (value: number) => void;
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  /** What a pixel of dragging is worth, where that is not the step an arrow press takes. */
  scrubStep?: number;
  /** Decimal places kept. */
  digits?: number;
  /** What double-clicking the name sets. */
  defaultValue?: number;
  /**
   * A number can be written as an expression over names the document defines (`wall * 2`). The
   * field then shows the expression, and what it comes to under it. Without `onExpression` anything
   * that is not a number is simply not taken.
   */
  expression?: string | undefined;
  onExpression?: (expression: string) => void;
  /** What an expression comes to, in the shown unit, or why it does not. */
  evaluate?: (expression: string) => { ok: true; value: number } | { ok: false; message: string };
  disabled?: boolean;
  /** The name is for assistive technology only: a number whose meaning is plain from beside it. */
  hideLabel?: boolean;
  className?: string;
  style?: CSSProperties;
}

/** How far a press moves before it is a drag and not a click, in pixels. */
const THRESHOLD = 3;

export function NumberField({
  label,
  value,
  onChange,
  onScrub,
  unit,
  min,
  max,
  step = 1,
  scrubStep,
  digits = 2,
  defaultValue,
  expression,
  onExpression,
  evaluate,
  disabled = false,
  hideLabel = false,
  className,
  style,
}: NumberFieldProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const rules: NumberRules = { min, max, step, digits };
  /** What is being typed, or null while the field shows the value. */
  const [text, setText] = useState<string | null>(null);
  /** The value while it is dragged. */
  const [live, setLive] = useState<number | null>(null);
  const hover = useHovered<HTMLDivElement>();
  const latest = useRef({ value, rules, onChange, onScrub, text });
  latest.current = { value, rules, onChange, onScrub, text };
  /** A digit typed over the field starts the text with it. */
  const seeded = useRef(false);
  /** Escape was pressed: leaving the field is then not a commit. */
  const cancelled = useRef(false);

  const shownValue = live ?? value;
  const display = text ?? expression ?? shown(shownValue, digits);

  /** What is typed, if it is an expression and not a number. */
  const asExpression = (typed: string): string | null => {
    const trimmed = typed.replace(/^=/, '').trim();
    if (onExpression === undefined || trimmed === '' || parseNumber(trimmed, unit) !== null) {
      return null;
    }
    return trimmed;
  };
  const typedExpression = text === null ? null : asExpression(text);
  const verdict =
    typedExpression !== null
      ? evaluate?.(typedExpression)
      : expression !== undefined && text === null
        ? evaluate?.(expression)
        : undefined;
  const invalid =
    text !== null &&
    text.trim() !== '' &&
    typedExpression === null &&
    parseNumber(text, unit) === null;

  const keep = (next: number) => {
    const now = latest.current;
    const constrained = constrain(next, now.rules);
    if (constrained !== now.value) now.onChange(constrained);
  };

  const commit = () => {
    const now = latest.current;
    if (cancelled.current) {
      cancelled.current = false;
      setText(null);
      return;
    }
    if (now.text === null) return;
    const parsed = parseNumber(now.text, unit);
    setText(null);
    if (parsed !== null) {
      // A number replaces an expression the field held.
      if (expression !== undefined) onExpression?.('');
      keep(parsed);
      return;
    }
    const written = asExpression(now.text);
    if (written === null || written === expression) return;
    const result = evaluate?.(written);
    if (result === undefined || result.ok) onExpression?.(written);
  };

  // Typing a digit while the pointer rests on the field starts it, as in a CAD number field.
  useEffect(() => {
    if (!hover.hovered || disabled || text !== null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (!/^[0-9.,-]$/.test(event.key) || isTyping(event.target)) return;
      event.preventDefault();
      event.stopPropagation();
      seeded.current = true;
      setText(event.key);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [hover.hovered, disabled, text]);

  useEffect(() => {
    if (text === null) return;
    const el = input.current;
    if (el === null || document.activeElement === el) return;
    el.focus();
    if (seeded.current) el.setSelectionRange(el.value.length, el.value.length);
    else el.select();
    seeded.current = false;
  }, [text]);

  /** A press that becomes a drag changes the value; one that does not is a click, to type. */
  const beginScrub = (event: PointerEvent, axis: 'y' | 'x') => {
    if (disabled || event.button !== 0) return;
    if (text !== null) return;
    event.preventDefault();
    const startX = event.clientX;
    const startY = event.clientY;
    const start = latest.current.value;
    let dragging = false;
    let last = start;
    const move = (e: globalThis.PointerEvent) => {
      // Up or to the right raises it, from wherever the hand already is.
      const pixels = e.clientX - startX + (startY - e.clientY);
      if (!dragging && Math.abs(pixels) < THRESHOLD) return;
      if (!dragging) {
        dragging = true;
        document.documentElement.dataset.scrubbing = axis;
      }
      const mods: Modifiers = { shift: e.shiftKey, alt: e.altKey };
      const rules = latest.current.rules;
      last = scrubbed(start, pixels, mods, { ...rules, step: scrubStep ?? rules.step });
      setLive(last);
      latest.current.onScrub?.(last);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      delete document.documentElement.dataset.scrubbing;
      if (dragging) {
        setLive(null);
        if (last !== latest.current.value) latest.current.onChange(last);
      } else {
        setText(shown(latest.current.value, digits));
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    // The page's own keys (tools, delete) are not for a field being typed in.
    event.stopPropagation();
    // An Enter that ends a composition (an input method) is not the field's.
    if (event.nativeEvent.isComposing) return;
    const mods: Modifiers = { shift: event.shiftKey, alt: event.altKey };
    const now = latest.current;
    const base = parseNumber(now.text ?? '', unit) ?? now.value;
    const apply = (next: number) => {
      event.preventDefault();
      const constrained = constrain(next, now.rules);
      setText(shown(constrained, digits));
      if (constrained !== now.value) now.onChange(constrained);
    };
    switch (event.key) {
      case 'Enter':
        commit();
        event.currentTarget.blur();
        break;
      case 'Escape':
        // Taken: the desktop window must not leave full screen, nor a sketch close, for this press.
        event.preventDefault();
        cancelled.current = true;
        setText(null);
        event.currentTarget.blur();
        break;
      case 'ArrowUp':
        apply(stepped(base, 1, mods, now.rules));
        break;
      case 'ArrowDown':
        apply(stepped(base, -1, mods, now.rules));
        break;
      case 'PageUp':
        apply(stepped(base, 1, { shift: true }, now.rules));
        break;
      case 'PageDown':
        apply(stepped(base, -1, { shift: true }, now.rules));
        break;
      case 'Home':
        if (min !== undefined) apply(min);
        break;
      case 'End':
        if (max !== undefined) apply(max);
        break;
      default:
    }
  };

  return (
    <div
      className={cx('bz-number', className)}
      data-disabled={disabled ? '' : undefined}
      data-editing={text !== null ? '' : undefined}
      data-hide-label={hideLabel ? '' : undefined}
      data-scrubbing={live !== null ? '' : undefined}
      ref={hover.ref}
      style={style}
      {...hover.bind}
    >
      {/* biome-ignore lint/a11y/noStaticElementInteractions: dragging the name and double-clicking it are pointer extras; the field beside it is the keyboard way */}
      <span
        className="bz-number__label"
        id={`${id}-label`}
        onDoubleClick={() => {
          if (defaultValue !== undefined && !disabled) keep(defaultValue);
        }}
        onPointerDown={(event) => beginScrub(event, 'x')}
      >
        {label}
      </span>
      <span className="bz-field" onPointerDown={(event) => beginScrub(event, 'y')}>
        <input
          aria-invalid={invalid || verdict?.ok === false ? true : undefined}
          aria-labelledby={`${id}-label`}
          aria-valuemax={max}
          aria-valuemin={min}
          aria-valuenow={shownValue}
          className="bz-field__input"
          disabled={disabled}
          inputMode="decimal"
          onBlur={commit}
          onChange={(event) => setText(event.target.value)}
          onFocus={(event) => {
            if (text === null) {
              setText(shown(latest.current.value, digits));
              event.currentTarget.select();
            }
          }}
          onKeyDown={onKeyDown}
          ref={input}
          role="spinbutton"
          type="text"
          value={display}
        />
        {unit !== undefined && <span className="bz-field__unit">{unit}</span>}
      </span>
      {verdict !== undefined && (
        <span className="bz-number__result" data-error={verdict.ok ? undefined : ''}>
          {verdict.ok
            ? `= ${shown(verdict.value, digits)}${unit === undefined ? '' : ` ${unit}`}`
            : verdict.message}
        </span>
      )}
    </div>
  );
}
