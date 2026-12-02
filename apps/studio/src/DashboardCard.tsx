/**
 * One project on the start page. The picture opens it, the name renames it in place (Return
 * commits, Escape cancels), and the ⋯ button or a right-click offers the rest.
 *
 * The menu comes from `project-menu.ts`, where its order and destructive marking are tested.
 */

import { MoreIcon, PartIcon } from '@bezier/ui';
import { useMenu } from '@bezier/ui/system';
import { useEffect, useRef, useState } from 'react';
import type { DocumentInfo } from './boot.js';
import { type CardDragHandlers, watchCardDrag } from './card-drag.js';
import { useCollab } from './collab/CollabProvider.js';
import { isSharedId } from './collab/shared-projects.js';
import { LearnProjectWatermark } from './LearnProjectWatermark.js';
import { isLessonProject } from './lesson-project.js';
import type { ProjectAction } from './project-menu.js';
import { projectMenu } from './project-menu.js';

export interface DashboardCardProps {
  doc: DocumentInfo;
  location?: string;
  /** The last look at this project, as an object URL. */
  thumbnail?: string;
  dragging: boolean;
  /** Being deleted: the card lifts and dissolves before it is taken out of the list. */
  leaving?: boolean;
  /** Part of the start page's selection (use-card-selection.ts). */
  selected: boolean;
  /** Command- or Shift-click: into the selection or out of it. */
  onToggleSelected: () => void;
  onOpen: () => void;
  onRename: (name: string) => void;
  onAction: (action: ProjectAction, origin?: { x: number; y: number }) => void;
  drag: CardDragHandlers;
}

