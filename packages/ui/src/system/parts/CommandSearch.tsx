/**
 * The command search (⌘K): every command of the app, and what can be done with what is selected,
 * found by typing. It reads the same actions as the menus (`actions.ts`), so a command has one name
 * and one key everywhere. Arrows move, Enter runs, Escape closes (`layers.ts`).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { SearchIcon } from '../../icons/Icons.js';
import { type Action, actionsFor, matches } from '../actions.js';
import { useLayer } from '../layers.js';
import { SearchField } from './Controls.js';
import { List, Row } from './List.js';
import { ScrollArea } from './ScrollArea.js';

export interface SearchContext {
  kind: string;
  target: unknown;
  /** Shown before each of its actions: "Body 1". */
  name: string;
}

const MAX = 60;

export function CommandSearch({
  onClose,
  context = [],
}: {
  onClose: () => void;
  /** What is selected: its actions come first. */
  context?: readonly SearchContext[];
}) {
  const [query, setQuery] = useState('');
  const [at, setAt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  useLayer('dialog', true, () => {
    onClose();
    return true;
  });
  useEffect(() => input.current?.focus(), []);

  const all = useMemo(() => {
    const own = context.flatMap((c) =>
      actionsFor(c.kind, c.target).map((a) => ({ ...a, label: `${a.label}`, scope: c.name })),
    );
    const app = actionsFor('app', null).map((a) => ({
      ...a,
      scope: undefined as string | undefined,
    }));
    // An action that only opens a submenu has nothing to run from a search.
    return [...own, ...app].filter((a) => a.items === undefined);
  }, [context]);
  const found = all.filter((a) => matches(a, query)).slice(0, MAX);
  const chosen = found[Math.min(at, found.length - 1)];

  const run = (action: Action | undefined) => {
    if (action === undefined || action.disabled !== undefined) return;
    onClose();
    action.run();
  };

  return createPortal(
    <div className="bz-dialog-layer bz-dialog-layer--top">
      <button
        aria-label="Close"
        className="bz-scrim"
        onClick={onClose}
        tabIndex={-1}
        type="button"
      />
      <section aria-label="Search commands" className="bz-panel bz-command-search" role="dialog">
        <div className="bz-command-search__field">
          <SearchField
            icon={<SearchIcon />}
            inputRef={input}
            label="Search commands"
            onChange={(value) => {
              setQuery(value);
              setAt(0);
            }}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault();
                const step = event.key === 'ArrowDown' ? 1 : -1;
                setAt((n) => Math.min(Math.max(0, n + step), Math.max(0, found.length - 1)));
              }
              if (event.key === 'Enter') run(chosen);
            }}
            placeholder="Search commands and what is selected"
            value={query}
          />
        </div>
        <ScrollArea>
          <List label="Commands">
            {found.length === 0 && <div className="bz-group">Nothing found for “{query}”.</div>}
            {found.map((action, index) => (
              <Row
                data-tip={action.disabled}
                dim={action.disabled !== undefined}
                key={`${action.scope ?? 'app'}:${action.id}`}
                name={
                  action.scope === undefined ? action.label : `${action.label} · ${action.scope}`
                }
                onClick={() => run(action)}
                onPointerMove={() => setAt(index)}
                selected={action === chosen}
                trail={action.shortcut === undefined ? undefined : <span>{action.shortcut}</span>}
              />
            ))}
          </List>
        </ScrollArea>
      </section>
    </div>,
    document.body,
  );
}
