/**
 * The start page sidebar's Shared section: Collaboration first, always there so it can be switched
 * on, then every vault this device can open and a way to open an invite or read-only link.
 */

import { parseInviteLink } from '@bezier/sync';
import { ImportIcon, PartIcon, PeopleIcon } from '@bezier/ui';
import { useState } from 'react';
import { TextInput } from '../PrefsControls.js';
import { useCollab } from './CollabProvider.js';

export function SharedSection({
  active,
  onOpen,
  collaboration,
  onCollaboration,
}: {
  /** The selected vault, or null. */
  active: string | null;
  onOpen: (vault: string) => void;
  /** Whether the Collaboration page is open. */
  collaboration: boolean;
  onCollaboration: () => void;
}) {
  const collab = useCollab();
  const [pasting, setPasting] = useState(false);
  const [link, setLink] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const on = collab.config.enabled;
  const all = [
    ...collab.vaults.map((vault) => ({ vault, link: false })),
    ...collab.links
      .filter((l) => !collab.vaults.some((v) => v.id === l.id))
      .map((vault) => ({ vault, link: true })),
  ];

  return (
    <section aria-label="Shared" className="library-sidebar__section">
      <header>
        <span>Shared</span>
        {on && (
          <button
            aria-label="Open a shared link"
            onClick={() => setPasting((p) => !p)}
            data-tip="Open a shared link"
            type="button"
          >
            <ImportIcon />
          </button>
        )}
      </header>
      {on && pasting && (
        <form
          className="collab-paste"
          onSubmit={(event) => {
            event.preventDefault();
            setProblem(null);
            // An invite makes this device a member; a read-only link only allows viewing.
            void (
              parseInviteLink(link.trim()) !== null
                ? collab.joinWithInvite(link.trim())
                : collab.openLink(link)
            )
              .then((vault) => {
                void collab.refresh();
                setLink('');
                setPasting(false);
                onOpen(vault.id);
              })
              .catch((error: unknown) =>
                setProblem(error instanceof Error ? error.message : String(error)),
              );
          }}
        >
          <TextInput
            label="Shared link"
            onChange={setLink}
            placeholder="Paste an invite or a read-only link"
            value={link}
          />
          {problem !== null && <small className="collab-problem">{problem}</small>}
        </form>
      )}
      <div className="library-folder-list">
        <button
          className="library-nav__item"
          data-active={collaboration ? '' : undefined}
          onClick={onCollaboration}
          type="button"
        >
          <PeopleIcon />
          <span>Collaboration</span>
        </button>
        {on &&
          all.map(({ vault, link: viaLink }) => (
            <button
              className="library-nav__item"
              data-active={active === vault.id ? '' : undefined}
              data-testid="shared-vault"
              key={vault.id}
              onClick={() => onOpen(vault.id)}
              type="button"
            >
              <PartIcon />
              <span>{vault.name}</span>
              {viaLink && <small>View only</small>}
            </button>
          ))}
      </div>
    </section>
  );
}
