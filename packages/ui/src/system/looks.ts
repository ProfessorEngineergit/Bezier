/**
 * Looks: the colours, type, radii and glass of the interface, as a named set of tokens.
 *
 * A look can change only these keys. Sizes and the grid are not part of a look (`tokens.ts`), so a
 * look can recolour and reshape every surface but never move an edge. `native` is the house look;
 * a look plugin supplies another set, checked here before it is applied.
 */

/** Every key a look may set, by meaning. */
export const LOOK_KEYS = [
  // canvas
  'canvas-top',
  'canvas-bottom',
  'grid-minor',
  'grid-major',
  // surfaces
  'surface-bar',
  'surface-control',
  'surface-control-glass',
  'surface-control-hover',
  'surface-control-active',
  'surface-panel',
  'surface-popover',
  'surface-sunken',
  'rail-band-active',
  'panel-control',
  'line',
  'line-strong',
  // glass
  'glass-blur',
  'glass-bg',
  'glass-border',
  'glass-bg-opaque',
  'focus-ring',
  'modal-scrim',
  // pressable
  'control-hover',
  'control-press',
  // status
  'busy',
  'busy-track',
  'ok',
  'warn',
  'fail',
  // text
  'text',
  'text-dim',
  'text-faint',
  'text-on-accent',
  // accent and selection
  'accent',
  'accent-hover',
  'accent-quiet',
  'select',
  'band-selected',
  'band-selected-text',
  'cube-hover',
  // on-canvas pills
  'gizmo-surface',
  'gizmo-surface-raised',
  'gizmo-text',
  'gizmo-text-dim',
  // depth
  'shadow-popover',
  'shadow-drawer',
  // type
  'font',
  'font-mono',
  // shape
  'radius-sm',
  'radius',
  'radius-control',
  'radius-lg',
  'radius-panel',
  'grid-panel-radius',
] as const;

export type LookKey = (typeof LOOK_KEYS)[number];
export type LookTokens = Partial<Record<LookKey, string>>;

export interface Look {
  id: string;
  name: string;
  dark: LookTokens;
  light: LookTokens;
}

const NATIVE_DARK: Required<Omit<LookTokens, 'grid-panel-radius'>> = {
  'canvas-top': '#1c1c1c',
  'canvas-bottom': '#1a1a1a',
  'grid-minor': '#444446',
  'grid-major': '#626266',
  'surface-bar': '#282828',
  'surface-control': '#303030',
  'surface-control-glass': 'rgb(255 255 255 / 8%)',
  'surface-control-hover': '#3a3a3a',
  'surface-control-active': '#4a4c4c',
  'surface-panel': '#232323',
  'surface-popover': '#2d2d2f',
  'surface-sunken': '#191919',
  'rail-band-active': '#575857',
  'panel-control': '#2e2e2e',
  line: '#383838',
  'line-strong': '#4a4a4a',
  'glass-blur': 'blur(24px) saturate(150%)',
  'glass-bg': 'rgb(34 34 36 / 78%)',
  'glass-border': 'rgb(255 255 255 / 10%)',
  'glass-bg-opaque': '#2d2d2f',
  'focus-ring': 'rgb(255 255 255 / 55%)',
  'modal-scrim': 'rgb(0 0 0 / 34%)',
  'control-hover': '#454547',
  'control-press': '#3a3a3c',
  busy: '#c9c9cf',
  'busy-track': 'rgb(201 201 207 / 20%)',
  ok: '#4fb06a',
  warn: '#e0a42a',
  fail: '#e0554e',
  text: '#e0e0e0',
  'text-dim': '#909090',
  'text-faint': '#6a6c6e',
  'text-on-accent': '#19191b',
  accent: '#e8e8ea',
  'accent-hover': '#f2f2f4',
  'accent-quiet': 'rgb(255 255 255 / 13%)',
  select: '#0a84ff',
  'band-selected': '#575857',
  'band-selected-text': '#f2f2f4',
  'cube-hover': '#409cff',
  'gizmo-surface': '#37373a',
  'gizmo-surface-raised': '#414145',
  'gizmo-text': '#f2f2f4',
  'gizmo-text-dim': '#a6a6ac',
  'shadow-popover': '0 8px 28px rgb(0 0 0 / 55%), 0 0 0 1px rgb(255 255 255 / 6%)',
  'shadow-drawer': '0 0 24px rgb(0 0 0 / 40%)',
  font: '"Archivo Brand", "Archivo", ui-sans-serif, -apple-system, "Segoe UI", sans-serif',
  // The house look sets figures in the brand face too (sketch sizes, readouts), with tabular
  // numbers from the sheet; a look may choose a real monospace instead.
  'font-mono': '"Archivo Brand", "Archivo", ui-sans-serif, -apple-system, "Segoe UI", sans-serif',
  'radius-sm': '6px',
  radius: '8px',
  'radius-control': '10px',
  'radius-lg': '14px',
  'radius-panel': '16px',
};

