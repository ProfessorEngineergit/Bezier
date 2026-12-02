/**
 * One stack for everything that floats or holds the keyboard: menus, dialogs, tools and panels.
 *
 * Escape closes the topmost layer and nothing else: a menu before the dialog under it, a dialog
 * before the tool, a tool before a panel. One listener on the window, in the capture phase, so a
 * layer's Escape is never also seen by the page (which would finish a sketch or leave full screen).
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

function onKey(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.defaultPrevented) return;
  // An input method composing text owns its Escape.
  if (event.isComposing) return;
  const top = topmost();
  if (top === undefined) return;
  event.preventDefault();
  event.stopPropagation();
  top.close();
}

function listen() {
  if (listening || typeof window === 'undefined') return;
  window.addEventListener('keydown', onKey, true);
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

/** For tests: forget every layer. */
export function resetLayers(): void {
  layers = [];
}
