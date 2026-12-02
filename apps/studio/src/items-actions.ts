/**
 * What can be done with a body, a sketch, a folder or a reference in the Items panel, declared once
 * for the design system's actions registry. The row's right-click, its "…" and the command search
 * all read these, so each action has one name, one key and one reason when it cannot be done.
 */

import { shortcutLabel } from '@bezier/ui';
import type { Action, MenuGroup } from '@bezier/ui/system';

export interface BodyTarget {
  key: string;
  label: string;
  hidden: boolean;
  folder: string | undefined;
}

export interface BodyHandlers {
  rename: (key: string) => void;
  setVisible: (keys: readonly string[], visible: boolean) => void;
  isolate?: ((key: string) => void) | undefined;
  /** Files the body in a folder; an empty name takes it out of its folder. */
  file?: ((key: string, folder: string) => void) | undefined;
  /** Puts it in a new folder and starts naming the folder. */
  newFolder?: ((keys: readonly string[]) => void) | undefined;
  exportBody?: ((key: string) => void) | undefined;
  duplicate?: ((key: string) => void) | undefined;
  remove: (key: string) => void;
}

export function bodyActions(
  body: BodyTarget,
  folders: readonly string[],
  on: BodyHandlers,
): Action[] {
  const actions: Action[] = [
    {
      id: 'rename',
      label: 'Rename',
      group: 'edit',
      shortcut: 'F2',
      run: () => on.rename(body.key),
    },
    {
      id: 'visible',
      label: body.hidden ? 'Show' : 'Hide',
      group: 'view',
      run: () => on.setVisible([body.key], body.hidden),
    },
  ];
  if (on.isolate !== undefined) {
    const isolate = on.isolate;
    actions.push({
      id: 'isolate',
      label: 'Isolate',
      group: 'view',
      keywords: 'only show solo alt eye',
      run: () => isolate(body.key),
    });
  }
  if (on.duplicate !== undefined) {
    const duplicate = on.duplicate;
    actions.push({
      id: 'duplicate',
      label: 'Duplicate',
      group: 'edit',
      shortcut: shortcutLabel('Cmd+D'),
      keywords: 'copy clone',
      run: () => duplicate(body.key),
    });
  }
  const submenu = folderSubmenu(body, folders, on);
  if (submenu.length > 0) {
    actions.push({
      id: 'move-to-folder',
      label: 'Move to folder',
      group: 'arrange',
      items: submenu,
      run: () => {},
    });
  }
  if (on.exportBody !== undefined) {
    const exportBody = on.exportBody;
    actions.push({
      id: 'export',
      label: 'Export…',
      group: 'file',
      keywords: 'step stl 3mf save',
      run: () => exportBody(body.key),
    });
  }
  actions.push({
    id: 'delete',
    label: 'Delete',
    group: 'delete',
    shortcut: '⌫',
    run: () => on.remove(body.key),
  });
  return actions;
}

/**
 * The submenu under "Move to folder": the existing folders, out of the folder, and a new one. It is
 * built here rather than in the registry, which holds flat actions.
 */
export function folderSubmenu(
  body: BodyTarget,
  folders: readonly string[],
  on: Pick<BodyHandlers, 'file' | 'newFolder'>,
): MenuGroup[] {
  const file = on.file;
  if (file === undefined) return [];
  const groups: MenuGroup[] = [];
  const others = folders.filter((name) => name !== body.folder);
  if (others.length > 0) {
    groups.push({
      items: others.map((name) => ({
        id: `folder:${name}`,
        label: name,
        run: () => file(body.key, name),
      })),
    });
  }
  const tail: MenuGroup['items'][number][] = [];
  if (on.newFolder !== undefined) {
    const newFolder = on.newFolder;
    tail.push({ id: 'new-folder', label: 'New folder', run: () => newFolder([body.key]) });
  }
  if (body.folder !== undefined) {
    tail.push({
      id: 'out-of-folder',
      label: `Out of ${body.folder}`,
      run: () => file(body.key, ''),
    });
  }
  if (tail.length > 0) groups.push({ items: tail });
  return groups;
}

export interface SketchTarget {
  id: string;
  name: string;
  hidden: boolean;
}

export function sketchActions(
  sketch: SketchTarget,
  on: {
    edit: (id: string) => void;
    rename: (id: string) => void;
    setHidden: (id: string, hidden: boolean) => void;
    remove: (id: string) => void;
  },
): Action[] {
  return [
    {
      id: 'edit',
      label: 'Edit sketch',
      group: 'open',
      shortcut: 'Double-click',
      run: () => on.edit(sketch.id),
    },
    {
      id: 'rename',
      label: 'Rename',
      group: 'edit',
      shortcut: 'F2',
      run: () => on.rename(sketch.id),
    },
    {
      id: 'visible',
      label: sketch.hidden ? 'Show' : 'Hide',
      group: 'view',
      run: () => on.setHidden(sketch.id, !sketch.hidden),
    },
    {
      id: 'delete',
      label: 'Delete',
      group: 'delete',
      shortcut: '⌫',
      run: () => on.remove(sketch.id),
    },
  ];
}

export interface FolderTarget {
  name: string;
  keys: readonly string[];
  allHidden: boolean;
  /** A folder made from an imported file, not by the person: it cannot be renamed or dissolved. */
  imported: boolean;
}

export function folderActions(
  folder: FolderTarget,
  on: {
    rename: (name: string) => void;
    setVisible: (keys: readonly string[], visible: boolean) => void;
    select: (keys: readonly string[]) => void;
    dissolve: (keys: readonly string[]) => void;
  },
): Action[] {
  const actions: Action[] = [
    { id: 'select', label: 'Select its bodies', group: 'open', run: () => on.select(folder.keys) },
  ];
  if (!folder.imported) {
    actions.push({
      id: 'rename',
      label: 'Rename',
      group: 'edit',
      shortcut: 'F2',
      run: () => on.rename(folder.name),
    });
  }
  actions.push({
    id: 'visible',
    label: folder.allHidden ? 'Show all' : 'Hide all',
    group: 'view',
    run: () => on.setVisible(folder.keys, folder.allHidden),
  });
  if (!folder.imported) {
    actions.push({
      id: 'dissolve',
      label: 'Remove folder',
      group: 'delete',
      keywords: 'ungroup',
      danger: false,
      run: () => on.dissolve(folder.keys),
    });
  }
  return actions;
}
