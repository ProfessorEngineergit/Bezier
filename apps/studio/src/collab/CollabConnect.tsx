/**
 * Connects this device to a server in one of three ways: an invite link, a new account, or an
 * identity restored from a backup. The shared server is filled in, so trying it needs nothing
 * else; anyone running their own types its address instead. Name and machine are asked for first
 * because others will see them.
 */

import { Button } from '@bezier/ui/system';
import { useState } from 'react';
import { Group, Row, TextInput } from '../PrefsControls.js';
import { useCollab } from './CollabProvider.js';

type Way = 'invite' | 'account' | 'backup';

import { SHARED_SERVER } from './share-flow.js';

export { SHARED_SERVER };

const WAYS: readonly (readonly [Way, string, string])[] = [
  ['invite', 'I have an invite link', 'Someone shared a vault with you.'],
  ['account', 'Create an account', 'On the shared server, or on one you run.'],
  ['backup', 'Restore from a backup', 'Use the identity you made on another device.'],
];

export function CollabConnect() {
  const collab = useCollab();
  const [way, setWay] = useState<Way | null>(null);
  const [server, setServer] = useState(SHARED_SERVER);
  const [secret, setSecret] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const connect = async () => {
    setBusy(true);
    setProblem(null);
    try {
      if (way === 'invite') await collab.joinWithInvite(secret);
      else if (way === 'account') await collab.createAccount(server, secret);
      else if (way === 'backup') {
        if (file === null) throw new Error('Choose the backup file.');
        await collab.restore(server, await file.text(), secret);
      }
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Profile />
      <Group label="Connect to a server">
        <div className="prefs-actions collab-ways">
          {WAYS.map(([id, title, detail]) => (
            <button
              aria-pressed={way === id}
              className="prefs-action"
              data-active={way === id ? '' : undefined}
              key={id}
              onClick={() => {
                setWay(id);
                setProblem(null);
                setSecret('');
              }}
              type="button"
            >
              <b>{title}</b>
              <span>{detail}</span>
            </button>
          ))}
        </div>
      </Group>
      {way !== null && (
        <form
          className="collab-form"
          onSubmit={(event) => {
            event.preventDefault();
            void connect();
          }}
        >
          <Group label={WAYS.find(([id]) => id === way)?.[1] ?? ''}>
            {way !== 'invite' && (
              <Row
                label="Server"
                note={
                  server.trim() === SHARED_SERVER
                    ? 'The shared server: anyone can use it, and it only ever sees encrypted data. Or type the address of your own.'
                    : 'Its address, like cad.example.org.'
                }
              >
                <TextInput
                  label="Server"
                  autoComplete="url"
                  onChange={(value) => setServer(value)}
                  placeholder="cad.example.org"
                  required
                  value={server}
                />
              </Row>
            )}
            {way === 'invite' && (
              <Row label="Invite link" note="The whole link, as it was sent to you.">
                <TextInput
                  label="Invite link"
                  onChange={(value) => setSecret(value)}
                  placeholder="https://…/#join=…"
                  required
                  value={secret}
                  className="collab-field--wide"
                />
              </Row>
            )}
            {way === 'account' && (
              <Row
                label="Enrollment code"
                note="Only if the server asks for one. Open servers, like the shared one, do not."
              >
                <TextInput
                  label="Enrollment code"
                  onChange={(value) => setSecret(value)}
                  placeholder="Not needed"
                  type="password"
                  value={secret}
                />
              </Row>
            )}
            {way === 'backup' && (
              <>
                <Row label="Backup file">
                  <input
                    accept=".json,application/json"
                    aria-label="Backup file"
                    onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                    required
                    type="file"
                  />
                </Row>
                <Row label="Passphrase">
                  <TextInput
                    label="Passphrase"
                    onChange={(value) => setSecret(value)}
                    required
                    type="password"
                    value={secret}
                  />
                </Row>
              </>
            )}
          </Group>
          {problem !== null && (
            <p className="collab-problem" role="alert">
              {problem}
            </p>
          )}
          <div className="collab-submit">
            <Button disabled={busy} type="submit" variant="primary">
              {busy ? 'Connecting…' : 'Connect'}
            </Button>
          </div>
        </form>
      )}
    </>
  );
}

/** The user's name and this machine's, as others see them. */
export function Profile() {
  const collab = useCollab();
  const [name, setName] = useState(collab.config.name);
  const [machine, setMachine] = useState(collab.config.machine);
  return (
    <Group
      label="You"
      note="Shown to the people you share with, as in “Alice is editing this on Workshop PC”."
    >
      <Row label="Your name">
        <TextInput
          label="Your name"
          onBlur={() =>
            name.trim() !== collab.config.name && void collab.setProfile({ name: name.trim() })
          }
          onChange={(value) => setName(value)}
          placeholder="Alice"
          value={name}
        />
      </Row>
      <Row
        label="This machine"
        note="Your browser does not say what this computer is called. Name it."
      >
        <TextInput
          label="This machine"
          onBlur={() =>
            machine.trim() !== collab.config.machine &&
            void collab.setProfile({ machine: machine.trim() || collab.config.machine })
          }
          onChange={(value) => setMachine(value)}
          value={machine}
        />
      </Row>
    </Group>
  );
}
