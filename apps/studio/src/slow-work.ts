/**
 * A change to the model that takes longer than usual, shown in Nib's island like all running work:
 * the step the rebuild is on and how far it is, and, when the engine has gone silent, his question
 * whether to keep waiting. Nothing ends the work but the person (`WorkerSupervisor.onStall`); Stop
 * goes back to before the change (`use-run.ts`). The rebuild (`SessionDeps.watch`) and the engine's
 * supervisor (`boot.ts`) write here; the running change follows it (`followSlowWork`).
 */

import type { RebuildStep } from '@bezier/core';
import type { Stall } from '@bezier/kernel';
import { askQuestion, type Question } from './ask-question.js';
import type { TaskHandle } from './use-tasks.js';

/**
 * How long the engine may be silent before the person is asked. 10 s is where attention leaves a
 * task (Nielsen's response-time limits); the engine reports long work in pieces, so silence that
 * long is rare without a stuck step.
 */
export const SILENCE_MS = 10_000;

let step: RebuildStep | null = null;
let stall: Stall | null = null;
const listeners = new Set<() => void>();
const changed = () => {
  for (const listener of listeners) listener();
};

export const slowWork = {
  step: (next: RebuildStep) => {
    step = next;
    changed();
  },
  stall: (next: Stall | null) => {
    stall = next;
    changed();
  },
  /** A change starts: what an earlier one left is forgotten. */
  reset: () => {
    step = null;
    stall = null;
  },
};

/** The step in the island's line: "Fillet 2 · 4 of 7", counted from one; nothing for one step. */
export function stepLine(at: RebuildStep | null): string | undefined {
  if (at === null || at.total < 2) return undefined;
  return `${at.name} · ${String(at.done + 1)} of ${String(at.total)}`;
}

/** Nib's question when the engine has gone silent. */
export function stallQuestion(at: RebuildStep | null): Question {
  return {
    title: `${at?.name ?? 'The model'} is taking unusually long.`,
    message:
      at === null
        ? 'The engine is still working.'
        : `${String(at.done)} of ${String(at.total)} steps are built, and the engine is still working.`,
    yes: 'Stop and go back',
    no: 'Keep waiting',
  };
}

/**
 * Keeps `task` on the step the rebuild is on, and asks when the engine goes silent: once per
 * silence the supervisor reports, so after Keep waiting the next question comes after twice as
 * long. A question still open when the engine speaks again is withdrawn. Returns the unfollow.
 */
export function followSlowWork(task: TaskHandle, stop: () => boolean): () => void {
  let asked: Stall | null = null;
  let open: AbortController | null = null;
  const update = () => {
    if (step !== null) {
      const line = stepLine(step);
      task.progress(step.done / Math.max(1, step.total), line === undefined ? {} : { phase: line });
    }
    if (stall === null) {
      open?.abort();
      open = null;
      return;
    }
    if (stall === asked) return;
    asked = stall;
    open?.abort();
    const controller = new AbortController();
    open = controller;
    void askQuestion({ ...stallQuestion(step), signal: controller.signal }).then((yes) => {
      if (open === controller) open = null;
      if (yes && !controller.signal.aborted) stop();
    });
  };
  listeners.add(update);
  update();
  return () => {
    listeners.delete(update);
    open?.abort();
  };
}
