/**
 * The history's steps as a list, oldest first, on the design system's rows: the same list in the
 * History sidebar and, with the developer setting, in the Items panel. Every action of a step is in
 * its menu (right-click or "…", from `history-actions.ts`); the eye sits on the row, and a sketch
 * opens on a double-click. A step is dragged above or below another to move it, or moved with Alt and the arrows.
 */

/// <reference lib="dom" />

import type { FeatureId, FeatureRecord, FeatureStatus } from '@bezier/core';
import { EyeIcon, EyeOffIcon, MoreIcon, stepIcon } from '@bezier/ui';
import {
  IconButton,
  List,
  type MenuGroup,
  menuFor,
  Row,
  registerActions,
  useMenu,
  watchRowDrag,
} from '@bezier/ui/system';
import {
  Fragment,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  useEffect,
  useRef,
  useState,
} from 'react';
import { HistoryMarker } from './HistoryMarker.js';
import { type StepHandlers, type StepTarget, stepActions } from './history-actions.js';
import './history.css';

export interface HistoryStepsProps {
  features: readonly FeatureRecord[];
  /** The rows to list, when a filter narrows them. */
  shown?: readonly FeatureRecord[];
  statuses: ReadonlyMap<FeatureId, FeatureStatus>;
  selectedId: FeatureId | null;
  onSelect: (id: FeatureId) => void;
  onRename: (id: FeatureId, name: string) => void;
  onToggleSuppressed: (id: FeatureId, suppressed: boolean) => void;
  onDelete: (id: FeatureId) => void;
  onEditSketch: (id: FeatureId) => void;
  /** Rollback position: steps from this index on are paused. */
  rollback?: number | null;
  onRollback?: (at: number | null) => void;
  /** Moves a step to this index; the caller refuses a move above its dependencies. */
  onMove?: (id: FeatureId, toIndex: number) => void;
  /** Where a playhead drawn over the list stands: it replaces the marker and the notes. */
  head?: number;
  /** The pointer is on a step, or has left it. */
  onHover?: (id: FeatureId | null) => void;
}

/**
 * The message for an item that is not fine, or null. Exhaustive over `FeatureStatus`, so a new
 * status must decide how to explain itself; a silent broken row is what ADR 0009 forbids.
 */
function problemOf(status: FeatureStatus | undefined): string | null {
  switch (status?.state) {
    case undefined:
    case 'ok':
      return null;
    case 'suppressed':
      return 'Turned off';
    case 'failed':
    case 'blocked':
    case 'dangling':
    case 'unknown-type':
      return 'Not built';
  }
}

