/**
 * What can be done with a step of the history, declared once for the design system's actions
 * registry: the step's right-click, its "…" and the command search read these. A move that would
 * put a step above what it is built on is still offered; the caller refuses it and Nib says why.
 */

import type { Action } from '@bezier/ui/system';

export interface StepTarget {
  id: string;
  name: string;
  isSketch: boolean;
  suppressed: boolean;
  index: number;
  count: number;
}

export interface StepHandlers {
  edit: (id: string) => void;
  rename: (id: string) => void;
  setSuppressed: (id: string, suppressed: boolean) => void;
  /** Moves the step to this index; absent where the list cannot reorder. */
  move?: ((id: string, to: number) => void) | undefined;
  /** Builds the model up to this index and pauses the rest; absent where there is no rollback. */
  rollBack?: ((at: number) => void) | undefined;
  remove: (id: string) => void;
}

export function stepActions(step: StepTarget, on: StepHandlers): Action[] {
  const actions: Action[] = [];
  if (step.isSketch) {
    actions.push({
      id: 'edit',
      label: 'Edit sketch',
      group: 'open',
      shortcut: 'Double-click',
      run: () => on.edit(step.id),
    });
  }
  actions.push({
    id: 'rename',
    label: 'Rename',
    group: 'edit',
    shortcut: 'F2',
    run: () => on.rename(step.id),
  });
  if (on.move !== undefined) {
    const move = on.move;
    actions.push(
      {
        id: 'move-up',
        label: 'Move up',
        group: 'arrange',
        shortcut: '⌥↑',
        disabled: step.index === 0 ? 'It is the first step.' : undefined,
        run: () => move(step.id, step.index - 1),
      },
      {
        id: 'move-down',
        label: 'Move down',
        group: 'arrange',
        shortcut: '⌥↓',
        disabled: step.index === step.count - 1 ? 'It is the last step.' : undefined,
        run: () => move(step.id, step.index + 1),
      },
    );
  }
  if (on.rollBack !== undefined) {
    const rollBack = on.rollBack;
    actions.push({
      id: 'roll-back',
      label: 'Roll back to here',
      group: 'view',
      keywords: 'rollback pause history',
      run: () => rollBack(step.index + 1),
    });
  }
  actions.push(
    {
      id: 'suppress',
      label: step.suppressed ? 'Turn on' : 'Turn off',
      group: 'view',
      keywords: 'suppress hide show',
      run: () => on.setSuppressed(step.id, !step.suppressed),
    },
    {
      id: 'delete',
      label: 'Delete',
      group: 'delete',
      shortcut: '⌫',
      run: () => on.remove(step.id),
    },
  );
  return actions;
}
