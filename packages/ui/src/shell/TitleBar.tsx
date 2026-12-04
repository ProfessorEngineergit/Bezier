/**
 * The title bar: home button, workspace switcher, project name (renamed in place by clicking it),
 * running work, notifications and Export. Project deletion lives on the dashboard tile menu.
 */

import { type ReactNode, useEffect, useRef, useState } from 'react';
import { ExportIcon, HomeIcon } from '../icons/Icons.js';
import { Menu } from '../system/parts/Menu.js';
import { NotificationCenter } from './NotificationCenter.js';
import { useNotificationFeed } from './notification-feed.js';
import { PerformanceGraph } from './PerformanceGraph.js';
import { Toasts } from './Toasts.js';
import type { RunningTask } from './task-progress.js';

export interface TitleBarProps {
  projectName: string;
  /** Plan badge in the corner; absent when there is none. */
  badge?: string;
  /** Accepts a new name. Absent: the name is plain text and not editable. */
  onRename?: (name: string) => void;
  /**
   * Leaves the project. Currently opens the dashboard in place; a multi-window build would close
   * the project window and focus the home window instead.
   */
  onHome?: () => void;
  onExport?: () => void;
  /** Right after the project name: which line of a shared project this is. */
  afterName?: ReactNode;
  /** Extra controls before notifications and Export (e.g. Report a problem). */
  trailing?: ReactNode;
  tasks?: readonly RunningTask[];
  /** Show notices as toasts under the bar; off while Nib shows them. */
  toasts?: boolean;
  showPerformance?: boolean;
  /** Right click on the bar toggles the performance graph. */
  onTogglePerformance?: () => void;
  /** Workspaces for this project (Design, Simulation, ...). Absent hides the switcher. */
  workspaces?: readonly WorkspaceMode[];
  workspace?: string;
  onWorkspaceChange?: (id: string) => void;
}

export function TitleBar({
  projectName,
  badge,
  onRename,
  onHome,
  onExport,
  afterName,
  trailing,
  tasks = [],
  toasts = true,
  showPerformance = false,
  onTogglePerformance,
  workspaces,
  workspace,
  onWorkspaceChange,
}: TitleBarProps) {
  const notificationFeed = useNotificationFeed();

  return (
    // The whole bar drags the window in the desktop app; its buttons still work as buttons.
    // biome-ignore lint/a11y/noStaticElementInteractions: the same toggle is in Settings
    <header
      className="titlebar"
      data-tauri-drag-region=""
      onContextMenu={(event) => {
        // Text fields on the bar (the name while renaming) keep their own context menu.
        const target = event.target;
        if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return;
        if (onTogglePerformance === undefined) return;
        event.preventDefault();
        onTogglePerformance();
      }}
    >
      {badge !== undefined && (
        <button className="titlebar__badge" type="button">
          {badge}
        </button>
      )}

      <button aria-label="Projects" className="titlebar__icon" onClick={onHome} type="button">
        <HomeIcon />
      </button>

      {workspaces !== undefined && workspaces.length > 0 && (
        <WorkspaceSwitcher
          current={workspace ?? (workspaces[0] as WorkspaceMode).id}
          modes={workspaces}
          onChange={onWorkspaceChange}
        />
      )}

      <ProjectName name={projectName} onRename={onRename} />
      {afterName}

      {/* Empty part of the bar, used to drag the window. */}
      <span className="titlebar__free" data-tauri-drag-region="" />
      {showPerformance && <PerformanceGraph />}
      {trailing}
      <NotificationCenter tasks={tasks} />
      {toasts && (
        <Toasts notices={notificationFeed.notices} onDismiss={notificationFeed.onDismiss} />
      )}

      <button
        aria-haspopup="menu"
        className="titlebar__export"
        data-bar="export"
        onClick={onExport}
        type="button"
      >
        <ExportIcon />
        Export
      </button>
    </header>
  );
}

/**
 * `onRename` is required but may be `undefined`: with `exactOptionalPropertyTypes` an optional
 * prop cannot receive an explicit `undefined`, and the caller forwards a possibly absent callback.
 */
