/**
 * Sharing a project: one dialog from the Share button in the title bar or the project's menu on
 * the start page. The first time it asks only for a name and makes the account in the background
 * (share-flow.ts); then it is a link, to edit or to look and comment, ready to copy, with who is
 * in and which links are out below it. A project is shared into a vault of its own, so a link
 * shows this project and nothing else.
 */

import {
  type InviteInfo,
  listViewLinks,
  type Member,
  type VaultHandle,
  type ViewLink,
} from '@bezier/sync';
import { Button } from '@bezier/ui/system';
import { useEffect, useRef, useState } from 'react';
import type { DocumentInfo } from '../boot.js';
import { LibraryDialog } from '../LibraryDialogs.js';
import { Group, Row, Segmented, Select, Switch, TextInput } from '../PrefsControls.js';
import { useCollab } from './CollabProvider.js';
import { links } from './collab-store.js';
import {
  DEFAULT_DAYS,
  INVITE_USES,
  LINK_DAYS,
  type LinkAccess,
  type LinkRights,
  makeLink,
  onDay,
  SHARED_SERVER,
  shareOnItsOwn,
  VIEWER_USES,
} from './share-flow.js';
import type { LocalProjects } from './shared-projects.js';
import { VaultPeople } from './VaultPeople.js';

const ACCESS: readonly (readonly [LinkAccess, string])[] = [
  ['edit', 'Can edit'],
  ['view', 'Can view and comment'],
];

