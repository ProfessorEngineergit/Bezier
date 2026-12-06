import { describe, expect, it } from 'vitest';
import { diffLines } from './diff.js';

const show = (before: string, after: string) =>
  diffLines(before, after).map((l) => `${{ same: ' ', add: '+', remove: '-' }[l.op]}${l.text}`);

describe('diffLines', () => {
  it('marks a changed line as removed and added, and keeps the rest', () => {
    expect(show('a\nb\nc', 'a\nB\nc')).toEqual([' a', '-b', '+B', ' c']);
  });

  it('finds lines moved apart by an insertion', () => {
    expect(show('one\ntwo\nthree', 'one\nnew\ntwo\nthree\nend')).toEqual([
      ' one',
      '+new',
      ' two',
      ' three',
      '+end',
    ]);
  });

  it('handles a new article and an emptied one', () => {
    expect(show('', 'x\ny')).toEqual(['+x', '+y']);
    expect(show('x', '')).toEqual(['-x']);
    expect(show('same', 'same')).toEqual([' same']);
  });
});
