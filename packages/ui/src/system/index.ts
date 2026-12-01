/**
 * The Bezier design system: sizes for every density and scale, looks, and (as they land) the parts
 * every panel, menu and plugin is built from. `docs/design-system.md` explains how to use it.
 */

export { GENERATED_HEADER, systemCss } from './generate.js';
export {
  applyLook,
  checkLook,
  LOOK_KEYS,
  type Look,
  type LookKey,
  type LookTokens,
  lookCss,
  NATIVE,
  refusal,
} from './looks.js';
export {
  DENSITIES,
  type Density,
  SCALES,
  type Scale,
  SHORT_WINDOW,
  type Sizes,
  sizes,
} from './tokens.js';
