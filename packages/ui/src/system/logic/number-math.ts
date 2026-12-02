/**
 * The rules of a number field, apart from the field: what a typed text means, what one step is,
 * what a pixel of dragging is worth. Pure, so every number in the application behaves the same
 * and the rules can be tested without a page.
 */

export interface NumberRules {
  min?: number | undefined;
  max?: number | undefined;
  /** What one arrow press (or one pixel of dragging) changes the value by. */
  step: number;
  /** Decimal places the value is kept to. */
  digits: number;
}

export interface Modifiers {
  /** Ten times as much. */
  shift?: boolean | undefined;
  /** A tenth as much. */
  alt?: boolean | undefined;
}

const clamp = (value: number, rules: Pick<NumberRules, 'min' | 'max'>): number =>
  Math.min(
    rules.max ?? Number.POSITIVE_INFINITY,
    Math.max(rules.min ?? Number.NEGATIVE_INFINITY, value),
  );

export function rounded(value: number, digits: number): number {
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
}

/** The value as it is shown: no trailing zeros, no exponent, no `-0`. */
export function shown(value: number, digits: number): string {
  const text = String(rounded(value, digits));
  return text === '-0' ? '0' : text;
}

export function constrain(value: number, rules: NumberRules): number {
  return rounded(clamp(value, rules), rules.digits);
}

function factor(modifiers: Modifiers): number {
  return modifiers.shift === true ? 10 : modifiers.alt === true ? 0.1 : 1;
}

/** One arrow press, up (`+1`) or down (`-1`). */
export function stepped(
  value: number,
  direction: 1 | -1,
  modifiers: Modifiers,
  rules: NumberRules,
): number {
  // A tenth of a whole-number step is still shown to the places it needs.
  const places = Math.max(rules.digits, modifiers.alt === true ? rules.digits + 1 : 0);
  return rounded(clamp(value + direction * rules.step * factor(modifiers), rules), places);
}

/** The value after dragging `pixels` from `start`: up is more. */
export function scrubbed(
  start: number,
  pixels: number,
  modifiers: Modifiers,
  rules: NumberRules,
): number {
  const places = Math.max(rules.digits, modifiers.alt === true ? rules.digits + 1 : 0);
  return rounded(clamp(start + pixels * rules.step * factor(modifiers), rules), places);
}

// ---- reading what was typed --------------------------------------------------------------------

/** How much of a millimetre a typed length unit is, for fields that hold millimetres. */
const LENGTH_UNITS: Record<string, number> = {
  mm: 1,
  cm: 10,
  m: 1000,
  in: 25.4,
  '"': 25.4,
  ft: 304.8,
  "'": 304.8,
};

interface Reader {
  text: string;
  at: number;
}

function skip(r: Reader): void {
  while (r.text[r.at] === ' ') r.at += 1;
}

function number(r: Reader): number | null {
  skip(r);
  const start = r.at;
  while (r.at < r.text.length && /[0-9.]/.test(r.text[r.at] ?? '')) r.at += 1;
  if (r.at === start) return null;
  const value = Number(r.text.slice(start, r.at));
  return Number.isFinite(value) ? value : null;
}

function factorOf(r: Reader): number | null {
  skip(r);
  const c = r.text[r.at];
  if (c === '-') {
    r.at += 1;
    const inner = factorOf(r);
    return inner === null ? null : -inner;
  }
  if (c === '+') {
    r.at += 1;
    return factorOf(r);
  }
  if (c === '(') {
    r.at += 1;
    const inner = sum(r);
    skip(r);
    if (inner === null || r.text[r.at] !== ')') return null;
    r.at += 1;
    return inner;
  }
  return number(r);
}

function product(r: Reader): number | null {
  let value = factorOf(r);
  while (value !== null) {
    skip(r);
    const op = r.text[r.at];
    if (op !== '*' && op !== '/' && op !== '×') break;
    r.at += 1;
    const next = factorOf(r);
    if (next === null) return null;
    value = op === '/' ? value / next : value * next;
  }
  return value;
}

function sum(r: Reader): number | null {
  let value = product(r);
  while (value !== null) {
    skip(r);
    const op = r.text[r.at];
    if (op !== '+' && op !== '-') break;
    r.at += 1;
    const next = product(r);
    if (next === null) return null;
    value = op === '+' ? value + next : value - next;
  }
  return value;
}

/**
 * What a typed text is as a number, or null when it is not one. Sums and products are read
 * (`12+3`, `2*(4+1)`), a decimal comma as a point, and for a field of millimetres a length unit
 * after the number (`2.5cm`, `1in`). A unit the field does not have is not a number.
 */
export function parseNumber(text: string, unit?: string): number | null {
  const cleaned = text
    .trim()
    .replace(/−/g, '-')
    .replace(/(\d),(\d)/g, '$1.$2');
  if (cleaned === '') return null;
  const lengths = unit === 'mm';
  // A trailing unit: the field's own, or for millimetres any length unit.
  const match = /^(.*?)\s*([a-zA-Z"'°%×]+)$/.exec(cleaned);
  let body = cleaned;
  let multiplier = 1;
  if (match !== null) {
    const suffix = (match[2] ?? '').toLowerCase();
    if (unit !== undefined && suffix === unit.toLowerCase()) body = match[1] ?? '';
    else if (lengths && LENGTH_UNITS[suffix] !== undefined) {
      body = match[1] ?? '';
      multiplier = LENGTH_UNITS[suffix] ?? 1;
    } else return null;
  }
  const reader: Reader = { text: body, at: 0 };
  const value = sum(reader);
  skip(reader);
  if (value === null || reader.at !== body.length || !Number.isFinite(value)) return null;
  return value * multiplier;
}
