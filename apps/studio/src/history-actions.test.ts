import { describe, expect, it, vi } from 'vitest';
import { stepActions } from './history-actions.js';

const step = { id: 's', name: 'Extrude', isSketch: false, suppressed: false, index: 0, count: 3 };
const on = () => ({
  edit: vi.fn(),
  rename: vi.fn(),
  setSuppressed: vi.fn(),
  move: vi.fn(),
  rollBack: vi.fn(),
  remove: vi.fn(),
});

describe('stepActions', () => {
  it('lists every action of a step, delete last', () => {
    expect(stepActions(step, on()).map((a) => a.id)).toEqual([
      'rename',
      'move-up',
      'move-down',
      'roll-back',
      'suppress',
      'delete',
    ]);
  });

  it('opens a sketch first, and says why the first step cannot move up', () => {
    const actions = stepActions({ ...step, isSketch: true }, on());
    expect(actions[0]?.id).toBe('edit');
    expect(actions.find((a) => a.id === 'move-up')?.disabled).toBe('It is the first step.');
    expect(actions.find((a) => a.id === 'move-down')?.disabled).toBeUndefined();
  });

  it('rolls back to just after the step and turns an off step on', () => {
    const handlers = on();
    const actions = stepActions({ ...step, index: 1, suppressed: true }, handlers);
    actions.find((a) => a.id === 'roll-back')?.run();
    expect(handlers.rollBack).toHaveBeenCalledWith(2);
    const turn = actions.find((a) => a.id === 'suppress');
    expect(turn?.label).toBe('Turn on');
    turn?.run();
    expect(handlers.setSuppressed).toHaveBeenCalledWith('s', false);
  });

  it('leaves out moving and rolling back where the list cannot do them', () => {
    const { move: _m, rollBack: _r, ...rest } = on();
    const ids = stepActions(step, rest).map((a) => a.id);
    expect(ids).not.toContain('move-up');
    expect(ids).not.toContain('roll-back');
  });
});
