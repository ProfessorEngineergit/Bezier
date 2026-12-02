/**
 * One stack for everything that floats or holds the keyboard: menus, dialogs, tools and panels.
 *
 * Escape closes the topmost layer and nothing else: a menu before the dialog under it, a dialog
 * before the tool, a tool before a panel. The window listens in the capture phase, so a layer's
 * Escape is never also seen by the page (which would finish a sketch or leave full screen). In a
 * text field the field goes first (it puts its value back); only an Escape it leaves alone closes
 * the layer.
 * The stack lives in the module, not in React, so the app, Nib's island and the report window, each
 * in its own React root, share it.
 *
 * A layer can belong to a screen (the library, a project, Settings): when the screen changes, its
 * dialogs close with it, so nothing follows the person out of the place it was opened in.
 */

import { useEffect, useRef } from 'react';

export type LayerKind = 'menu' | 'dialog' | 'tool' | 'panel';

/** Higher closes first. */
const RANK: Readonly<Record<LayerKind, number>> = { menu: 4, dialog: 3, tool: 2, panel: 1 };

interface Layer {
  id: number;
  kind: LayerKind;
  /** Closes the layer. Returns false when it chose to stay (a tool with half a shape still drawn). */
  close: () => boolean | undefined;
  screen: string | undefined;
  order: number;
}

let layers: Layer[] = [];
let counter = 0;
/**
 * Whether the page has something of its own that Escape should reach before a panel: a tool in use,
 * a shape half drawn, an overlay not yet on this stack. Set by the app (`setToolActive`).
 */
let toolActive: () => boolean = () => false;
let currentScreen: string | undefined;
let listening = false;

function topmost(): Layer | undefined {
  let best: Layer | undefined;
  for (const layer of layers) {
    if (
      best === undefined ||
      RANK[layer.kind] > RANK[best.kind] ||
      (RANK[layer.kind] === RANK[best.kind] && layer.order > best.order)
    ) {
      best = layer;
    }
  }
  return best;
}

/** A text field keeps its own Escape (put the value back, leave the field) before any layer. */
function editable(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (target instanceof HTMLInputElement) {
    return !['checkbox', 'radio', 'button', 'submit', 'range', 'color', 'file'].includes(
      target.type,
    );
  }
  return target.closest('textarea, select, [contenteditable="true"]') !== null;
}

function take(event: KeyboardEvent) {
  const top = topmost();
  if (top === undefined) return;
  // A panel waits while the page's own tool still takes Escape; the page's handler gets it.
  if (top.kind === 'panel' && toolActive()) return;
  event.preventDefault();
  event.stopPropagation();
  top.close();
}

/** Before the page: Escape outside a text field goes to the topmost layer. */
function onKeyCapture(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return;
  if (editable(event.target)) return;
  take(event);
}

/** After the page: Escape in a text field that the field did not use closes the topmost layer. */
function onKeyBubble(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return;
  if (!editable(event.target)) return;
  take(event);
}

function listen() {
  if (listening || typeof window === 'undefined') return;
  window.addEventListener('keydown', onKeyCapture, true);
  window.addEventListener('keydown', onKeyBubble);
  listening = true;
}

/** Adds a layer; returns the function that removes it. */
export function pushLayer(
  kind: LayerKind,
  close: () => boolean | undefined,
  screen?: string,
): () => void {
  listen();
  const layer: Layer = { id: ++counter, kind, close, screen, order: counter };
  layers.push(layer);
  return () => {
    layers = layers.filter((l) => l.id !== layer.id);
  };
}

/** Whether a layer of this kind or above is open: what a page's own Escape should leave alone. */
export function hasLayerAbove(kind: LayerKind): boolean {
  return layers.some((layer) => RANK[layer.kind] >= RANK[kind]);
}

/** The kinds open now, topmost first. For tests and for the report. */
export function openLayers(): LayerKind[] {
  return [...layers]
    .sort((a, b) => RANK[b.kind] - RANK[a.kind] || b.order - a.order)
    .map((layer) => layer.kind);
}

/**
 * Says which screen is showing. Layers that belong to another screen close: a dialog opened over a
 * project does not follow the person into the library.
 */
export function setScreen(screen: string): void {
  if (screen === currentScreen) return;
  currentScreen = screen;
  for (const layer of [...layers]) {
    if (layer.screen !== undefined && layer.screen !== screen) layer.close();
  }
}

export function screenNow(): string | undefined {
  return currentScreen;
}

/**
 * Holds a layer while `open` is true. `onClose` is read fresh on every Escape, so it may change
 * between renders. Pass `screen: true` to tie the layer to the screen it was opened on.
 */
export function useLayer(
  kind: LayerKind,
  open: boolean,
  onClose: () => boolean | undefined,
  options: { screen?: boolean } = {},
): void {
  const latest = useRef(onClose);
  latest.current = onClose;
  const tied = options.screen === true;
  useEffect(() => {
    if (!open) return;
    return pushLayer(kind, () => latest.current(), tied ? currentScreen : undefined);
  }, [kind, open, tied]);
}

/**
 * Tells the stack whether the page's own tool takes Escape now. Until every tool is a layer of its
 * own, this keeps the order: a tool, then a panel.
 */
export function setToolActive(check: () => boolean): void {
  toolActive = check;
}

/** For tests: forget every layer. */
export function resetLayers(): void {
  layers = [];
  toolActive = () => false;
}

/** For tests: what Escape would close now, or null when it is left to the page. */
export function escapeTarget(): LayerKind | null {
  const top = topmost();
  if (top === undefined) return null;
  if (top.kind === 'panel' && toolActive()) return null;
  return top.kind;
}