export function DashboardCard({
  doc,
  location,
  thumbnail,
  dragging,
  leaving = false,
  selected,
  onToggleSelected,
  onOpen,
  onRename,
  onAction,
  drag,
}: DashboardCardProps) {
  const collab = useCollab();
  const shared = isSharedId(doc.id);
  const menu = useMenu(`Actions for ${doc.name}`);
  const [editing, setEditing] = useState(false);
  /** What is in the name field, so the field can be as wide as its text. */
  const [draft, setDraft] = useState(doc.name);
  const card = useRef<HTMLDivElement | null>(null);
  const more = useRef<HTMLButtonElement | null>(null);
  const field = useRef<HTMLInputElement | null>(null);
  /**
   * Set once an edit is settled by Return or Escape. The field can report a blur while unmounting;
   * without this, Escape would be followed by that blur committing the discarded edit.
   */
  const settled = useRef(false);
  /** Gives up a drag in progress when the card goes away under it. */
  const abandonDrag = useRef<(() => void) | null>(null);
  useEffect(() => () => abandonDrag.current?.(), []);

  useEffect(() => {
    if (!editing) return;
    settled.current = false;
    setDraft(doc.name);
    field.current?.focus();
    field.current?.select();
  }, [editing, doc.name]);

  // The project's actions on the system's menu; the order and the red Delete come from
  // `project-menu.ts`. An action that animates from the card starts from where the menu opened.
  const openMenu = (event: {
    clientX: number;
    clientY: number;
    currentTarget: Element;
    detail?: number;
    type?: string;
  }) => {
    const box = event.currentTarget.getBoundingClientRect();
    // From the keyboard there is no pointer: the button's middle.
    const from =
      event.clientX === 0 && event.clientY === 0
        ? { x: box.x + box.width / 2, y: box.y + box.height / 2 }
        : { x: event.clientX, y: event.clientY };
    const items = projectMenu(isLessonProject(doc.id), collab.connected && !shared);
    menu.open(event, [
      {
        items: items
          .filter((item) => item.destructive !== true)
          .map((item) => ({
            id: item.action,
            label: item.label,
            run: () => act(item.action, from),
          })),
      },
      {
        items: items
          .filter((item) => item.destructive === true)
          .map((item) => ({
            id: item.action,
            label: item.label,
            danger: true,
            run: () => act(item.action, from),
          })),
      },
    ]);
  };
  const act = (action: ProjectAction, from: { x: number; y: number }) => {
    if (action === 'open') onOpen();
    else if (action === 'rename') setEditing(true);
    else onAction(action, from);
  };

  const commit = (value: string) => {
    if (settled.current) return;
    settled.current = true;
    setEditing(false);
    const next = value.trim();
    if (next !== '' && next !== doc.name) onRename(next);
  };

  const cancel = () => {
    settled.current = true;
    setEditing(false);
  };

  const when = location !== undefined ? projectPath(location) : formatWhen(doc.modifiedAt);

  return (
    // Right-click anywhere opens the menu. No click handler: the picture and name are the pointer
    // routes, the corner button is the keyboard route, and the context menu is an extra.
    // biome-ignore lint/a11y/noStaticElementInteractions: contextmenu on a container whose own controls are already focusable
    <div
      className="tile"
      data-doc-id={doc.id}
      data-lesson={isLessonProject(doc.id) ? '' : undefined}
      data-shared={shared ? '' : undefined}
      data-dragging={dragging ? '' : undefined}
      data-leaving={leaving ? '' : undefined}
      data-selected={selected ? '' : undefined}
      onContextMenu={(event) => {
        event.preventDefault();
        if (editing) return;
        openMenu(event);
      }}
      // Not while renaming (a text-selection drag would pick up the card) and not from the card's
      // own controls. Touch keeps scrolling the page.
      onPointerDown={(event) => {
        if (editing || event.button !== 0 || event.pointerType === 'touch') return;
        if ((event.target as HTMLElement).closest('.tile__more, input') !== null) {
          return;
        }
        const tile = card.current;
        if (tile === null) return;
        menu.close();
        abandonDrag.current?.();
        abandonDrag.current = watchCardDrag(event.nativeEvent, tile, drag);
      }}
      ref={card}
    >
      <button
        aria-label={`Open ${doc.name}`}
        className={thumbnail === undefined ? 'tile__face' : 'tile__face tile__face--shot'}
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey) onToggleSelected();
          else onOpen();
        }}
        type="button"
      >
        {thumbnail === undefined ? (
          <span aria-hidden="true" className="tile__thumb">
            <PartIcon />
          </span>
        ) : (
          // Empty alt: the button beside it already names the project.
          <img alt="" className="tile__shot" draggable={false} src={thumbnail} />
        )}
        {isLessonProject(doc.id) && thumbnail === undefined && <LearnProjectWatermark />}
      </button>

      <div className="tile__foot">
        <span className="tile__text">
          {editing ? (
            // As wide as the typed name, never wider than the card: a hidden copy of the text
            // sizes the cell the field fills (as the title bar's name does).
            <span className="tile__nameField" data-value={`${draft} `}>
              <input
                aria-label="Project name"
                className="tile__nameInput"
                defaultValue={doc.name}
                onChange={(event) => setDraft(event.currentTarget.value)}
                size={1}
                onBlur={(event) => commit(event.currentTarget.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    commit(event.currentTarget.value);
                  } else if (event.key === 'Escape') {
                    // The edit's own Escape must not also close the start page.
                    event.stopPropagation();
                    cancel();
                  }
                }}
                ref={field}
                spellCheck={false}
                type="text"
              />
            </span>
          ) : (
            <button
              className="tile__name"
              onClick={() => setEditing(true)}
              data-tip="Rename"
              type="button"
            >
              {doc.name}
            </button>
          )}
          {(when !== '' || shared) && (
            <span className="tile__when" data-tip={fullDate(doc.modifiedAt)}>
              {shared ? (when === '' ? 'Shared' : `Shared · ${when}`) : when}
            </span>
          )}
        </span>
        <button
          aria-expanded={menu.isOpen}
          aria-haspopup="menu"
          aria-label="More options"
          className="tile__more"
          onClick={(event) => (menu.isOpen ? menu.close() : openMenu(event))}
          ref={more}
          type="button"
        >
          <MoreIcon />
        </button>
      </div>

      {menu.element}
    </div>
  );
}

function projectPath(location: string): string {
  return location === 'Projects' ? location : `Projects / ${location}`;
}

/** A short last-modified label: time for today, day and month this year, else with the year. */
function formatWhen(iso: string): string {
  const date = parse(iso);
  if (date === null) return '';
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return `Today, ${date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`;
  }
  return date.toLocaleDateString(
    undefined,
    date.getFullYear() === now.getFullYear()
      ? { month: 'short', day: 'numeric' }
      : { month: 'short', day: 'numeric', year: 'numeric' },
  );
}

function fullDate(iso: string): string | undefined {
  const date = parse(iso);
  return date === null
    ? undefined
    : date.toLocaleString(undefined, { dateStyle: 'long', timeStyle: 'short' });
}

function parse(iso: string): Date | null {
  if (iso === '') return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}
