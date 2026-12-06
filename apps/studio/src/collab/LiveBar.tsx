/**
 * A shared project in the title bar. After the name, what applies only sometimes: the branch
 * ("/ Taller lid", nothing on Main), "view only", "offline". Beside Share, the project's people:
 * those here in their colour, then those let in but not here, in grey. Pointing at them (or
 * focusing them) unfolds everyone, by name and machine.
 */

import { useCollab } from './CollabProvider.js';
import { Person } from './Person.js';
import { type ProjectPeople, projectPeople, shownPeople } from './project-people.js';

/** What the History panel listens for to open on the lines. */
export const OPEN_LINES = 'bezier:open-lines';

/**
 * A branch is named "Bracket (Taller lid)". The bar shows "Bracket" and the branch after it, so the
 * branch is not named twice; `full` puts the branch back on a new name typed in the bar.
 */
export function useBranchTitle(shown: string | undefined) {
  const name = shown ?? 'Untitled Project';
  const line = useCollab().openProject?.line ?? null;
  const suffix = line === null ? '' : ` (${line})`;
  const bare = suffix !== '' && name.endsWith(suffix) ? name.slice(0, -suffix.length) : name;
  return { name: bare, full: (typed: string) => (bare === name ? typed : `${typed}${suffix}`) };
}

export function ProjectState() {
  const project = useCollab().openProject;
  if (project === null) return null;
  return (
    <>
      {project.line !== null && (
        <button
          className="collab-line"
          data-testid="project-line"
          data-tip="Lines of this project"
          onClick={() => window.dispatchEvent(new CustomEvent(OPEN_LINES))}
          type="button"
        >
          <span aria-hidden="true" className="collab-line__slash">
            /
          </span>
          <span className="collab-line__name">{project.line}</span>
        </button>
      )}
      {project.readOnly && (
        <span className="collab-state" data-testid="project-state">
          View only
        </span>
      )}
      {project.status === 'offline' && (
        <span
          className="collab-state"
          data-offline=""
          data-testid="project-state"
          data-tip="Your changes wait on this device."
        >
          Offline
        </span>
      )}
    </>
  );
}

/** Badges before the rest fold into "+n", and how many of them may be grey. */
const PLACES = 5;
const AWAY = 2;

export function usePeople(): ProjectPeople | null {
  const project = useCollab().openProject;
  if (project === null) return null;
  return projectPeople(project.present, project.members);
}

export function PresenceAvatars() {
  const people = usePeople();
  if (people === null || people.here.length + people.away.length === 0) return null;
  const shown = shownPeople(people, PLACES, AWAY);
  const label = [
    people.here.length > 0
      ? `Here: ${people.here.map((p) => p.name).join(', ')}`
      : 'Nobody else here',
    people.away.length > 0 ? `Not here: ${people.away.map((p) => p.name).join(', ')}` : null,
  ]
    .filter((part) => part !== null)
    .join('. ');
  return (
    <div className="collab-avatars" data-testid="project-people">
      {/* Focusing the badges unfolds the list, as pointing at them does. */}
      <button aria-label={label} className="collab-avatars__row" type="button">
        {shown.here.map((person) => (
          <Person key={person.key} mode={person.mode} name={person.name} />
        ))}
        {shown.here.length > 0 && shown.away.length > 0 && (
          <span aria-hidden="true" className="collab-avatars__gap" />
        )}
        {shown.away.map((person) => (
          <Person away key={person.userId} name={person.name} />
        ))}
        {shown.more > 0 && <b className="collab-person collab-avatars__more">+{shown.more}</b>}
      </button>
      <div className="collab-avatars__list">
        <ul className="bz-glass">
          {people.here.map((person, index) => (
            <li key={person.key} style={{ ['--i' as string]: index }}>
              <Person mode={person.mode} name={person.name} />
              <span>
                {person.name}
                <small>
                  {person.mode === 'viewing' ? 'Looking' : 'Editing'} on{' '}
                  {person.machines.join(', ')}
                </small>
              </span>
            </li>
          ))}
          {people.away.map((person, index) => (
            <li
              data-away=""
              key={person.userId}
              style={{ ['--i' as string]: people.here.length + index }}
            >
              <Person away name={person.name} />
              <span>
                {person.name}
                <small>{person.role === 'reader' ? 'Can view, not here' : 'Not here'}</small>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
