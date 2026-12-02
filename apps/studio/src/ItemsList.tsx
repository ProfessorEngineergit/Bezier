/**
 * The Items panel's list on the design system: one grid for search, groups, folders and rows.
 *
 * - Search filters by name; a folder shows when one of its bodies matches. "/" in the list goes to
 *   the search; every other key stays the app's (M moves a body picked here).
 * - A row's right-click and "…" open the same menu, from the actions registry (`items-actions.ts`).
 * - A body dragged onto a folder is filed there; onto the Bodies heading, out of its folder.
 * - The eye shows on hover and selection, and stays on hidden rows. Alt-click on it isolates.
 * - Click selects, Shift-click selects the range between, Cmd/Ctrl-click one more. Double-click
 *   renames a body and opens a sketch for editing.
 */

/// <reference lib="dom" />

import type { BodySummary, FeatureId, FeatureRecord } from '@bezier/core';
import { EyeIcon, EyeOffIcon, FolderIcon, MeshIcon, MoreIcon, SearchIcon } from '@bezier/ui';
import {
  Group,
  IconButton,
  List,
  Menu,
  type MenuGroup,
  menuFor,
  Row,
  registerActions,
  ScrollArea,
  SearchField,
  useMenu,
  watchRowDrag,
} from '@bezier/ui/system';
import {
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';
import { BodyItemIcon, PictureItemIcon, SketchItemIcon } from './ItemIcons.js';
import type { ItemsFilter } from './ItemsPanel.js';
import { sketchBodyLabels } from './item-relations.js';
import {
  type BodyHandlers,
  type BodyTarget,
  bodyActions,
  type FolderTarget,
  folderActions,
  type SketchTarget,
  sketchActions,
} from './items-actions.js';
import { rangeBetween } from './items-range.js';

export interface ItemsListProps {
  filter: ItemsFilter;
  onFilter?: ((filter: ItemsFilter) => void) | undefined;
  features: readonly FeatureRecord[];
  bodies: readonly BodySummary[];
  selectedBodies: ReadonlySet<string>;
  selectedId: FeatureId | null;
  folders: Readonly<Record<string, string>>;
  onSelectBody: (key: string, additive: boolean) => void;
  onSelectBodies: (keys: readonly string[], additive: boolean) => void;
  onBodiesVisible: (keys: readonly string[], visible: boolean) => void;
  onIsolateBody?: ((key: string) => void) | undefined;
  onRenameBody: (key: string, name: string) => void;
  onRemoveBody: (key: string) => void;
  onBodyFolder?: ((key: string, folder: string) => void) | undefined;
  onExportBody?: ((key: string) => void) | undefined;
  onDuplicateBody?: ((key: string) => void) | undefined;
  onSelect: (id: FeatureId) => void;
  onRename: (id: FeatureId, name: string) => void;
  onDelete: (id: FeatureId) => void;
  onEditSketch: (id: FeatureId) => void;
  onToggleSuppressed: (id: FeatureId, suppressed: boolean) => void;
  /** The sketches currently drawn in the model. When omitted, every unsuppressed sketch is. */
  shownSketches?: ReadonlySet<string> | undefined;
  /** Counts up when the panel's New folder button is pressed: the selected bodies go into one. */
  newFolderSignal?: number;
}

interface Folder {
  id: string;
  name: string;
  imported: boolean;
  bodies: BodySummary[];
}

const FILTER_LABELS: Record<ItemsFilter, string> = {
  all: 'All items',
  bodies: 'Bodies',
  sketches: 'Sketches',
};

const PLACEHOLDER: Record<ItemsFilter, string> = {
  all: 'Find an item',
  bodies: 'Find a body',
  sketches: 'Find a sketch',
};

/** The folder a body belongs in: the person's, else the file it was imported from. */
export function foldersOf(
  bodies: readonly BodySummary[],
  features: readonly FeatureRecord[],
  userFolders: Readonly<Record<string, string>>,
): { folders: Folder[]; loose: BodySummary[] } {
  const byId = new Map<string, Folder>();
  const loose: BodySummary[] = [];
  for (const body of bodies) {
    const own = userFolders[body.key];
    const source = features.find((feature) => feature.id === body.key.split('#')[0]);
    const imported = source?.type === 'import-step' ? source : undefined;
    const id = own !== undefined ? `folder:${own}` : imported ? `import:${imported.id}` : null;
    if (id === null) {
      loose.push(body);
      continue;
    }
    const name = own ?? (imported?.name.replace(/^Import /, '') || 'Import');
    const folder = byId.get(id) ?? { id, name, imported: own === undefined, bodies: [] };
    folder.bodies.push(body);
    byId.set(id, folder);
  }
  const folders = [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
  return { folders, loose };
}

const matches = (name: string, query: string) =>
  query === '' || name.toLowerCase().includes(query.trim().toLowerCase());

/** The next free "Folder n". */
function freshFolderName(taken: readonly string[]): string {
  for (let n = 1; ; n++) {
    const name = `Folder ${String(n)}`;
    if (!taken.includes(name)) return name;
  }
}

export function ItemsList({
  filter,
  onFilter,
  features,
  bodies,
  selectedBodies,
  selectedId,
  folders: userFolders,
  onSelectBody,
  onSelectBodies,
  onBodiesVisible,
  onIsolateBody,
  onRenameBody,
  onRemoveBody,
  onBodyFolder,
  onExportBody,
  onDuplicateBody,
  onSelect,
  onRename,
  onDelete,
  onEditSketch,
  onToggleSuppressed,
  shownSketches,
  newFolderSignal = 0,
}: ItemsListProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [closedGroups, setClosedGroups] = useState<ReadonlySet<string>>(new Set());
  const [renaming, setRenaming] = useState<string | null>(null);
  /**
   * A folder being named before it exists: shown at once with its name field, filed only when the
   * name is kept, so nothing typed waits on the model and Escape leaves everything as it was.
   */
  const [pendingFolder, setPendingFolder] = useState<readonly string[] | null>(null);
  const [filterMenu, setFilterMenu] = useState<DOMRect | null>(null);
  const filterButton = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const anchor = useRef<string | null>(null);
  const menu = useMenu('Item');
  const { folders, loose } = foldersOf(bodies, features, userFolders);
  const userFolderNames = [...new Set(Object.values(userFolders))].sort();

  // Folder renames in place: the folder's bodies are filed under the new name.
  const renameFolder = (from: string, to: string) => {
    if (onBodyFolder === undefined || to === from) return;
    for (const [key, name] of Object.entries(userFolders)) if (name === from) onBodyFolder(key, to);
  };

  const bodyHandlers: BodyHandlers = {
    rename: (key) => setRenaming(`body:${key}`),
    setVisible: onBodiesVisible,
    isolate: onIsolateBody,
    file: onBodyFolder,
    newFolder: onBodyFolder === undefined ? undefined : (keys) => setPendingFolder(keys),
    exportBody: onExportBody,
    duplicate: onDuplicateBody,
    remove: onRemoveBody,
  };

  // The head's New folder: the selected bodies into a fresh folder, named on the spot.
  const lastSignal = useRef(newFolderSignal);
  // biome-ignore lint/correctness/useExhaustiveDependencies: reacts to the signal only
  useEffect(() => {
    if (newFolderSignal === lastSignal.current) return;
    lastSignal.current = newFolderSignal;
    if (selectedBodies.size > 0) bodyHandlers.newFolder?.([...selectedBodies]);
  }, [newFolderSignal]);

  // The actions every place reads: this row's menu, its "…", the command search.
  useEffect(() => {
    const offs = [
      registerActions<BodyTarget>('body', (body) =>
        bodyActions(body, userFolderNames, bodyHandlers),
      ),
      registerActions<SketchTarget>('sketch', (sketch) =>
        sketchActions(sketch, {
          edit: (id) => onEditSketch(id),
          rename: (id) => setRenaming(`feature:${id}`),
          setHidden: (id, hidden) => onToggleSuppressed(id, hidden),
          remove: (id) => onDelete(id),
        }),
      ),
      registerActions<FolderTarget>('folder', (folder) =>
        folderActions(folder, {
          rename: (name) => setRenaming(`folder:${name}`),
          setVisible: onBodiesVisible,
          select: (keys) => onSelectBodies(keys, false),
          dissolve: (keys) => {
            for (const key of keys) onBodyFolder?.(key, '');
          },
        }),
      ),
    ];
    return () => {
      for (const off of offs) off();
    };
  });

  const toggles = (event: ReactMouseEvent) => event.metaKey || event.ctrlKey;
  const order: string[] = [];

  const bodyTarget = (body: BodySummary): BodyTarget => ({
    key: body.key,
    label: body.label,
    hidden: body.hidden,
    folder: userFolders[body.key],
  });

  const openMenu = (event: ReactMouseEvent, groups: MenuGroup[]) => {
    event.preventDefault();
    event.stopPropagation();
    menu.open(event, groups);
  };

  const eye = (hidden: boolean, label: string, onClick: (event: ReactMouseEvent) => void) => (
    <IconButton
      label={`${hidden ? 'Show' : 'Hide'} ${label}`}
      onClick={(event) => {
        event.stopPropagation();
        onClick(event);
      }}
    >
      {hidden ? <EyeOffIcon /> : <EyeIcon />}
    </IconButton>
  );

  const more = (label: string, groups: () => MenuGroup[]) => (
    <IconButton label={`More for ${label}`} onClick={(event) => openMenu(event, groups())}>
      <MoreIcon />
    </IconButton>
  );

  // A body pressed and dragged onto a folder is filed there; onto the Bodies heading, out of its
  // folder (`watchRowDrag`: pointer events, the same in every engine and in the desktop app).
  const draggable = (body: BodySummary) =>
    onBodyFolder === undefined
      ? {}
      : {
          onPointerDown: (event: ReactMouseEvent & { nativeEvent: PointerEvent }) => {
            // Only the row being renamed keeps its press for the text field; a name being typed
            // elsewhere is kept by the field's blur, after this press.
            if (event.button !== 0 || renaming === `body:${body.key}`) return;
            watchRowDrag(event.nativeEvent, {
              label: body.label,
              accepts: (target) => target === 'group:bodies' || target.startsWith('folder:'),
              onDrop: (target) =>
                onBodyFolder(
                  body.key,
                  target === 'group:bodies' ? '' : target.slice('folder:'.length),
                ),
            });
          },
        };

  const bodyRow = (body: BodySummary, depth: number) => {
    const target = bodyTarget(body);
    const id = `body:${body.key}`;
    order.push(body.key);
    return (
      <Row
        actions={
          <>
            {more(body.label, () => menuFor('body', target))}
            {eye(body.hidden, body.label, (event) => {
              if (event.altKey && onIsolateBody !== undefined) onIsolateBody(body.key);
              else onBodiesVisible([body.key], body.hidden);
            })}
          </>
        }
        className="tree-row"
        data-hidden={body.hidden ? '' : undefined}
        data-kind="body"
        depth={depth}
        dim={body.hidden}
        icon={<BodyItemIcon />}
        key={id}
        name={body.label}
        onClick={(event) => {
          if (body.hidden) return;
          const range = event.shiftKey ? rangeBetween(order, anchor.current, body.key) : null;
          if (range !== null) {
            onSelectBodies(range, toggles(event));
            return;
          }
          anchor.current = body.key;
          onSelectBody(body.key, toggles(event));
        }}
        onContextMenu={(event) => openMenu(event, menuFor('body', target))}
        onDoubleClick={() => setRenaming(id)}
        onRename={(name) => {
          setRenaming(null);
          if (name !== null && name !== body.label) onRenameBody(body.key, name);
        }}
        renameValue={body.label}
        renaming={renaming === id}
        role="treeitem"
        selected={selectedBodies.has(body.key)}
        trail={
          body.hidden ? eye(true, body.label, () => onBodiesVisible([body.key], true)) : undefined
        }
        {...draggable(body)}
      />
    );
  };

  const featureRow = (feature: FeatureRecord, kind: 'mesh' | 'image' | 'sketch') => {
    const suppressed = feature.suppressed === true;
    // Built from, so no longer drawn: shown as hidden, though nothing switched it off.
    const builtFrom =
      kind === 'sketch' &&
      !suppressed &&
      shownSketches !== undefined &&
      !shownSketches.has(feature.id);
    const hidden = suppressed || builtFrom;
    const into = kind === 'sketch' ? sketchBodyLabels(feature.id, features, bodies) : [];
    const id = `feature:${feature.id}`;
    const target: SketchTarget = { id: feature.id, name: feature.name, hidden: suppressed };
    const toggleEye = () =>
      builtFrom ? onSelect(feature.id) : onToggleSuppressed(feature.id, !suppressed);
    return (
      <Row
        actions={
          <>
            {kind === 'sketch' && more(feature.name, () => menuFor('sketch', target))}
            {eye(hidden, feature.name, toggleEye)}
          </>
        }
        className="tree-row"
        data-hidden={hidden ? '' : undefined}
        data-kind={kind}
        dim={hidden}
        icon={
          kind === 'mesh' ? (
            <MeshIcon />
          ) : kind === 'image' ? (
            <PictureItemIcon />
          ) : (
            <SketchItemIcon />
          )
        }
        key={id}
        name={feature.name}
        onClick={() => onSelect(feature.id)}
        onContextMenu={
          kind === 'sketch' ? (event) => openMenu(event, menuFor('sketch', target)) : undefined
        }
        onDoubleClick={kind === 'sketch' ? () => onEditSketch(feature.id) : () => setRenaming(id)}
        onRename={(name) => {
          setRenaming(null);
          if (name !== null && name !== feature.name) onRename(feature.id, name);
        }}
        renameValue={feature.name}
        renaming={renaming === id}
        role="treeitem"
        selected={feature.id === selectedId}
        trail={
          into.length > 0 || hidden ? (
            <>
              {into.length > 0 && <span className="items-list__into">{into.join(', ')}</span>}
              {hidden && eye(true, feature.name, toggleEye)}
            </>
          ) : undefined
        }
      />
    );
  };

  const folderRow = (folder: Folder, expanded: boolean) => {
    const allHidden = folder.bodies.every((body) => body.hidden);
    const keys = folder.bodies.map((body) => body.key);
    const target: FolderTarget = { name: folder.name, keys, allHidden, imported: folder.imported };
    const toggle = () =>
      setOpen((current) => {
        const next = new Set(current);
        if (next.has(folder.id)) next.delete(folder.id);
        else next.add(folder.id);
        return next;
      });
    // Open or closed stays on the trailing edge; the folder's actions come in front of it on hover.
    const fold = (
      <button
        aria-expanded={expanded}
        aria-label={`${expanded ? 'Close' : 'Open'} ${folder.name}`}
        className="bz-icon-button items-list__fold"
        onClick={(event) => {
          event.stopPropagation();
          toggle();
        }}
        type="button"
      >
        <span className="bz-chevron" data-open={expanded ? '' : undefined} />
      </button>
    );
    return (
      <Row
        actions={
          <>
            {more(folder.name, () => menuFor('folder', target))}
            {eye(allHidden, `folder ${folder.name}`, () => onBodiesVisible(keys, allHidden))}
          </>
        }
        end={fold}
        aria-expanded={expanded}
        className="tree-row"
        data-hidden={allHidden ? '' : undefined}
        data-kind="folder"
        dim={allHidden}
        icon={<FolderIcon />}
        key={folder.id}
        name={folder.name}
        onClick={(event) => {
          const visible = folder.bodies.filter((body) => !body.hidden).map((body) => body.key);
          if (visible.length > 0) onSelectBodies(visible, event.shiftKey || toggles(event));
        }}
        onContextMenu={(event) => openMenu(event, menuFor('folder', target))}
        onDoubleClick={toggle}
        onRename={(name) => {
          setRenaming(null);
          if (name !== null) renameFolder(folder.name, name);
        }}
        renameValue={folder.name}
        renaming={renaming === folder.id}
        role="treeitem"
        data-drop-target={folder.imported ? undefined : `folder:${folder.name}`}
      />
    );
  };

  const groupOpen = (id: string) => !closedGroups.has(id);
  const toggleGroup = (id: string) =>
    setClosedGroups((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // What the filter and the search leave.
  const showBodies = filter !== 'sketches';
  const showSketches = filter !== 'bodies';
  const looseShown = loose.filter((body) => matches(body.label, query));
  const foldersShown = folders
    .map((folder) => ({
      folder,
      bodies: matches(folder.name, query)
        ? folder.bodies
        : folder.bodies.filter((b) => matches(b.label, query)),
    }))
    .filter((entry) => entry.bodies.length > 0);
  const references = features.filter(
    (f) => (f.type === 'reference-mesh' || f.type === 'reference-image') && matches(f.name, query),
  );
  const sketches = features.filter((f) => f.type === 'sketch' && matches(f.name, query));
  const bodyCount =
    looseShown.length + foldersShown.reduce((n, e) => n + e.bodies.length, 0) + references.length;

  const rows: ReactNode[] = [];
  if (showBodies && bodyCount > 0) {
    rows.push(
      <BodiesHeading
        count={bodyCount}
        key="group:bodies"
        onToggle={() => toggleGroup('bodies')}
        open={groupOpen('bodies')}
      />,
    );
    if (groupOpen('bodies')) {
      if (pendingFolder !== null) {
        const suggested = freshFolderName(userFolderNames);
        rows.push(
          <Row
            className="tree-row"
            data-kind="folder"
            icon={<FolderIcon />}
            key="folder:pending"
            name={suggested}
            onRename={(name) => {
              const keys = pendingFolder;
              setPendingFolder(null);
              if (name === null || onBodyFolder === undefined) return;
              for (const key of keys) onBodyFolder(key, name);
              setOpen((current) => new Set([...current, `folder:${name}`]));
            }}
            renameValue={suggested}
            renaming
            role="treeitem"
          />,
        );
      }
      for (const { folder, bodies: inside } of foldersShown) {
        const holdsSelection = folder.bodies.some((body) => selectedBodies.has(body.key));
        const expanded = open.has(folder.id) || holdsSelection || query !== '';
        rows.push(folderRow(folder, expanded));
        if (expanded) for (const body of inside) rows.push(bodyRow(body, 1));
      }
      for (const body of looseShown) rows.push(bodyRow(body, 0));
      for (const feature of references) {
        rows.push(featureRow(feature, feature.type === 'reference-mesh' ? 'mesh' : 'image'));
      }
    }
  }
  if (showSketches && sketches.length > 0) {
    rows.push(
      <Group
        key="group:sketches"
        onToggle={() => toggleGroup('sketches')}
        open={groupOpen('sketches')}
        title="Sketches"
        trail={<span>{sketches.length}</span>}
      />,
    );
    if (groupOpen('sketches'))
      for (const sketch of sketches) rows.push(featureRow(sketch, 'sketch'));
  }

  // "/" in the list goes to the search. Other keys stay the app's: with a body picked here, M
  // still moves it and E still extrudes, so letters are not taken for searching.
  const typeToFind = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target instanceof HTMLInputElement || event.key !== '/') return;
    event.preventDefault();
    event.stopPropagation();
    search.current?.focus();
  };

  const empty =
    bodies.length === 0 && features.length === 0
      ? {
          title: 'Workspace is empty',
          note: 'Start with a sketch: press S, or Sketch in the rail.',
        }
      : query !== ''
        ? { title: `Nothing called “${query}”`, note: 'Escape clears the search.' }
        : filter === 'sketches'
          ? { title: 'No sketches yet', note: 'Draw one to see it here.' }
          : filter === 'bodies'
            ? { title: 'No bodies yet', note: 'Extrude or revolve a sketch to see it here.' }
            : null;

  return (
    <>
      <SearchField
        icon={<SearchIcon />}
        inputRef={search}
        label="Find an item"
        onChange={setQuery}
        placeholder={PLACEHOLDER[filter]}
        trail={
          onFilter === undefined ? undefined : (
            <button
              aria-expanded={filterMenu !== null}
              aria-haspopup="menu"
              aria-label={`Show: ${FILTER_LABELS[filter]}`}
              className="bz-icon-button items-list__filter"
              data-tip={`Show: ${FILTER_LABELS[filter]}`}
              onClick={() => setFilterMenu(filterButton.current?.getBoundingClientRect() ?? null)}
              ref={filterButton}
              type="button"
            >
              <span className="bz-chevron" data-open="" />
            </button>
          )
        }
        value={query}
      />
      <ScrollArea>
        {rows.length === 0 && empty !== null ? (
          <div className="items-list__empty">
            <p className="items-list__empty-title">{empty.title}</p>
            <p className="items-list__empty-note">{empty.note}</p>
          </div>
        ) : (
          <List kind="tree" label="Items" onKeyDown={typeToFind}>
            {rows}
          </List>
        )}
      </ScrollArea>
      {menu.element}
      {filterMenu !== null && onFilter !== undefined && (
        <Menu
          anchor={filterMenu}
          groups={[
            {
              radio: true,
              items: (['all', 'bodies', 'sketches'] as const).map((id) => ({
                id,
                label: FILTER_LABELS[id],
                checked: id === filter,
                run: () => onFilter(id),
              })),
            },
          ]}
          label="Show"
          onClose={() => setFilterMenu(null)}
          trigger={filterButton.current}
        />
      )}
    </>
  );
}

/** The Bodies heading: opens and closes the group, and takes a dropped body out of its folder. */
function BodiesHeading({
  count,
  open,
  onToggle,
}: {
  count: number;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="items-list__heading" data-drop-target="group:bodies" role="presentation">
      <Group onToggle={onToggle} open={open} title="Bodies" trail={<span>{count}</span>} />
    </div>
  );
}
