/**
 * Writes the test identities (alice, bob, carol, dave as members, mallory as the attacker, eve as
 * a member who gets removed) to test/fixtures/identities/. Run once; the files are committed so
 * every run and every agent uses the same keys. They are test keys and open nothing real.
 *
 *   node test/make-fixtures.ts
 */

import { writeFile } from 'node:fs/promises';
import { exportIdentity, newIdentity } from '../protocol/identity.ts';

export const NAMES = ['alice', 'bob', 'carol', 'dave', 'mallory', 'eve'] as const;

for (const name of NAMES) {
  const file = new URL(`./fixtures/identities/${name}.json`, import.meta.url);
  await writeFile(file, `${await exportIdentity(await newIdentity())}\n`);
  console.log(`wrote ${name}`);
}
