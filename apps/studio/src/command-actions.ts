/**
 * The rail's commands as the app's actions (`@bezier/ui/system` actions), with the same names, keys
 * and reasons for being grey as on the rail. The ⌘K search reads them (StudioWiki.tsx), so a
 * command found by typing is the one the rail would start.
 */

import {
  type CategoryId,
  leftRailFor,
  type RailGroup,
  type RailItem,
  shortcutLabel,
} from '@bezier/ui';
import { type Action, registerActions } from '@bezier/ui/system';
import { useEffect, useRef } from 'react';

/** The flyouts searched when no tool is open: every modelling command. */
const CATEGORIES: readonly CategoryId[] = ['insert', 'construct', 'transform', 'tools', 'parts'];

function flat(groups: readonly RailGroup[]): RailItem[] {
  return groups.flatMap((group) => group.items.flatMap((item) => [item, ...(item.flyout ?? [])]));
}

/** What is on the rail now and, outside a sketch, every tool's commands. */
export function railActions(rail: readonly RailGroup[], run: (id: string) => void): Action[] {
  // A sketch's rail starts with Finish Sketch; there only the sketch's commands make sense.
  const sketching = rail.some((group) => group.items.some((item) => item.id === 'exit'));
  const all = sketching
    ? flat(rail)
    : [...flat(rail), ...CATEGORIES.flatMap((category) => flat(leftRailFor(category)))];
  const seen = new Set<string>();
  return all.flatMap((item) => {
    // A tool's own button only opens its flyout, whose commands are listed themselves.
    if (seen.has(item.id) || (item.flyout?.length ?? 0) > 0) return [];
    seen.add(item.id);
    return [
      {
        id: item.id,
        label: item.label,
        group: 'edit' as const,
        ...(item.shortcut === undefined ? {} : { shortcut: shortcutLabel(item.shortcut) }),
        ...(item.disabled === true
          ? { disabled: item.disabledReason ?? 'Not available now.' }
          : {}),
        ...(item.detail === undefined ? {} : { keywords: item.detail }),
        run: () => run(item.id),
      },
    ];
  });
}

/** Registers the rail's commands while the editor is shown. */
export function useRailActions(
  rail: readonly RailGroup[],
  run: (id: string) => void,
  active: boolean,
) {
  const latest = useRef({ rail, run });
  latest.current = { rail, run };
  useEffect(() => {
    if (!active) return;
    return registerActions('app', () => railActions(latest.current.rail, latest.current.run));
  }, [active]);
}