const NATIVE_LIGHT: LookTokens = {
  'canvas-top': '#e8e8e8',
  'canvas-bottom': '#e0e0e0',
  'grid-minor': '#b8b8ba',
  'grid-major': '#98989c',
  'surface-bar': '#d8d8d8',
  'surface-control': '#c8c8c8',
  'surface-control-glass': 'rgb(0 0 0 / 7%)',
  'surface-control-hover': '#bdbdbd',
  'surface-control-active': '#aaaaaa',
  'surface-panel': '#d4d4d4',
  'surface-popover': '#e4e4e6',
  'surface-sunken': '#cccccc',
  'rail-band-active': '#9898a0',
  'panel-control': '#ccccce',
  line: '#b8b8b8',
  'line-strong': '#a0a0a0',
  'glass-bg': 'rgb(246 246 248 / 78%)',
  'glass-border': 'rgb(0 0 0 / 8%)',
  'glass-bg-opaque': '#e8e8ea',
  'focus-ring': 'rgb(0 0 0 / 50%)',
  'modal-scrim': 'rgb(72 72 78 / 22%)',
  'control-hover': '#b6b6ba',
  'control-press': '#a6a6aa',
  busy: '#5c5c5e',
  'busy-track': 'rgb(92 92 94 / 18%)',
  ok: '#2f8f4c',
  warn: '#a8700f',
  fail: '#c23b34',
  text: '#1a1a1a',
  'text-dim': '#505050',
  'text-faint': '#888888',
  'text-on-accent': '#ffffff',
  accent: '#29292b',
  'accent-hover': '#111113',
  'accent-quiet': 'rgb(0 0 0 / 9%)',
  select: '#007aff',
  'band-selected': '#b8b8bc',
  'band-selected-text': '#19191b',
  'cube-hover': '#007aff',
  'gizmo-surface': '#f4f4f6',
  'gizmo-surface-raised': '#e4e4e8',
  'gizmo-text': '#1a1a1a',
  'gizmo-text-dim': '#6a6a6a',
  'shadow-popover': '0 8px 28px rgb(0 0 0 / 20%), 0 0 0 1px rgb(0 0 0 / 8%)',
  'shadow-drawer': '0 0 24px rgb(0 0 0 / 15%)',
};

/** The house look. Light lists only what differs from dark. */
export const NATIVE: Look = {
  id: 'native',
  name: 'Native',
  dark: NATIVE_DARK,
  light: NATIVE_LIGHT,
};

const KEYS = new Set<string>(LOOK_KEYS);
const RADIUS_KEYS = new Set<string>([
  'radius-sm',
  'radius',
  'radius-control',
  'radius-lg',
  'radius-panel',
  'grid-panel-radius',
]);

