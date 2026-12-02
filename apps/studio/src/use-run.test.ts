import { describe, expect, it } from 'vitest';
import { stopOutcome } from './use-run.js';

describe('stopOutcome', () => {
  it('takes back only an edit the stopped change wrote', () => {
    expect(stopOutcome(3, 4)).toBe('undo');
  });

  it('takes back nothing when the change wrote nothing (a rebuild, a project opening)', () => {
    expect(stopOutcome(3, 3)).toBe('nothing');
    expect(stopOutcome(0, 0)).toBe('nothing');
  });

  it('keeps a change that cleared the undo stack, since it cannot be inverted', () => {
    expect(stopOutcome(3, 0)).toBe('kept');
  });
});
