/**
 * The docs server operator's tools, run on the server itself:
 *
 *   accounts                          who may write
 *   account-add <name> [author|reviewer] [perDay]   issue a token (shown once)
 *   account-revoke <id>
 *   pending                           changes waiting for review, in batches (review.ts)
 *   diff <seq>                        the text of one waiting change against the live article
 *   approve <b12|12> [note…]          a whole batch (b + its first seq) or one change, live now
 *   reject <b12|12> [note…]           the same, turned down; the author reads the note
 *   history <id>                      every version of an article
 *   remove <id>                       take a live article down
 *   sweep                             delete pictures no article names any more
 *
 * An author's change, a restore included, waits here until it is approved; a reviewer's goes live
 * at once. Every version is kept, and rejecting marks a change, it never deletes one.
 */

import type { ReviewChange } from '../format/review.js';
import { readDocsConfig } from './config.js';
import { batchesOf, seqsToDecide } from './review.js';
import { DocsStore } from './store.js';

const store = new DocsStore(readDocsConfig().dataDir);
const [command, first, second, third, ...more] = process.argv.slice(2);
const batches = () =>
  batchesOf(
    store.pending(),
    (id) => store.live(id),
    (hash) => hash,
  );
const counted = (c: ReviewChange, op: 'add' | 'remove') => c.body.filter((l) => l.op === op).length;

function decide(decision: 'approved' | 'rejected') {
  const match = /^(b?)(\d+)$/.exec(first ?? '');
  const note = [second, third, ...more].filter((w) => w !== undefined).join(' ');
  const seqs =
    match?.[2] === undefined
      ? null
      : seqsToDecide(
          batches(),
          match[1] === 'b' ? { batch: Number(match[2]) } : { seq: Number(match[2]) },
        );
  if (seqs === null || seqs.length === 0) {
    console.log('Nothing waiting under that name. See `pending`.');
    return;
  }
  const done = store.decide(seqs, decision, note, 'operator');
  console.log(`${decision}: ${done.join(', ')}`);
}

switch (command) {
  case 'accounts':
    console.table(store.accounts());
    break;
  case 'account-add': {
    if (first === undefined) throw new Error('Give the account a name.');
    const role = second === 'reviewer' ? 'reviewer' : 'author';
    const { account, token } = store.createAccount(
      first,
      role,
      third === undefined ? 10 : Number(third),
    );
    console.log(`Account ${account.id} “${account.name}” (${role}). Token (shown once):\n${token}`);
    break;
  }
  case 'account-revoke':
    console.log(store.revokeAccount(Number(first)) ? 'Revoked.' : 'No such account.');
    break;
  case 'pending': {
    const waiting = batches();
    if (waiting.length === 0) {
      console.log('Nothing waiting for review.');
      break;
    }
    console.table(
      waiting.flatMap((b) =>
        b.changes.map((c) => ({
          batch: `b${b.id}`,
          author: b.author,
          from: b.from.slice(0, 16),
          seq: c.seq,
          article: c.id,
          kind: c.kind,
          lines: `+${counted(c, 'add')} -${counted(c, 'remove')}`,
          fields: c.fields.map((f) => f.field).join(' '),
          pictures: c.images.map((i) => `${i.change} ${i.key}`).join(', '),
        })),
      ),
    );
    break;
  }
  case 'diff': {
    const change = batches()
      .flatMap((b) => b.changes)
      .find((c) => c.seqs.includes(Number(first)));
    if (change === undefined) {
      console.log('No waiting change with that seq.');
      break;
    }
    for (const f of change.fields) console.log(`${f.field}: ${f.old} → ${f.new}`);
    for (const line of change.body)
      console.log(`${{ same: ' ', add: '+', remove: '-' }[line.op]} ${line.text}`);
    break;
  }
  case 'approve':
    decide('approved');
    break;
  case 'reject':
    decide('rejected');
    break;
  case 'history':
    console.table(first === undefined ? [] : store.history(first));
    break;
  case 'remove':
    console.log(
      first !== undefined && store.remove(first) ? 'Taken down.' : 'No such live article.',
    );
    break;
  case 'sweep':
    console.log(`${await store.sweep()} pictures deleted.`);
    break;
  default:
    console.log('See the list at the top of cli.ts.');
}
store.close();