export function ShareDialog({
  doc,
  store,
  onShared,
  onClose,
}: {
  doc: Pick<DocumentInfo, 'id' | 'name'>;
  store: () => LocalProjects | null;
  /** The library changed: the project now has the id `localId`. */
  onShared: (localId: string) => void;
  onClose: () => void;
}) {
  const collab = useCollab();
  const [shared, setShared] = useState<{ vault: VaultHandle; project: string } | null>(null);
  const [members, setMembers] = useState<readonly Member[]>([]);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  /** Counts links made here, so the list of links out below reads them again. */
  const [made, setMade] = useState(0);
  const [first, setFirst] = useState<FirstAnswers>({
    name: collab.config.name,
    own: false,
    server: '',
    code: '',
  });

  // Shown once its vault and people are read (or after a moment at most), so it opens at its size
  // and does not grow in steps under the pointer.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const most = setTimeout(() => setReady(true), 600);
    return () => clearTimeout(most);
  }, []);

  // A project shared before: find its vault, so the dialog opens on its links and people.
  useEffect(() => {
    let live = true;
    void links.get(doc.id).then((link) => {
      const vault = link === undefined ? undefined : collab.vault(link.vault);
      if (!live) return;
      if (link !== undefined && vault !== undefined) setShared({ vault, project: link.project });
      else setReady(true);
    });
    return () => {
      live = false;
    };
  }, [doc.id, collab.vault]);

  const readMembers = async (vault: VaultHandle) =>
    setMembers((await collab.vaultClient().get(vault.id)).members);
  // The links still out, read with the people the first time, as the list below reads them.
  const [out, setOut] = useState<{ invites: readonly InviteInfo[]; views: readonly ViewLink[] }>();
  // biome-ignore lint/correctness/useExhaustiveDependencies: read once per vault
  useEffect(() => {
    if (shared === null) return;
    if (!collab.connected) return setReady(true);
    const client = collab.vaultClient();
    const { vault } = shared;
    void Promise.all([
      client.get(vault.id),
      vault.role === 'reader' ? [] : listViewLinks(client.conn, vault).catch(() => []),
    ])
      .then(([info, views]) => {
        setMembers(info.members);
        setOut({ invites: vault.role === 'admin' ? info.invites : [], views });
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, [shared?.vault.id, collab.connected]);

  const act = async <T,>(work: () => Promise<T>): Promise<T | null> => {
    setBusy(true);
    setProblem(null);
    try {
      return await work();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
      return null;
    } finally {
      setBusy(false);
    }
  };

  /** Shares the project if it is not yet; every link needs a vault to point into. */
  const ensureShared = async () => {
    if (shared !== null) return shared;
    const library = store();
    if (library === null) throw new Error('Projects are not available yet.');
    const client = collab.vaultClient();
    const made = await shareOnItsOwn(
      {
        client,
        conn: client.conn,
        workspace: collab.workspace,
        liveChannel: collab.liveChannel,
        library,
        links,
      },
      doc,
      collab.config.name,
    );
    await collab.refresh();
    onShared(made.localId);
    const next = { vault: made.vault, project: made.project };
    setShared(next);
    return next;
  };

  if (!ready) return null;
  return (
    <LibraryDialog
      actions={
        collab.connected ? (
          <Button onClick={onClose} variant="primary">
            Done
          </Button>
        ) : (
          <>
            <Button onClick={onClose}>Cancel</Button>
            <Button
              disabled={
                busy || first.name.trim() === '' || (first.own && first.server.trim() === '')
              }
              form={FIRST_FORM}
              type="submit"
              variant="primary"
            >
              {busy ? 'Getting ready…' : 'Continue'}
            </Button>
          </>
        )
      }
      label="Share project"
      onClose={onClose}
      restoreFocusTo={null}
      title={`Share “${doc.name}”`}
    >
      <div className="collab-share">
        {problem !== null && (
          <p className="collab-problem" role="alert">
            {problem}
          </p>
        )}
        {!collab.connected ? (
          <FirstTime
            answers={first}
            onChange={setFirst}
            onStart={(...args) => void act(() => collab.quickStart(...args))}
          />
        ) : (
          <>
            <LinkMaker
              busy={busy}
              make={async (access, days, rights) => {
                const link = await act(async () => {
                  const target = await ensureShared();
                  const client = collab.vaultClient();
                  return makeLink(
                    { client, conn: client.conn },
                    { ...target, name: doc.name },
                    access,
                    days,
                    collab.config.name,
                    rights,
                  );
                });
                if (link !== null) setMade((n) => n + 1);
                return link;
              }}
            />
            {collab.config.backedUp === null && <BackupNudge />}
            {shared !== null && (
              <VaultPeople
                key={`${shared.vault.id}:${made}`}
                makers={false}
                members={members}
                out={out}
                onChanged={() => void readMembers(shared.vault).catch(() => {})}
                vault={shared.vault}
              />
            )}
          </>
        )}
      </div>
    </LibraryDialog>
  );
}

/** What the first step asks; kept by the dialog, whose footer holds its buttons. */
interface FirstAnswers {
  name: string;
  own: boolean;
  server: string;
  code: string;
}

const FIRST_FORM = 'share-first';

/** The one question before the first share: what others see you as. */
function FirstTime({
  answers,
  onChange,
  onStart,
}: {
  answers: FirstAnswers;
  onChange: (next: FirstAnswers) => void;
  onStart: (name: string, server?: string, enrollment?: string) => void;
}) {
  const { name, own, server, code } = answers;
  const set = (patch: Partial<FirstAnswers>) => onChange({ ...answers, ...patch });
  return (
    <form
      className="collab-share__first"
      id={FIRST_FORM}
      onSubmit={(event) => {
        event.preventDefault();
        if (own) onStart(name, server, code);
        else onStart(name);
      }}
    >
      <p className="bz-dialog__text">
        People you share with see changes as they are made and can work in it at the same time.
        Everything is encrypted on this computer before it leaves.
      </p>
      <Group label="You">
        <Row label="Your name" note="How others in a shared project see you.">
          <TextInput
            label="Your name"
            maxLength={60}
            onChange={(next) => set({ name: next })}
            placeholder="Johann"
            required
            value={name}
          />
        </Row>
        <Row
          label="Use a server you run"
          note={`Instead of ${SHARED_SERVER}, which anyone may use.`}
        >
          <Switch
            checked={own}
            label="Use a server you run"
            onChange={(next) => set({ own: next })}
          />
        </Row>
        {own && (
          <>
            <Row label="Server">
              <TextInput
                label="Server address"
                onChange={(next) => set({ server: next })}
                placeholder="sync.example.org"
                value={server}
              />
            </Row>
            <Row label="Enrollment code" note="If the server asks for one.">
              <TextInput
                label="Enrollment code"
                onChange={(next) => set({ code: next })}
                value={code}
              />
            </Row>
          </>
        )}
      </Group>
    </form>
  );
}

/** What the link allows and for how long, and the link once it is made. */
function LinkMaker({
  busy,
  make,
}: {
  busy: boolean;
  make: (
    access: LinkAccess,
    days: number,
    rights: LinkRights,
  ) => Promise<{ link: string; expiresAt: string } | null>;
}) {
  const [access, setAccess] = useState<LinkAccess>('edit');
  // Looking: by name by default, so each person can be removed alone; export allowed.
  const [rights, setRights] = useState<LinkRights>({ people: true, export: true });
  const [days, setDays] = useState(DEFAULT_DAYS.edit);
  const [made, setMade] = useState<{ link: string; expiresAt: string; access: LinkAccess } | null>(
    null,
  );
  const [copied, setCopied] = useState(false);
  const field = useRef<HTMLInputElement | null>(null);

  const copy = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      // Clipboard refused (some webviews): the link stays selected to copy by hand.
      field.current?.select();
    }
  };

  const explain =
    access === 'edit'
      ? `Up to ${INVITE_USES} people can join with it and change the model. Each is listed below and can be removed.`
      : rights.people
        ? `Up to ${VIEWER_USES} people can open it, each with a name. They can look and comment, change nothing, and each can be removed below.`
        : 'Anyone with it can look and comment, without a name, and change nothing. Stopping the link stops it for all of them.';
  const reset = () => {
    setMade(null);
    setCopied(false);
  };

  return (
    <Group label="Link" note={explain}>
      <Row label="Whoever has the link">
        <Segmented
          name="link-access"
          onChange={(next) => {
            setAccess(next);
            setDays(DEFAULT_DAYS[next]);
            setMade(null);
            setCopied(false);
          }}
          options={ACCESS}
          value={access}
        />
      </Row>
      {access === 'view' && (
        <>
          <Row label="Who can open it">
            <Segmented
              name="link-people"
              onChange={(next) => {
                setRights({ ...rights, people: next === 'people' });
                reset();
              }}
              options={[
                ['people', 'Only people I let in'],
                ['anyone', 'Anyone with the link'],
              ]}
              value={rights.people ? 'people' : 'anyone'}
            />
          </Row>
          <Row
            label="May export the model"
            note="Bezier hides Export for them. A courtesy, not a lock: whoever can see a model could still copy it."
          >
            <Switch
              checked={rights.export}
              label="May export the model"
              onChange={(next) => {
                setRights({ ...rights, export: next });
                reset();
              }}
            />
          </Row>
        </>
      )}
      <Row label="Ends after">
        <Select
          label="Ends after"
          onChange={(next) => {
            setDays(Number(next));
            setMade(null);
            setCopied(false);
          }}
          options={LINK_DAYS[access].map((d) => [String(d), d === 1 ? 'a day' : `${d} days`])}
          value={String(days)}
        />
      </Row>
      {made === null ? (
        <Row label="">
          <Button
            data-testid="make-share-link"
            disabled={busy}
            variant="primary"
            onClick={() =>
              void make(access, days, rights).then((next) => {
                if (next === null) return;
                setMade({ ...next, access });
                void copy(next.link);
              })
            }
          >
            {busy ? 'Making the link…' : 'Copy link'}
          </Button>
        </Row>
      ) : (
        <Row
          label={copied ? 'Copied' : 'Link'}
          note={`Works until ${onDay(made.expiresAt)}, or until you stop it below.`}
        >
          <span className="collab-inline">
            <TextInput
              className="collab-field--wide"
              data-testid="share-link"
              label="Share link"
              onFocus={(event) => event.currentTarget.select()}
              readOnly
              ref={field}
              value={made.link}
            />
            <Button onClick={() => void copy(made.link)}>Copy</Button>
          </span>
        </Row>
      )}
    </Group>
  );
}

/** Once, while the account lives only on this device: one row, not a section. */
function BackupNudge() {
  const collab = useCollab();
  const [passphrase, setPassphrase] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <>
      <Group label="Account">
        <Row
          label="Save a backup"
          note="Your account lives on this computer only; with a backup you can use it on another."
        >
          <span className="collab-inline">
            <TextInput
              autoComplete="new-password"
              label="Backup passphrase"
              minLength={10}
              onChange={setPassphrase}
              placeholder="10 characters or more"
              type="password"
              value={passphrase}
            />
            <Button
              disabled={passphrase.length < 10}
              onClick={() =>
                void collab
                  .backup(passphrase)
                  .then(() => setProblem(null))
                  .catch((error: unknown) =>
                    setProblem(error instanceof Error ? error.message : String(error)),
                  )
              }
            >
              Save
            </Button>
          </span>
        </Row>
      </Group>
      {problem !== null && (
        <p className="collab-problem" role="alert">
          {problem}
        </p>
      )}
    </>
  );
}
