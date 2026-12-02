/**
 * The sizes of the interface, computed once for every density and interface scale.
 *
 * Nothing scales on its own: rows, bands, fields, icons, radii, the rail and text all come from the
 * same base, and every value is a whole pixel (no CSS `round()`, which older WebKitGTK lacks). The
 * grid follows the panel pattern: an 8 px inset from panel to band, a band radius that is the panel
 * radius minus that inset, one icon column, one text column, one trailing column.
 *
 * `sizeCss()` writes these as custom properties for each combination; `generate.ts` puts them into
 * `tokens.generated.css`. Components read only `--grid-*`, `--text-size*` and the rail tokens, never
 * a literal size.
 */

export type Density = 'comfortable' | 'compact';
export type Scale = 'small' | 'default' | 'large';

export const DENSITIES: readonly Density[] = ['comfortable', 'compact'];
export const SCALES: readonly Scale[] = ['small', 'default', 'large'];

/** Text sizes per interface scale. Everything else scales by `text / 12`. */
const TEXT: Readonly<Record<Scale, { text: number; sm: number; badge: number; rail: number }>> = {
  small: { text: 11, sm: 10, badge: 9, rail: 11 },
  default: { text: 12, sm: 11, badge: 10, rail: 12 },
  large: { text: 15, sm: 14, badge: 12, rail: 15 },
};

/** The grid at the default scale. Heights are even so a centred 16 px icon sits on whole pixels. */
const GRID: Readonly<Record<Density, GridBase>> = {
  comfortable: {
    inset: 8,
    pad: 8,
    gap: 8,
    icon: 16,
    indent: 24,
    row: 28,
    field: 32,
    control: 32,
    pill: 32,
    panelRadius: 16,
    railItem: 32,
    menuRow: 28,
    legacyPad: 10,
    legacyPadLg: 16,
  },
  compact: {
    inset: 6,
    pad: 6,
    gap: 6,
    icon: 16,
    indent: 20,
    row: 24,
    field: 28,
    control: 28,
    pill: 28,
    panelRadius: 14,
    railItem: 28,
    menuRow: 24,
    legacyPad: 7,
    legacyPadLg: 12,
  },
};

interface GridBase {
  /** Panel edge to band or field. */
  inset: number;
  /** Band edge to its first and last column. */
  pad: number;
  /** Icon column to text column. */
  gap: number;
  icon: number;
  /** One tree level. */
  indent: number;
  row: number;
  field: number;
  /** Button height. */
  control: number;
  /** Floating bars and hint pills on the canvas. */
  pill: number;
  panelRadius: number;
  railItem: number;
  menuRow: number;
  /** The older `--pad` and `--pad-lg`, kept until every file uses the grid. */
  legacyPad: number;
  legacyPadLg: number;
}

/** Docked side panels at the default scale, measured at 262 px; they grow with the text. */
const PANEL_WIDTH = 262;

/** Sizes that never scale: hairlines, the row gap, the scrollbar, fades. */
const FIXED = {
  rowGap: 2,
  scrollbar: 3,
  fadeTop: 10,
  fadeBottom: 44,
  railGap: 3,
  railBandPad: 3,
};

/** Sizes by custom property name without the dashes. */
export type Sizes = ReturnType<typeof sizes>;

const even = (value: number) => Math.round(value / 2) * 2;
const whole = (value: number) => Math.round(value);

/** Every size for one density and scale, in px, by custom property name without the dashes. */
export function sizes(density: Density, scale: Scale) {
  const g = GRID[density];
  const t = TEXT[scale];
  const f = t.text / 12;
  const row = even(g.row * f);
  const railItem = even(g.railItem * f);
  const inset = whole(g.inset * f);
  const panelRadius = whole(g.panelRadius * f);
  const icon = even(g.icon * f);
  const gap = whole(g.gap * f);
  return {
    'grid-inset': inset,
    'grid-pad': whole(g.pad * f),
    'grid-gap': gap,
    'grid-icon': icon,
    'grid-text-column': icon + gap,
    'grid-indent': whole(g.indent * f),
    'grid-row': row,
    'grid-row-gap': FIXED.rowGap,
    'grid-field': even(g.field * f),
    'grid-control': even(g.control * f),
    'grid-pill': even(g.pill * f),
    'grid-menu-row': even(g.menuRow * f),
    'grid-panel-radius': panelRadius,
    'panel-width': whole(PANEL_WIDTH * f),
    'grid-band-radius': panelRadius - inset,
    'grid-scrollbar': FIXED.scrollbar,
    'grid-fade-top': FIXED.fadeTop,
    'grid-fade-bottom': FIXED.fadeBottom,
    'text-size': t.text,
    'text-size-sm': t.sm,
    'text-size-badge': t.badge,
    'text-size-rail': t.rail,
    'text-size-rail-detail': t.badge,
    'rail-item-height': railItem,
    'rail-gap': FIXED.railGap,
    'rail-band-pad': FIXED.railBandPad,
    'rail-pitch': railItem + FIXED.railGap,
    'rail-column': railItem + 4 * FIXED.railBandPad,
    pad: whole(g.legacyPad * f),
    'pad-lg': whole(g.legacyPadLg * f),
  } satisfies Record<string, number>;
}

/** The selector for one combination. The defaults hold when the attribute is missing. */
function selector(density: Density, scale: Scale): string {
  const d = density === 'compact' ? '[data-density="compact"]' : ':not([data-density="compact"])';
  const s =
    scale === 'default'
      ? ':not([data-interface-scale="small"]):not([data-interface-scale="large"])'
      : `[data-interface-scale="${scale}"]`;
  return `:root${d}${s}`;
}

function block(selectorText: string, values: Record<string, number>): string {
  const lines = Object.entries(values).map(([name, px]) => `  --${name}: ${String(px)}px;`);
  return `${selectorText} {\n${lines.join('\n')}\n}`;
}

/** Below this window height the left rail's sixteen sketch rows would reach the bottom zone. */
export const SHORT_WINDOW = 820;

/** The left rail in a short window takes the compact rail rows, at the same interface scale. */
function shortRail(scale: Scale): Record<string, number> {
  const compact = sizes('compact', scale);
  return {
    'rail-item-height': compact['rail-item-height'],
    'rail-pitch': compact['rail-pitch'],
    'rail-column': compact['rail-column'],
  };
}

/** Custom properties for every density and scale. */
export function sizeCss(): string {
  const out = [block(':root', sizes('comfortable', 'default'))];
  for (const density of DENSITIES) {
    for (const scale of SCALES) out.push(block(selector(density, scale), sizes(density, scale)));
  }
  // Height, pitch and column switch together, so a flyout that moves in rows stays on them.
  const short = SCALES.map((scale) =>
    block(`  ${selector('comfortable', scale)} .rail--left`, shortRail(scale)).replace(
      /\n/g,
      '\n  ',
    ),
  );
  out.push(`@media (max-height: ${String(SHORT_WINDOW)}px) {\n${short.join('\n\n')}\n}`);
  return out.join('\n\n');
}