export function HistorySteps({
  features,
  shown,
  statuses,
  selectedId,
  onSelect,
  onRename,
  onToggleSuppressed,
  onDelete,
  onEditSketch,
  rollback = null,
  onRollback,
  onMove,
  head,
  onHover,
}: HistoryStepsProps) {
  const [renaming, setRenaming] = useState<FeatureId | null>(null);
  const menu = useMenu('Step');
  const indexOf = (id: FeatureId) => features.findIndex((feature) => feature.id === id);
  const stops = head ?? rollback;

  // The registry reads the handlers of the latest render.
  const handlers = useRef<StepHandlers>({
    edit: () => {},
    rename: () => {},
    setSuppressed: () => {},
    remove: () => {},
  });
  handlers.current = {
    edit: (id) => onEditSketch(id as FeatureId),
    rename: (id) => setRenaming(id as FeatureId),
    setSuppressed: (id, suppressed) => onToggleSuppressed(id as FeatureId, suppressed),
    move: onMove === undefined ? undefined : (id, to) => onMove(id as FeatureId, to),
    rollBack: onRollback,
    remove: (id) => onDelete(id as FeatureId),
  };
  useEffect(
    () =>
      registerActions<StepTarget>('step', (step) =>
        stepActions(step, {
          edit: (id) => handlers.current.edit(id),
          rename: (id) => handlers.current.rename(id),
          setSuppressed: (id, on) => handlers.current.setSuppressed(id, on),
          move: handlers.current.move && ((id, to) => handlers.current.move?.(id, to)),
          rollBack: handlers.current.rollBack && ((at) => handlers.current.rollBack?.(at)),
          remove: (id) => handlers.current.remove(id),
        }),
      ),
    [],
  );

  const targetOf = (feature: FeatureRecord): StepTarget => ({
    id: feature.id,
    name: feature.name,
    isSketch: feature.type === 'sketch',
    suppressed: feature.suppressed === true,
    index: indexOf(feature.id),
    count: features.length,
  });
  const openMenu = (event: ReactMouseEvent, feature: FeatureRecord) => {
    event.preventDefault();
    event.stopPropagation();
    const groups: MenuGroup[] = menuFor('step', targetOf(feature));
    menu.open(event, groups, `${feature.name} in the history`);
  };

  const onKey = (event: KeyboardEvent, feature: FeatureRecord, index: number) => {
    if (event.altKey && onMove !== undefined) {
      if (event.key === 'ArrowUp' && index > 0) onMove(feature.id, index - 1);
      else if (event.key === 'ArrowDown' && index < features.length - 1)
        onMove(feature.id, index + 1);
      else return;
    } else if (event.key === 'F2') setRenaming(feature.id);
    else if (event.key === 'Enter') onSelect(feature.id);
    else if (event.key === 'Backspace' || event.key === 'Delete') onDelete(feature.id);
    else return;
    event.preventDefault();
    event.stopPropagation();
  };

  // Pressed and dragged above or below another step, it moves there.
  const drag = (event: ReactMouseEvent & { nativeEvent: PointerEvent }, feature: FeatureRecord) => {
    if (onMove === undefined || event.button !== 0 || renaming !== null) return;
    if ((event.target as Element).closest('button') !== null) return;
    watchRowDrag(event.nativeEvent, {
      label: feature.name,
      between: true,
      accepts: (target) => target.startsWith('step:') && target !== `step:${feature.id}`,
      onDrop: (target, edge) => {
        // The index is counted with the dragged step taken out of the list.
        const from = indexOf(feature.id);
        const onto = indexOf(target.slice('step:'.length) as FeatureId);
        if (from < 0 || onto < 0) return;
        const to = onto + (edge === 'below' ? 1 : 0);
        onMove(feature.id, to > from ? to - 1 : to);
      },
    });
  };

  return (
    <>
      <List className="history-steps" label="History steps">
        {(shown ?? features).map((feature) => {
          const status = statuses.get(feature.id);
          const index = indexOf(feature.id);
          // Below the marker a step is paused, not suppressed: rolling forward builds it.
          const paused = stops !== null && index >= stops;
          // A playhead over the list says "paused" by itself.
          const problem = paused ? (head === undefined ? 'Paused' : null) : problemOf(status);
          const hidden = feature.suppressed === true;
          return (
            <Fragment key={feature.id}>
              {head === undefined && rollback === index && onRollback !== undefined && (
                <HistoryMarker onResume={() => onRollback(null)} paused={features.length - index} />
              )}
              <Row
                actions={
                  <IconButton
                    label={`More for ${feature.name}`}
                    onClick={(event) => openMenu(event, feature)}
                  >
                    <MoreIcon />
                  </IconButton>
                }
                aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown F2"
                className="history-step"
                data-drop-target={onMove === undefined ? undefined : `step:${feature.id}`}
                data-paused={paused ? '' : undefined}
                data-state={status?.state ?? 'ok'}
                dim={paused || hidden}
                end={
                  // The eye stays when the step is off, so an off step always says so.
                  <IconButton
                    className="history-step__eye"
                    data-off={hidden ? '' : undefined}
                    label={`${hidden ? 'Show' : 'Hide'} ${feature.name}`}
                    onClick={() => onToggleSuppressed(feature.id, !hidden)}
                  >
                    {hidden ? <EyeOffIcon /> : <EyeIcon />}
                  </IconButton>
                }
                icon={stepIcon(feature.type)}
                name={
                  <>
                    {feature.name}
                    {/* A broken step is marked here; Nib says why (`use-run.ts`), the tip repeats it. */}
                    {problem !== null && (
                      <span
                        className="history-step__problem"
                        data-tip={
                          status !== undefined && 'message' in status ? status.message : undefined
                        }
                        role="status"
                      >
                        {problem}
                      </span>
                    )}
                  </>
                }
                onClick={() => onSelect(feature.id)}
                onContextMenu={(event) => openMenu(event, feature)}
                onDoubleClick={() =>
                  feature.type === 'sketch' ? onEditSketch(feature.id) : setRenaming(feature.id)
                }
                onKeyDown={(event) => onKey(event, feature, index)}
                onPointerDown={(event) => drag(event, feature)}
                onPointerEnter={() => onHover?.(feature.id)}
                onPointerLeave={() => onHover?.(null)}
                onRename={(name) => {
                  setRenaming(null);
                  if (name !== null && name !== feature.name) onRename(feature.id, name);
                }}
                renameValue={feature.name}
                renaming={renaming === feature.id}
                selected={feature.id === selectedId}
              />
            </Fragment>
          );
        })}
      </List>
      {menu.element}
    </>
  );
}
