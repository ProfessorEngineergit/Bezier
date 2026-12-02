import { describe, expect, it } from 'vitest';
import { across, branchMap, type MapCommit, shortName } from './branch-map.js';

const main = { name: 'Bracket' };
const lid = { name: 'Bracket (Taller lid)', branchOf: 'p1' };
const holes = { name: 'Bracket (More holes)', branchOf: 'p1' };

// Newest first, as the server gives them.
const commits: MapCommit[] = [
  {
    author: 'u2',
    message: 'Merge Bracket (Taller lid)',
    at: '2026-12-02T12:00',
    tree: { p1: main, b1: lid, b2: holes },
  },
  {
    author: 'u1',
    message: 'Branch More holes',
    at: '2026-12-02T11:00',
    tree: { p1: main, b1: lid, b2: holes },
  },
  {
    author: 'u1',
    message: 'Branch Taller lid',
    at: '2026-12-02T10:00',
    tree: { p1: main, b1: lid },
  },
  { author: 'u1', message: 'Add Bracket', at: '2026-12-02T09:00', tree: { p1: main } },
];
const names = (user: string) => (user === 'u1' ? 'You' : 'Maria');

describe('branchMap', () => {
  it('lists the project first, then its branches as they were started', () => {
    const map = branchMap('b2', commits, [], names);
    expect(map.lines.map((line) => line.name)).toEqual(['Main', 'Taller lid', 'More holes']);
    expect(map.lines[1]?.started).toEqual({ at: '2026-12-02T10:00', by: 'You' });
  });

  it('knows who merged what, and when', () => {
    const map = branchMap('p1', commits, [], names);
    expect(map.lines[1]?.merges).toEqual([{ at: '2026-12-02T12:00', by: 'Maria' }]);
    expect(map.lines[2]?.merges).toEqual([]);
    expect(map.moments).toEqual(['2026-12-02T10:00', '2026-12-02T11:00', '2026-12-02T12:00']);
  });

  it('puts each person on the line they have open', () => {
    const map = branchMap(
      'p1',
      commits,
      [{ name: 'Maria', device: 'd2', project: 'b1', mode: 'editing' }],
      names,
    );
    expect(map.lines[1]?.people.map((p) => p.name)).toEqual(['Maria']);
    expect(map.lines[0]?.people).toEqual([]);
  });

  it('does not invent a start for a branch older than the history', () => {
    const map = branchMap('p1', commits.slice(0, 2), [], names);
    expect(map.lines.find((line) => line.id === 'b1')?.started).toBeNull();
  });
});

describe('shortName and across', () => {
  it('takes the branch name out of the full one', () => {
    expect(shortName('Bracket (Taller lid)', 'Bracket')).toBe('Taller lid');
    expect(shortName('Other', 'Bracket')).toBe('Other');
  });

  it('spaces moments evenly, with now at the right', () => {
    expect(across(['a', 'b', 'c'], 'a')).toBe(0.25);
    expect(across(['a', 'b', 'c'], 'c')).toBe(0.75);
    expect(across(['a'], null)).toBe(0);
  });
});