interface ProjectNameProps {
  name: string;
  onRename: ((name: string) => void) | undefined;
}

function ProjectName({ name, onRename }: ProjectNameProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  const input = useRef<HTMLInputElement>(null);

  /**
   * Focus before selecting: the clicked button was just unmounted, so focus is on the body, and a
   * selection in an unfocused field swallows keystrokes. The whole name is selected because most
   * renames replace it.
   */
  useEffect(() => {
    if (!editing) return;
    input.current?.focus();
    input.current?.select();
  }, [editing]);

  if (onRename === undefined) return <span className="titlebar__name">{name}</span>;

  const commit = () => {
    setEditing(false);
    const trimmed = draft.trim();
    // Ignore an empty name and keep the old one.
    if (trimmed === '' || trimmed === name) return;
    onRename(trimmed);
  };

  if (editing) {
    return (
      // The field grows with its text: a hidden copy of the text (`data-value`) sizes the grid cell
      // the input fills.
      <span className="titlebar__nameField" data-value={`${draft} `}>
        <input
          aria-label="Project name"
          className="titlebar__nameInput"
          onBlur={commit}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') commit();
            if (event.key === 'Escape') {
              setDraft(name);
              setEditing(false);
            }
          }}
          ref={input}
          size={1}
          spellCheck={false}
          type="text"
          value={draft}
        />
      </span>
    );
  }

  return (
    <button
      className="titlebar__name"
      onClick={() => {
        // A project still loading has no history to record a rename in, so the rename would be
        // lost. The loading screen sets `data-loading-below-bar`.
        if (document.documentElement.hasAttribute('data-loading-below-bar')) return;
        setDraft(name);
        setEditing(true);
      }}
      data-tip="Rename"
      type="button"
    >
      {name}
    </button>
  );
}

/** A workspace the project can be opened in. */
export interface WorkspaceMode {
  id: string;
  label: string;
  icon: ReactNode;
  /** One-line description shown in the menu. */
  note: string;
  /** False for workspaces not built yet: listed but disabled. */
  available: boolean;
}

/**
 * Switches between workspaces (Modeling, Simulation, ...) at the start of the bar, on the system's
 * menu. Workspaces not built yet are listed as disabled rather than hidden.
 */
function WorkspaceSwitcher({
  modes,
  current,
  onChange,
}: {
  modes: readonly WorkspaceMode[];
  current: string;
  onChange: ((id: string) => void) | undefined;
}) {
  const [open, setOpen] = useState<{ keyboard: boolean } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const active = modes.find((mode) => mode.id === current) ?? (modes[0] as WorkspaceMode);

  return (
    <div className="titlebar__workspace">
      <button
        aria-expanded={open !== null}
        aria-haspopup="menu"
        aria-label={`Workspace: ${active.label}`}
        className="titlebar__workspaceButton"
        onClick={(event) => setOpen(open === null ? { keyboard: event.detail === 0 } : null)}
        onPointerDown={(event) => {
          // A press on the open switcher closes it, rather than closing and opening again.
          if (open !== null) event.stopPropagation();
        }}
        ref={button}
        type="button"
      >
        {active.icon}
        <span>{active.label}</span>
        <span className="bz-chevron" data-open="" />
      </button>
      {open !== null && button.current !== null && (
        <Menu
          anchor={button.current.getBoundingClientRect()}
          focusFirst={open.keyboard}
          groups={[
            {
              radio: true,
              items: modes.map((mode) => ({
                id: mode.id,
                label: mode.label,
                note: mode.note,
                icon: mode.icon,
                checked: mode.id === active.id,
                disabled: mode.available ? undefined : 'Not in Bezier yet.',
                run: () => {
                  if (mode.id !== active.id) onChange?.(mode.id);
                },
              })),
            },
          ]}
          label="Workspaces"
          minWidth={button.current.offsetWidth}
          onClose={() => setOpen(null)}
          trigger={button.current}
        />
      )}
    </div>
  );
}
