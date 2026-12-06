/**
 * Vault members and roles, inviting (link or id), read-only links, and leaving. Removing a member
 * rotates the vault key, so later writes are sealed with a key they never had; what they already
 * have, they keep, and the page says so.
 */

import {
  createViewLink,
  type InviteInfo,
  listViewLinks,
  type Member,
  type Role,
  type VaultHandle,
  type ViewLink,
  withdrawViewLink,
} from '@bezier/sync';
import { Button } from '@bezier/ui/system';
import { useEffect, useRef, useState } from 'react';
import { Group, Row, Select, TextInput } from '../PrefsControls.js';
import { useCollab } from './CollabProvider.js';
import { Person } from './Person.js';
import { onDay } from './share-flow.js';

const ROLES: readonly (readonly [Role, string])[] = [
  ['reader', 'Can view'],
  ['writer', 'Can edit'],
  ['admin', 'Admin'],
];

export function VaultPeople({
  vault,
  members,
  onChanged,
  makers = true,
  out,
}: {
  vault: VaultHandle;
  members: readonly Member[];
  onChanged: () => void;
  /** Links already read by the caller, so the list opens whole and does not grow in. */
  out?:
    | { readonly invites: readonly InviteInfo[]; readonly views: readonly ViewLink[] }
    | undefined;
  /**
   * Whether links are made here. The Share dialog makes them above and passes false: then this
   * lists every link still out, invites too, each with Stop.
   */
  makers?: boolean;
}) {
  const collab = useCollab();
  const collabRef = useRef(collab);
  collabRef.current = collab;
  const me = collab.identity?.userId;
  const isAdmin = vault.role === 'admin';
  const canWrite = vault.role !== 'reader';
  const [role, setRole] = useState<Role>('writer');
  const [invite, setInvite] = useState<string | null>(null);
  const [addId, setAddId] = useState('');
  const [label, setLabel] = useState('');
  const [view, setView] = useState<string | null>(null);
  const [views, setViews] = useState<readonly ViewLink[]>(out?.views ?? []);
  const [invites, setInvites] = useState<readonly InviteInfo[]>(out?.invites ?? []);
  const [problem, setProblem] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `tick` is the trigger to read again
  useEffect(() => {
    if (!canWrite) return;
    let live = true;
    listViewLinks(collabRef.current.vaultClient().conn, vault)
      .then((v) => live && setViews(v))
      .catch(() => undefined);
    if (vault.role === 'admin') {
      collabRef.current
        .vaultClient()
        .get(vault.id)
        .then((info) => live && setInvites(info.invites))
        .catch(() => undefined);
    }
    return () => {
      live = false;
    };
  }, [vault, canWrite, tick]);

  const act = async (action: () => Promise<unknown>) => {
    setProblem(null);
    try {
      await action();
      setTick((n) => n + 1);
      onChanged();
      await collabRef.current.refresh();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
    }
  };
  const client = () => collabRef.current.vaultClient();
  const nameOf = (m: Member) =>
    m.userId === me ? 'You' : (m.name ?? `Someone (${m.userId.slice(0, 6)})`);

  return (
    <div className="collab-people">
      {problem !== null && (
        <p className="collab-problem" role="alert">
          {problem}
        </p>
      )}
      <Group label="People">
        {members.map((m) => (
          <Row
            key={m.userId}
            label={nameOf(m)}
            lead={
              <Person
                name={m.userId === me ? collab.config.name : (m.name ?? 'Someone')}
                self={m.userId === me}
              />
            }
            note={`Since ${onDay(m.addedAt)}`}
          >
            <span className="collab-inline">
              {isAdmin && m.userId !== me ? (
                <Select
                  label={`Role of ${nameOf(m)}`}
                  onChange={(next) => void act(() => client().share(vault, m.userId, next as Role))}
                  options={ROLES}
                  value={m.role}
                />
              ) : (
                // A role nobody here can change is read, not offered as a dead dropdown.
                <span className="collab-role">
                  {ROLES.find(([role]) => role === m.role)?.[1] ?? m.role}
                </span>
              )}
              {isAdmin && m.userId !== me && (
                <Button
                  data-testid="remove-member"
                  onClick={() => void act(() => client().removeMember(vault, m.userId))}
                  variant="danger"
                >
                  Remove
                </Button>
              )}
            </span>
          </Row>
        ))}
      </Group>
      {!makers && (isAdmin || canWrite) && (invites.length > 0 || views.length > 0) && (
        <Group label="Links out" note="Each works until the day shown, or until it is stopped.">
          {invites.map((invite) => (
            <Row
              key={invite.id}
              label={invite.role === 'reader' ? 'Invite to look' : 'Invite to edit'}
              note={`${invite.uses === 1 ? 'One use' : `${invite.uses} uses`} left, until ${onDay(invite.expiresAt)}`}
            >
              <Button
                data-testid="stop-invite"
                onClick={() => void act(() => client().withdrawInvite(vault, invite.id))}
                variant="danger"
              >
                Stop
              </Button>
            </Row>
          ))}
          {views.map((v) => (
            <Row
              key={v.id}
              label={v.label || 'A link to look'}
              note={`Until ${onDay(v.expiresAt)}`}
            >
              <Button
                data-testid="stop-view-link"
                onClick={() => void act(() => withdrawViewLink(client().conn, vault, v.id))}
                variant="danger"
              >
                Stop
              </Button>
            </Row>
          ))}
        </Group>
      )}
      {isAdmin && makers && (
        <Group
          label={makers ? 'Invite' : 'Add someone directly'}
          note={
            makers
              ? 'Send the link through a channel you trust. Whoever opens it can join; the server cannot read the key inside it. One use, valid for seven days.'
              : undefined
          }
        >
          {makers && (
            <Row label="Invite link">
              <span className="collab-inline">
                <Select
                  label="Invite as"
                  onChange={(next) => setRole(next as Role)}
                  options={ROLES}
                  value={role}
                />
                <Button
                  data-testid="make-invite"
                  onClick={() =>
                    void act(async () => setInvite((await client().invite(vault, role)).link))
                  }
                >
                  Make link
                </Button>
              </span>
            </Row>
          )}
          {makers && invite !== null && <LinkRow link={invite} testid="invite-link" />}
          <Row
            label="Someone already on the server"
            note="Their id, from their Collaboration settings."
          >
            <span className="collab-inline">
              <TextInput
                label="Their id"
                onChange={(value) => setAddId(value.trim().toLowerCase())}
                placeholder="32 characters"
                value={addId}
              />
              <Button
                disabled={!/^[0-9a-f]{32}$/.test(addId)}
                onClick={() =>
                  void act(async () => {
                    await client().share(vault, addId, role);
                    setAddId('');
                  })
                }
              >
                Add
              </Button>
            </span>
          </Row>
        </Group>
      )}
      {canWrite && makers && (
        <Group
          label="Read-only links"
          note="Whoever has the link can look at every project in this vault and change none. It stops working when withdrawn, after 30 days, or when the vault’s key changes."
        >
          <Row label="New link">
            <span className="collab-inline">
              <TextInput
                label="What the link is for"
                onChange={(value) => setLabel(value)}
                placeholder="For the client"
                value={label}
              />
              <Button
                data-testid="make-view-link"
                disabled={label.trim() === ''}
                onClick={() =>
                  void act(async () => {
                    const made = await createViewLink(client().conn, vault, {
                      label: label.trim(),
                    });
                    setView(made.link);
                    setLabel('');
                  })
                }
              >
                Make link
              </Button>
            </span>
          </Row>
          {view !== null && <LinkRow link={view} testid="view-link" />}
          {views.map((v) => (
            <Row
              key={v.id}
              label={v.label || 'A read-only link'}
              note={`Until ${onDay(v.expiresAt)}`}
            >
              <Button
                onClick={() => void act(() => withdrawViewLink(client().conn, vault, v.id))}
                variant="danger"
              >
                Withdraw
              </Button>
            </Row>
          ))}
        </Group>
      )}
      {makers && (
        <Group label="Leave">
          <Row label="Leave this vault" note="Someone has to invite you again to come back.">
            <Button
              onClick={() => void act(() => client().removeMember(vault, me ?? '', false))}
              variant="danger"
            >
              Leave
            </Button>
          </Row>
        </Group>
      )}
    </div>
  );
}

function LinkRow({ link, testid }: { link: string; testid: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Row label="Link">
      <span className="collab-inline">
        <TextInput
          label="Link"
          data-testid={testid}
          readOnly
          value={link}
          className="collab-field--wide"
        />
        <Button
          onClick={() => void navigator.clipboard.writeText(link).then(() => setCopied(true))}
        >
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </span>
    </Row>
  );
}
