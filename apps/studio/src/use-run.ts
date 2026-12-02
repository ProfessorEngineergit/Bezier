/**
 * The single path from a user action to a document change. `run` takes the model lock (waiting if a
 * change is building, `model-lock.ts`), marks the app busy, shows slow changes in the task bar and
 * displays the result.
 */

import { type MutableRefObject, useCallback, useRef } from 'react';
import { tellIsland } from './island/island-feed.js';
import type { ModelLock } from './model-lock.js';
import type { Session, SessionView } from './session.js';
import { followSlowWork, slowWork } from './slow-work.js';
import { traced } from './trace.js';
import type { TaskHandle, TasksHandle } from './use-tasks.js';

/** How long a change may take before it shows as a task. */
const SLOW_CHANGE_MS = 250;
/** Past this, saying nothing reads as stuck: the island names the step and how far it is. */
const LONG_CHANGE_MS = 1000;

/** The steps that do not build, each with why. */
function brokenSteps(view: SessionView): ReadonlyMap<string, string> {
  const broken = new Map<string, string>();
  for (const [id, status] of view.statuses) {
    if ('message' in status && typeof status.message === 'string') broken.set(id, status.message);
  }
  return broken;
}

/** Nib says why a step stopped building; the list only marks it. */
function tellNewProblems(
  view: SessionView,
  known: ReadonlyMap<string, string>,
  say: (message: string) => void,
): void {
  for (const [id, message] of brokenSteps(view)) {
    if (known.get(id) === message) continue;
    const name = view.document.features.find((feature) => feature.id === id)?.name ?? 'A step';
    say(`${name}: ${message}`);
  }
}

export type Run = (change: (session: Session) => Promise<SessionView>) => Promise<void>;

/**
 * What Stop takes back, from the undo depth before and after the change. Only an edit the change
 * itself wrote: a rebuild or a project being opened writes none, and undoing then would take back
 * the person's previous edit. A change that could not be inverted clears the stack (`after` below
 * `before`); it stays and is said so.
 */
export function stopOutcome(before: number, after: number): 'undo' | 'nothing' | 'kept' {
  if (after > before) return 'undo';
  return after === before ? 'nothing' : 'kept';
}

const STOPPED = {
  undo: 'Stopped. The last change was taken back.',
  nothing: 'Stopped. Nothing you changed was lost.',
  kept: 'Stopped. The change could not be taken back, so it stays in the model.',
} as const;

export function useRun({
  sessionRef,
  tasksRef,
  lock,
  setBusy,
  setView,
  say,
  cancelBuild,
}: {
  sessionRef: MutableRefObject<Session | null>;
  /** Where slow changes show progress; set once the project hook exists. */
  tasksRef: MutableRefObject<TasksHandle | null>;
  lock: ModelLock;
  setBusy: (busy: boolean) => void;
  setView: (view: SessionView) => void;
  say: (message: string) => void;
  /** Stops the change in flight (`cancelBuild`), when the person answers Nib's question so. */
  cancelBuild: () => boolean;
}): Run {
  const problems = useRef<ReadonlyMap<string, string>>(new Map());
  return useCallback(
    async (change) => {
      const session = sessionRef.current;
      if (session === null) return;
      // Waits rather than refuses. New commands are refused at their source (rail, shortcuts, model
      // handles), so what arrives here during a build is already decided input (a typed value, a
      // drag commit) that must not be lost.
      const release = await lock.acquire();
      setBusy(true);
      slowWork.reset();
      const known = problems.current;
      const depth = session.undoDepth;
      // Most changes finish within a frame or two and show nothing; slow ones get a progress bar.
      let slow: TaskHandle | undefined;
      let unfollow = () => {};
      const wait = setTimeout(() => {
        slow = tasksRef.current?.begin('Updating the model', { light: true });
      }, SLOW_CHANGE_MS);
      const long = setTimeout(() => {
        slow?.done();
        slow = tasksRef.current?.begin('Taking longer than usual');
        if (slow !== undefined) unfollow = followSlowWork(slow, cancelBuild);
      }, LONG_CHANGE_MS);
      try {
        const view = await traced('change', () => change(session));
        problems.current = brokenSteps(view);
        if (lock.takeCancel()) {
          // Cancelled: the engine was terminated mid-change and its shapes are gone. Revert what
          // this change wrote, if anything, and rebuild from the journal on a fresh engine.
          session.engineReplaced();
          const outcome = stopOutcome(depth, session.undoDepth);
          const back = outcome === 'undo' ? await session.undo() : null;
          setView(back ?? (await session.rebuild()));
          say(STOPPED[outcome]);
        } else if (sessionRef.current === session) setView(view);
        tellNewProblems(view, known, say);
        // Otherwise the project was left while this ran (a background model load): it is written to
        // its own project and the screen is not updated. If the user went to the start page, it is
        // still the last session. Either way Nib says it is in, so it can be opened from anywhere.
        if (
          session.expecting &&
          (sessionRef.current !== session || document.querySelector('.library') !== null)
        )
          tellIsland({ kind: 'arrived', project: session.id, name: session.document.meta.name });
      } catch (error) {
        say(error instanceof Error ? error.message : String(error));
      } finally {
        clearTimeout(wait);
        clearTimeout(long);
        unfollow();
        // Whatever was being loaded into the project has arrived or failed.
        session.expecting = false;
        slow?.done();
        setBusy(false);
        release();
      }
    },
    [sessionRef, tasksRef, lock, setBusy, setView, say, cancelBuild],
  );
}