/** A colour: hex, or rgb/hsl/oklch/color-mix with numbers, percentages, slashes and var(). */
const COLOUR =
  /^(#[0-9a-f]{3,8}|(rgb|rgba|hsl|hsla|oklch|oklab|color-mix)\((?:[\s\d.,%/a-z-]|var\(--[a-z-]+\))*\)|transparent)$/i;
const LENGTH = /^\d{1,2}(\.\d+)?px$/;
const BLUR = /^(none|blur\(\d{1,2}px\)( saturate\(\d{1,3}%\))?)$/;
const SHADOW = /^(none|[\s\d.,%/a-z()-]+)$/i;
const FONT = /^[\s\w",.-]+$/;

/** Why a value is refused for a key, or null when it is fine. */
export function refusal(key: string, value: string): string | null {
  if (!KEYS.has(key)) return `“${key}” is not something a look can change.`;
  const v = value.trim();
  if (v.length === 0 || v.length > 160) return `“${key}” needs a value.`;
  if (/[;{}<>\\]|url\(|expression|@/i.test(v)) return `“${key}” has characters a look cannot use.`;
  if (RADIUS_KEYS.has(key)) {
    if (!LENGTH.test(v) || parseFloat(v) > 24) return `“${key}” must be a size up to 24px.`;
    return null;
  }
  if (key === 'glass-blur') return BLUR.test(v) ? null : '“glass-blur” must be none or blur(…px).';
  if (key.startsWith('shadow')) return SHADOW.test(v) ? null : `“${key}” is not a shadow.`;
  if (key === 'font' || key === 'font-mono')
    return FONT.test(v) ? null : `“${key}” is not a font list.`;
  return COLOUR.test(v) ? null : `“${key}” must be a colour.`;
}

/** The keys of a candidate look that pass, and the reasons the others did not. */
export function checkLook(candidate: Record<string, unknown>): {
  tokens: LookTokens;
  refused: string[];
} {
  const tokens: LookTokens = {};
  const refused: string[] = [];
  for (const [key, raw] of Object.entries(candidate)) {
    if (typeof raw !== 'string') {
      refused.push(`“${key}” must be text.`);
      continue;
    }
    const why = refusal(key, raw);
    if (why === null) tokens[key as LookKey] = raw.trim();
    else refused.push(why);
  }
  return { tokens, refused };
}

function declarations(tokens: LookTokens, indent: string): string {
  return Object.entries(tokens)
    .map(([key, value]) => `${indent}--${key}: ${String(value)};`)
    .join('\n');
}

/**
 * The look as CSS: dark on `:root`, light for "Light" and for "System" with a light OS. `scope`
 * prefixes the selectors, so a plugin look can be layered over `native` with higher specificity.
 */
export function lookCss(look: Look, scope = ''): string {
  const light = declarations(look.light, '    ');
  const lightFlat = declarations(look.light, '  ');
  // The house look's dark set is the default on bare :root. A layered look guards its dark set
  // too, or a look with only dark values would paint over the house look's light ones.
  const dark =
    scope === ''
      ? [`:root {\n  color-scheme: dark;\n${declarations(look.dark, '  ')}\n}`]
      : [
          `@media (prefers-color-scheme: dark) {\n  :root${scope}:not([data-theme="light"]) {\n${declarations(look.dark, '    ')}\n  }\n}`,
          `:root${scope}[data-theme="dark"] {\n${declarations(look.dark, '  ')}\n}`,
        ];
  return [
    ...dark,
    `@media (prefers-color-scheme: light) {\n  :root${scope}:not([data-theme="dark"]) {\n    color-scheme: light;\n${light}\n  }\n}`,
    `:root${scope}[data-theme="light"] {\n  color-scheme: light;\n${lightFlat}\n}`,
  ].join('\n\n');
}

const STYLE_ID = 'bezier-look';

/**
 * Puts a look over `native`, or takes it off with `null`. The look's values are checked again here,
 * so a look that passed review but was changed on disk still cannot inject anything.
 */
export function applyLook(doc: Document, look: Look | null): string[] {
  doc.getElementById(STYLE_ID)?.remove();
  delete doc.documentElement.dataset.look;
  if (look === null || look.id === NATIVE.id) return [];
  const dark = checkLook(look.dark);
  const light = checkLook(look.light);
  const style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = lookCss({ ...look, dark: dark.tokens, light: light.tokens }, '[data-look]');
  doc.head.append(style);
  doc.documentElement.dataset.look = look.id;
  return [...dark.refused, ...light.refused];
}
