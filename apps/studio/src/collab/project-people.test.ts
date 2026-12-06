import type { Member, Present } from '@bezier/sync';
import { describe, expect, it } from 'vitest';
import { projectPeople, shownPeople } from './project-people.js';

const here = (userId: string, name: string, device: string, extra: Partial<Present> = {}) =>
  ({
    userId,
    name,
    device,
    machine: `${name}'s Mac`,
    mode: 'editing',
    project: 'p1',
    branch: 'main',
    since: '2026-12-06T10:00:00Z',
    self: false,
    ...extra,
  }) as Present;

const member = (userId: string, name: string | null, role: Member['role'] = 'writer'): Member => ({
  userId,
  name,
  role,
  addedAt: '2026-12-01T10:00:00Z',
});

describe('projectPeople', () => {
  it('counts someone once however many devices they have the project open on', () => {
    const people = projectPeople(
      [
        here('u1', 'Lena', 'd1', { mode: 'viewing', machine: 'Mac' }),
        here('u1', 'Lena', 'd2', { mode: 'editing', machine: 'iPad' }),
      ],
      [],
    );
    expect(people.here).toHaveLength(1);
    expect(people.here[0]).toMatchObject({ mode: 'editing', machines: ['Mac', 'iPad'], key: 'd1' });
  });

  it('lists members who are not here, by name, without those who are', () => {
    const people = projectPeople(
      [here('u1', 'Lena', 'd1')],
      [member('u1', 'Lena'), member('u3', 'Chris', 'reader'), member('u2', null)],
    );
    expect(people.away.map((p) => p.name)).toEqual(['Chris', 'Someone']);
    expect(people.away[0]?.role).toBe('reader');
  });
});

describe('shownPeople', () => {
  const people = projectPeople(
    [here('a', 'A', '1'), here('b', 'B', '2'), here('c', 'C', '3')],
    ['d', 'e', 'f', 'g'].map((id) => member(id, id.toUpperCase())),
  );

  it('fills the places with people here first, and at most two who are not', () => {
    const shown = shownPeople(people, 5, 2);
    expect(shown.here).toHaveLength(3);
    expect(shown.away.map((p) => p.name)).toEqual(['D', 'E']);
    expect(shown.more).toBe(2);
  });

  it('gives every place to people here when there are enough of them', () => {
    const shown = shownPeople(people, 2, 2);
    expect(shown.here).toHaveLength(2);
    expect(shown.away).toHaveLength(0);
    expect(shown.more).toBe(5);
  });
});
