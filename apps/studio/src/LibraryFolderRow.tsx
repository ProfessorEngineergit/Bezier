import { FolderIcon, MoreIcon } from '@bezier/ui';
import { useMenu } from '@bezier/ui/system';
import {
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';
import { ResizeHandle } from './ResizeHandle.js';

interface FolderRowProps {
  name: string;
  count: number;
  active: boolean;
  /** The id a dragged card finds under the pointer (`card-drag.ts`). */
  dropId: string;
  /** A card is held over this folder and the tray below it is open. */
  dropOpen: boolean;
  /** Shown below the row while a card is held over it (`FolderDropTray`). */
  tray: ReactNode;
  onOpen: () => void;
  onRename: (name: string) => void;
  onDelete: () => void;
}

export function FolderRow({
  name,
  count,
  active,
  dropId,
  dropOpen,
  tray,
  onOpen,
  onRename,
  onDelete,
}: FolderRowProps) {
  const menu = useMenu(`Folder actions for ${name}`);
  const [editing, setEditing] = useState(false);
  const row = useRef<HTMLDivElement | null>(null);
  const input = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (editing) {
      input.current?.focus();
      input.current?.select();
    }
  }, [editing]);

  const commit = (value: string) => {
    setEditing(false);
    const next = value.trim();
    if (next !== '' && next !== name) onRename(next);
  };

  const openMenu = (event: {
    clientX: number;
    clientY: number;
    currentTarget: Element;
    detail?: number;
    type?: string;
  }) =>
    menu.open(event, [
      { items: [{ id: 'rename', label: 'Rename…', run: () => setEditing(true) }] },
      { items: [{ id: 'delete', label: 'Delete', danger: true, run: onDelete }] },
    ]);

  const openContextMenu = (event: ReactMouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!editing) openMenu(event);
  };

  return (
    // The row and the drop space it opens below are one target, so moving into that space does not
    // leave the folder.
    <div
      className="library-folder-slot"
      data-drop-folder={dropId}
      data-drop-open={dropOpen ? '' : undefined}
    >
      {/* biome-ignore lint/a11y/noStaticElementInteractions: right-click supplements the row's existing open and menu buttons */}
      <div
        className="library-folder"
        data-active={active ? '' : undefined}
        data-drop-target={dropOpen ? '' : undefined}
        onContextMenu={openContextMenu}
        ref={row}
      >
        {editing ? (
          <input
            aria-label="Folder name"
            defaultValue={name}
            onBlur={(event) => commit(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') commit(event.currentTarget.value);
              if (event.key === 'Escape') setEditing(false);
            }}
            ref={input}
          />
        ) : (
          <button
            className="library-folder__open"
            // Clicking the current folder's row edits its name, as clicking a project's name does.
            onClick={() => (active ? setEditing(true) : onOpen())}
            data-tip={active ? 'Rename' : undefined}
            type="button"
          >
            <FolderIcon open={dropOpen} />
            <span>{name}</span>
          </button>
        )}
        <span className="library-folder__trailing">
          {/* Empty folders show no count; the empty folder page says so when opened. */}
          {count > 0 && <small>{count}</small>}
          <button
            aria-label={`More options for ${name}`}
            className="library-folder__more"
            aria-expanded={menu.isOpen}
            aria-haspopup="menu"
            onClick={(event) => (menu.isOpen ? menu.close() : openMenu(event))}
            type="button"
          >
            <MoreIcon />
          </button>
        </span>
        {menu.element}
      </div>
      {tray}
    </div>
  );
}

/** The library sidebar's resize handle; shared behaviour is in `ResizeHandle`. */
export function SidebarResizeHandle({
  width,
  onResize,
}: {
  width: number;
  onResize: (width: number) => void;
}) {
  return (
    <ResizeHandle
      className="library-sidebar__resize"
      label="Resize sidebar"
      max={360}
      min={192}
      onResize={onResize}
      reset={232}
      width={width}
    />
  );
}
