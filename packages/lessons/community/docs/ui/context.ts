/**
 * What the docs UI needs from the host app: built-in articles, key bindings from the active keymap,
 * and opening external links.
 */

import { createContext, useContext } from 'react';
import type { DocArticle } from '../format/article.js';

/** A command of the app, found by the ⌘K search beside the articles. */
export interface DocsCommand {
  id: string;
  label: string;
  /** What it acts on, when it is an action of something picked: "Body 1". */
  scope?: string | undefined;
  shortcut?: string | undefined;
  /** Why it cannot be run now; it is listed grey. */
  disabled?: string | undefined;
  run: () => void;
}

export interface DocsHost {
  /** Built-in articles. */
  articles: readonly DocArticle[];
  /** An action's keys as keycap labels, or null if unbound. */
  keyOf: (action: string) => readonly string[] | null;
  /** Actions with user-facing labels, for the editor's key picker. */
  actions?: readonly { id: string; label: string }[];
  openLink: (url: string) => void;
  /** The app's commands matching what was typed, shown above the articles in the ⌘K search. */
  commands?: (terms: readonly string[]) => readonly DocsCommand[];
  /**
   * Places a floating wiki window by the app's floating-window rules: clear of its controls, and
   * snapped to them or an edge when `snap`. Without it windows are only kept on screen.
   */
  place?: (
    rect: { x: number; y: number; width: number; height: number },
    self: Element | null,
    snap: boolean,
  ) => { x: number; y: number; width: number; height: number };
}

const fallback: DocsHost = { articles: [], keyOf: () => null, openLink: () => {} };

export const DocsContext = createContext<DocsHost>(fallback);
export const useDocsHost = (): DocsHost => useContext(DocsContext);
