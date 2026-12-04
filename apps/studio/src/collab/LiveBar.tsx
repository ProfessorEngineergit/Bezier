/**
 * A shared project in the title bar. After the name, which line it is (Main or a branch), with
 * "offline" or "view only" only when that applies; a click opens the lines in the History panel.
 * Before Comments, who else is here: up to three badges and "+n". Pointing at them (or focusing
 * them) spreads the badges and unfolds everyone under them, by name and machine.
 */

import { useCollab } from './CollabProvider.js';
import { Person } from './Person.js';

/** What the History panel listens for to open on the lines. */
export const OPEN_LINES = 'bezier:open-lines';

export function LineChip() {
  const project = useCollab().openProject;
  if (project === null) return null;
  const notes = [
    project.status === 'offline' ? 'offline' : null,
    project.readOnly ? 'view only' : null,
  ].filter((note) => note !== null);
  return (
    <button
      className="collab-line"
      data-offline={project.status === 'offline' ? '' : undefined}
      data-testid="project-line"
      data-tip={
        project.status === 'offline'
          ? 'Offline. Your changes wait on this device.'
          : 'Lines of this project'
      }
      onClick={() => window.dispatchEvent(new CustomEvent(OPEN_LINES))}
      type="button"
    >
      <span className="collab-line__name">{project.line ?? 'Main'}</span>
      {notes.map((note) => (
        <span className="collab-line__note" key={note}>
          {note}
        </span>
      ))}
    </button>
  );
}

/** Badges shown before the rest folds into "+n". */
const SHOWN = 3;

export function PresenceAvatars() {
  const project = useCollab().openProject;
  if (project === null || project.present.length === 0) return null;
  const people = project.present;
  const more = people.length - SHOWN;
  return (
    <div className="collab-avatars" data-testid="project-people">
      {/* Focusing the badges unfolds the list, as pointing at them does. */}
      <button
        aria-label={`Here: ${people.map((person) => person.name).join(', ')}`}
        className="collab-avatars__row"
        type="button"
      >
        {people.slice(0, SHOWN).map((person) => (
          <Person key={person.device} mode={person.mode} name={person.name} />
        ))}
        {more > 0 && <b className="collab-person collab-avatars__more">+{more}</b>}
      </button>
      <div className="collab-avatars__list">
        <ul className="bz-glass">
          {people.map((person, index) => (
            <li key={person.device} style={{ ['--i' as string]: index }}>
              <Person mode={person.mode} name={person.name} />
              <span>
                {person.name}
                <small>
                  {person.mode === 'viewing' ? 'Looking' : 'Editing'} on {person.machine}
                </small>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
