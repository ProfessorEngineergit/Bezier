/**
 * The app-wide wiki, given what only the app knows: its articles, the active keymap and its
 * actions, and how to open external links. Mounted at the root so ⌘K works everywhere and a
 * collapsed article stays over an open project.
 */

import { type DocsCommand, type DocsHost, useChannel, WikiRoot } from '@bezier/lessons';
import { activeKeymap, KEY_ACTIONS, shortcutCaps } from '@bezier/ui';
import { type Action, actionsFor, matches } from '@bezier/ui/system';
import { type ReactNode, useMemo } from 'react';
import { live } from './automation/live.js';
import { placeOnScreen } from './floating-place.js';
import { articlesFor } from './help/index.js';
import type { BodyTarget } from './items-actions.js';
import { openExternal } from './open-external.js';
import { bodiesPicked } from './use-bodies.js';

/**
 * The commands ⌘K finds: what the picked bodies offer (registered while Items is drawn), then the
 * rail's (command-actions.ts). An action that only opens a submenu has nothing to run from here.
 */
function commands(terms: readonly string[]): DocsCommand[] {
  const query = terms.join(' ');
  const picked = bodiesPicked(live.view?.bodies ?? [], live.selected).flatMap((body) => {
    const target: BodyTarget = {
      key: body.key,
      label: body.label,
      hidden: body.hidden,
      folder: undefined,
    };
    return actionsFor('body', target).map((action) => ({ action, scope: body.label }));
  });
  const app = actionsFor('app', null).map((action) => ({ action, scope: undefined }));
  return [...picked, ...app]
    .filter(({ action }) => action.items === undefined && matches(action, query))
    .map(({ action, scope }: { action: Action; scope: string | undefined }) => ({
      id: action.id,
      label: action.label,
      scope,
      shortcut: action.shortcut,
      disabled: action.disabled,
      run: action.run,
    }));
}

export function StudioWiki({ children }: { children: ReactNode }) {
  const channel = useChannel();
  const host = useMemo<DocsHost>(
    () => ({
      articles: articlesFor(channel),
      // Read when an article renders, since the user may have rebound keys.
      keyOf: (action) => {
        const shortcut = activeKeymap().get(action);
        return shortcut === undefined || shortcut === '' ? null : shortcutCaps(shortcut);
      },
      actions: KEY_ACTIONS.map((action) => ({
        id: action.id,
        label: `${action.label} (${action.group})`,
      })),
      openLink: openExternal,
      commands,
      // The wiki's windows follow the app's floating panel placement rules.
      place: placeOnScreen,
    }),
    [channel],
  );
  return <WikiRoot host={host}>{children}</WikiRoot>;
}
