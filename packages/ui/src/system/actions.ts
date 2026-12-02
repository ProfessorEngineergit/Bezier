/**
 * What can be done with a thing, declared once per kind of thing and read everywhere: its
 * right-click menu, its row's "…", the menu on the model, and the command search. A body's
 * Duplicate is written here once, and every place that offers it offers the same words, key and
 * reason when it cannot be done.
 *
 * Providers are registered by the app (and by plugins through the host) per kind: `body`,
 * `sketch`, `step`, `folder`, `sheet`, `project`, and `app` for commands that need no target.
 */

import type { MenuGroup, MenuItem } from './parts/Menu.js';

export interface Action {
  id: string;
  label: string;
  /** Where it goes in a menu: open, edit, arrange, file, delete. Delete always comes last. */
  group: 'open' | 'edit' | 'arrange' | 'view' | 'file' | 'delete';
  icon?: unknown;
  shortcut?: string;
  /** Why it cannot be done now; the action is still listed, grey, with this as its tooltip. */
  disabled?: string | undefined;
  danger?: boolean;
  /** Words the command search also finds it by. */
  keywords?: string;
  /** A submenu instead of running (Move to folder ▸). The command search leaves these out. */
  items?: readonly MenuGroup[];
  run: () => void;
}

export type ActionProvider<T> = (target: T) => readonly Action[];

const providers = new Map<string, ActionProvider<unknown>[]>();

/** Adds actions for a kind of thing; returns the function that takes them away again. */
export function registerActions<T>(kind: string, provider: ActionProvider<T>): () => void {
  const list = providers.get(kind) ?? [];
  list.push(provider as ActionProvider<unknown>);
  providers.set(kind, list);
  return () => {
    const now = providers.get(kind) ?? [];
    providers.set(
      kind,
      now.filter((p) => p !== provider),
    );
  };
}

export function actionsFor<T>(kind: string, target: T): Action[] {
  return (providers.get(kind) ?? []).flatMap((provider) => provider(target));
}

const ORDER: readonly Action['group'][] = ['open', 'edit', 'arrange', 'view', 'file', 'delete'];

/** The menu for a thing: groups in a fixed order, delete last and red. */
export function menuFor<T>(kind: string, target: T): MenuGroup[] {
  const actions = actionsFor(kind, target);
  return ORDER.map((group) => ({
    items: actions
      .filter((a) => a.group === group)
      .map<MenuItem>((a) => ({
        id: a.id,
        label: a.label,
        icon: a.icon as MenuItem['icon'],
        shortcut: a.shortcut,
        disabled: a.disabled,
        danger: a.danger ?? a.group === 'delete',
        run: a.run,
        items: a.items,
      })),
  })).filter((group) => group.items.length > 0);
}

/**
 * Whether an action matches what was typed: every word of the query starts a word of the label or
 * its keywords, in any order. "exp stl" finds "Export as STL".
 */
export function matches(action: Pick<Action, 'label' | 'keywords'>, query: string): boolean {
  const words = `${action.label} ${action.keywords ?? ''}`.toLowerCase().split(/[\s/,.()-]+/);
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((q) => words.some((w) => w.startsWith(q)));
}

/** For tests: forget every provider. */
export function resetActions(): void {
  providers.clear();
}
