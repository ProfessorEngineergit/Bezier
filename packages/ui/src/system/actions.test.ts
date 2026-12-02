import { afterEach, describe, expect, it } from 'vitest';
import { actionsFor, matches, menuFor, registerActions, resetActions } from './actions.js';

afterEach(resetActions);

const noop = () => {};

describe('actions', () => {
  it('are listed per kind, from every provider, and can be taken away', () => {
    const off = registerActions<{ name: string }>('body', (body) => [
      { id: 'rename', label: `Rename ${body.name}`, group: 'edit', run: noop },
    ]);
    registerActions('body', () => [{ id: 'delete', label: 'Delete', group: 'delete', run: noop }]);
    expect(actionsFor('body', { name: 'Lid' }).map((a) => a.label)).toEqual([
      'Rename Lid',
      'Delete',
    ]);
    off();
    expect(actionsFor('body', { name: 'Lid' }).map((a) => a.id)).toEqual(['delete']);
    expect(actionsFor('sketch', {})).toEqual([]);
  });

  it('make a menu in a fixed order with delete last and red', () => {
    registerActions('body', () => [
      { id: 'delete', label: 'Delete', group: 'delete', run: noop },
      { id: 'export', label: 'Export…', group: 'file', run: noop },
      { id: 'duplicate', label: 'Duplicate', group: 'edit', shortcut: '⌘D', run: noop },
      {
        id: 'hide',
        label: 'Hide',
        group: 'view',
        disabled: 'It is the only body shown.',
        run: noop,
      },
    ]);
    const menu = menuFor('body', {});
    expect(menu.map((g) => g.items.map((i) => i.id))).toEqual([
      ['duplicate'],
      ['hide'],
      ['export'],
      ['delete'],
    ]);
    expect(menu.at(-1)?.items[0]?.danger).toBe(true);
    expect(menu[1]?.items[0]?.disabled).toBe('It is the only body shown.');
  });

  it('match every typed word to the start of a word, in any order', () => {
    const exportStl = { label: 'Export as STL', keywords: 'mesh print' };
    expect(matches(exportStl, 'exp stl')).toBe(true);
    expect(matches(exportStl, 'stl export')).toBe(true);
    expect(matches(exportStl, 'print')).toBe(true);
    expect(matches(exportStl, 'xport')).toBe(false);
    expect(matches(exportStl, '')).toBe(true);
  });
});
