import { describe, expect, it, vi } from 'vitest';
import { letNibAsk, type Question } from './ask-question.js';
import { followSlowWork, slowWork, stallQuestion, stepLine } from './slow-work.js';

vi.mock('@tauri-apps/api/core', () => ({ isTauri: () => false, invoke: vi.fn() }));

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const step = { done: 3, total: 7, name: 'Fillet 2' };

function fakeTask() {
  const calls: { fraction: number; phase?: string }[] = [];
  return {
    calls,
    task: {
      progress: (fraction: number, detail?: { phase?: string }) =>
        calls.push({ fraction, ...(detail?.phase === undefined ? {} : { phase: detail.phase }) }),
      done: () => {},
    },
  };
}

/** Nib's card, answered by the test; `pending` holds the open question. */
function fakeNib() {
  const open: { question: Question; answer: (yes: boolean) => void }[] = [];
  const stop = letNibAsk(
    (question) =>
      new Promise<boolean>((answer) => {
        open.push({ question, answer });
        question.signal?.addEventListener('abort', () => answer(false));
      }),
  );
  return { open, stop };
}

describe('what Nib says while a change takes long', () => {
  it('names the step counted from one, and nothing for a model of one step', () => {
    expect(stepLine(step)).toBe('Fillet 2 · 4 of 7');
    expect(stepLine({ done: 0, total: 1, name: 'Import' })).toBeUndefined();
    expect(stepLine(null)).toBeUndefined();
  });

  it('asks with what is built, and names the model when no step has started', () => {
    expect(stallQuestion(step)).toEqual({
      title: 'Fillet 2 is taking unusually long.',
      message: '3 of 7 steps are built, and the engine is still working.',
      yes: 'Stop and go back',
      no: 'Keep waiting',
    });
    expect(stallQuestion(null).title).toBe('The model is taking unusually long.');
  });
});

describe('following a slow change', () => {
  it('keeps the island task on the step the rebuild is on', () => {
    slowWork.reset();
    const { calls, task } = fakeTask();
    const unfollow = followSlowWork(task, () => true);
    slowWork.step(step);
    expect(calls.at(-1)).toEqual({ fraction: 3 / 7, phase: 'Fillet 2 · 4 of 7' });
    unfollow();
  });

  it('asks once per reported silence, and stops only when told to', async () => {
    slowWork.reset();
    const nib = fakeNib();
    const stop = vi.fn(() => true);
    const unfollow = followSlowWork(fakeTask().task, stop);
    slowWork.step(step);
    slowWork.stall({ method: 'fillet', silentMs: 10_000 });
    slowWork.step(step);
    expect(nib.open).toHaveLength(1);
    expect(nib.open[0]?.question.title).toBe('Fillet 2 is taking unusually long.');

    nib.open[0]?.answer(false);
    await tick();
    expect(stop).not.toHaveBeenCalled();

    // Twice the silence: asked again; this time Stop.
    slowWork.stall({ method: 'fillet', silentMs: 20_000 });
    expect(nib.open).toHaveLength(2);
    nib.open[1]?.answer(true);
    await tick();
    expect(stop).toHaveBeenCalledOnce();
    unfollow();
    nib.stop();
  });

  it('withdraws an open question when the engine speaks again', async () => {
    slowWork.reset();
    const nib = fakeNib();
    const stop = vi.fn(() => true);
    const unfollow = followSlowWork(fakeTask().task, stop);
    slowWork.stall({ method: 'fillet', silentMs: 10_000 });
    const signal = nib.open[0]?.question.signal;
    slowWork.stall(null);
    expect(signal?.aborted).toBe(true);
    await tick();
    expect(stop).not.toHaveBeenCalled();
    unfollow();
    nib.stop();
  });
});
