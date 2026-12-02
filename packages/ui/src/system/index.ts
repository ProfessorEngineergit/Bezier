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
  Button,
  type ButtonProps,
  Buttons,
  Fields,
  IconButton,
  type IconButtonProps,
  Key,
  SearchField,
  Segment,
  type SegmentProps,
  Setting,
  Switch,
  type SwitchProps,
  TextField,
  type TextFieldProps,
} from './parts/Controls.js';
export { Group, type GroupProps, List, type ListProps, Row, type RowProps } from './parts/List.js';
export { NumberField, type NumberFieldProps } from './parts/NumberField.js';
export { cx, Icon, Panel, type PanelProps } from './parts/Panel.js';
export { ScrollArea, thumbFor } from './parts/ScrollArea.js';
export {
  DENSITIES,
  type Density,
  SCALES,
  type Scale,
  SHORT_WINDOW,
  type Sizes,
  sizes,
} from './tokens.js';
