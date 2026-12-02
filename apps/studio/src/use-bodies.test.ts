import { describe, expect, it } from 'vitest';
import { copyName } from './use-bodies.js';

describe('copyName', () => {
  it('names a copy after its body', () => {
    expect(copyName('Body 1', ['Body 1'])).toBe('Body 1 copy');
  });

  it('counts on while the name is taken', () => {
    expect(copyName('Body 1', ['Body 1', 'Body 1 copy'])).toBe('Body 1 copy 2');
    expect(copyName('Body 1', ['Body 1 copy', 'Body 1 copy 2'])).toBe('Body 1 copy 3');
  });

  it('counts a copy of a copy from the source name', () => {
    expect(copyName('Body 1 copy', ['Body 1', 'Body 1 copy'])).toBe('Body 1 copy 2');
    expect(copyName('Bracket copy 2', ['Bracket copy', 'Bracket copy 2'])).toBe('Bracket copy 3');
  });
});
