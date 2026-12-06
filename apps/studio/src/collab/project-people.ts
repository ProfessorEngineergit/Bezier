/**
 * Who belongs to the open shared project, as the title bar shows them: the people here now, once
 * each however many devices they have it open on, then everyone else let in, who is not.
 */

import type { Member, Present } from '@bezier/sync';

export interface HerePerson {
  readonly userId: string;
  readonly name: string;
  /** Editing if any of their devices edits. */
  readonly mode: 'editing' | 'viewing';
  readonly machines: readonly string[];
  /** A key that stays the same while they stay. */
  readonly key: string;
}

export interface AwayPerson {
  readonly userId: string;
  readonly name: string;
  readonly role: Member['role'];
}

export interface ProjectPeople {
  readonly here: readonly HerePerson[];
  readonly away: readonly AwayPerson[];
}

export function projectPeople(
  present: readonly Present[],
  members: readonly Member[],
): ProjectPeople {
  const here = new Map<string, HerePerson>();
  for (const person of present) {
    const seen = here.get(person.userId);
    if (seen === undefined) {
      here.set(person.userId, {
        userId: person.userId,
        name: person.name,
        mode: person.mode,
        machines: [person.machine],
        key: person.device,
      });
    } else {
      here.set(person.userId, {
        ...seen,
        mode: seen.mode === 'editing' || person.mode === 'editing' ? 'editing' : 'viewing',
        machines: seen.machines.includes(person.machine)
          ? seen.machines
          : [...seen.machines, person.machine],
      });
    }
  }
  const away = members
    .filter((member) => !here.has(member.userId))
    .map((member) => ({
      userId: member.userId,
      name: member.name ?? 'Someone',
      role: member.role,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return { here: [...here.values()], away };
}

/**
 * The badges a row shows, and how many fold into "+n". People here come first and may take every
 * place; those not here fill what is left, at most `away` of them.
 */
export function shownPeople(
  people: ProjectPeople,
  places: number,
  away: number,
): { here: readonly HerePerson[]; away: readonly AwayPerson[]; more: number } {
  const shownHere = people.here.slice(0, places);
  const shownAway = people.away.slice(0, Math.min(away, places - shownHere.length));
  return {
    here: shownHere,
    away: shownAway,
    more: people.here.length + people.away.length - shownHere.length - shownAway.length,
  };
}
