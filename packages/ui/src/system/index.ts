/**
 * The Bezier design system: sizes for every density and scale, looks, and (as they land) the parts
 * every panel, menu and plugin is built from. `docs/design-system.md` explains how to use it.
 */

export {
  type Action,
  type ActionProvider,
  actionsFor,
  matches,
  menuFor,
  registerActions,
  resetActions,
} from './actions.js';
export { GENERATED_HEADER, systemCss } from './generate.js';
export {
  escapeTarget,
  hasLayerAbove,
  type LayerKind,
  openLayers,
  pushLayer,
  screenNow,
  setScreen,
  setToolActive,
  useLayer,
} from './layers.js';
export { inSafeTriangle, placeMenu, placeSubmenu, type Rect } from './logic/place.js';
export { type RowDrag, watchRowDrag } from './logic/row-drag.js';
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
export { CommandSearch, type SearchContext } from './parts/CommandSearch.js';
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
export { Menu, type MenuGroup, type MenuItem, type MenuProps, useMenu } from './parts/Menu.js';
export { NumberField, type NumberFieldProps } from './parts/NumberField.js';
export {
  BottomBar,
  Dialog,
  Dropdown,
  type DropdownOption,
  HintPill,
  useBottomBar,
} from './parts/Overlays.js';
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
export { installTooltips } from './tooltip.js';
