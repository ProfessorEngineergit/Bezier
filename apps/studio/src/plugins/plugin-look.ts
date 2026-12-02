/**
 * The look as a plugin frame sees it. A frame cannot read the app's style sheets, so it is handed
 * every token with its current value and the design system's `bz-*` classes as text; a plugin panel
 * built from those classes is drawn like the app's own and follows a theme, density or look change.
 */

import overlays from '@bezier/ui/system/overlays.css?raw';
import generated from '@bezier/ui/system/tokens.generated.css?raw';
import system from '@bezier/ui/system.css?raw';
import fixed from '@bezier/ui/tokens.css?raw';

/** Every token the app defines, by name. Parsed once from the sheets that define them. */
const NAMES = [
  ...new Set([...`${generated}\n${fixed}`.matchAll(/(--[a-z][a-z0-9-]*)\s*:/g)].map((m) => m[1])),
].filter((name): name is string => name !== undefined);

/** The classes, without their imports: the frame gets both sheets inline. */
const CLASSES = `${system}\n${overlays}`.replace(/^@import[^;]*;\s*$/gm, '');

/** A value that cannot end its rule or its style element. */
const safe = (value: string) => value.replace(/[;{}<>]/g, '').trim();

export function lookTokens(root: HTMLElement = document.documentElement): Record<string, string> {
  const style = getComputedStyle(root);
  const out: Record<string, string> = {};
  for (const name of NAMES) {
    const value = safe(style.getPropertyValue(name));
    if (value !== '') out[name] = value;
  }
  return out;
}

export function frameCss(root: HTMLElement = document.documentElement): string {
  const theme =
    root.dataset.theme ?? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
  const dark = theme !== 'light';
  const values = Object.entries(lookTokens(root))
    .map(([name, value]) => `${name}: ${value};`)
    .join(' ');
  return `:root { color-scheme: ${dark ? 'dark' : 'light'}; ${values} }\n${CLASSES}`;
}

/** Calls `listener` when the theme, density, scale or look changes. */
export function onLook(listener: () => void, root: HTMLElement = document.documentElement) {
  let frame = 0;
  // Several attributes change together when a preference is set; one update is enough.
  const soon = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(listener);
  };
  const watch = new MutationObserver(soon);
  watch.observe(root, {
    attributes: true,
    attributeFilter: ['data-theme', 'data-density', 'data-interface-scale', 'data-look', 'style'],
  });
  const look = new MutationObserver(soon);
  look.observe(document.head, {
    childList: true,
    subtree: true,
    characterData: true,
  });
  const scheme = matchMedia('(prefers-color-scheme: dark)');
  scheme.addEventListener('change', soon);
  return () => {
    cancelAnimationFrame(frame);
    watch.disconnect();
    look.disconnect();
    scheme.removeEventListener('change', soon);
  };
}
