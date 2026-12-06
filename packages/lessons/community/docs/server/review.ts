/**
 * The review queue as the reviewer reads it: pending changes grouped into batches.
 *
 * A batch is one author's run of changes with no gap longer than BATCH_GAP between two of them, so
 * an evening of edits arrives as one batch and the next evening's as another. Inside a batch, the
 * changes to one article are one entry: the newest is what would go live, the earlier ones are the
 * author's own steps towards it. Each entry carries the live article as it is now (`old`), the
 * change (`new`) and a line diff of the body computed here, so the app and the CLI agree.
 *
 * A batch is named by the seq of its first change. Names are stable while that change waits; when a
 * decision splits or empties a batch, the rest regroups under the next first seq.
 */

import { diffLines } from '../format/diff.js';
import type { ImageChange, ReviewBatch, ReviewChange } from '../format/review.js';
import { type Picture, publicArticle, type Submission } from './store.js';

export const BATCH_GAP = 30 * 60_000;

const FIELDS = ['title', 'area', 'summary', 'keywords'] as const;

function imageChanges(old: Submission | null, next: Submission): ImageChange[] {
  const before = old?.images ?? {};
  const out: ImageChange[] = [];
  for (const [key, image] of Object.entries(next.images)) {
    const was = before[key];
    if (was === undefined) out.push({ key, change: 'added' });
    else if (
      was.hash !== image.hash ||
      was.alt !== image.alt ||
      JSON.stringify(was.arrows) !== JSON.stringify(image.arrows)
    )
      out.push({ key, change: 'changed' });
  }
  for (const key of Object.keys(before))
    if (next.images[key] === undefined) out.push({ key, change: 'removed' });
  return out;
}

function entry(
  steps: Submission[],
  live: Submission | null,
  pendingPicture: Picture,
): ReviewChange | null {
  const next = steps.at(-1);
  if (next === undefined) return null;
  return {
    seq: next.seq,
    seqs: steps.map((s) => s.seq),
    id: next.id,
    kind: next.restoredFrom !== null ? 'restore' : live === null ? 'new' : 'edit',
    ...(next.restoredFrom === null ? {} : { restoredFrom: next.restoredFrom }),
    createdAt: next.createdAt,
    old: live === null ? null : publicArticle(live),
    new: publicArticle(next, pendingPicture),
    fields: FIELDS.filter((f) => (live?.[f] ?? '') !== next[f]).map((field) => ({
      field,
      old: live?.[field] ?? '',
      new: next[field],
    })),
    body: diffLines(live?.body ?? '', next.body),
    images: imageChanges(live, next),
  };
}

/** Groups pending changes (any order) into batches, oldest batch first. */
export function batchesOf(
  pending: readonly Submission[],
  live: (id: string) => Submission | null,
  pendingPicture: Picture,
): ReviewBatch[] {
  const runs: Submission[][] = [];
  const sorted = [...pending].sort((a, b) => a.account - b.account || a.seq - b.seq);
  for (const s of sorted) {
    const run = runs.at(-1);
    const previous = run?.at(-1);
    if (
      run !== undefined &&
      previous !== undefined &&
      previous.account === s.account &&
      Date.parse(s.createdAt) - Date.parse(previous.createdAt) <= BATCH_GAP
    )
      run.push(s);
    else runs.push([s]);
  }
  return runs
    .map((run): ReviewBatch => {
      const byArticle = new Map<string, Submission[]>();
      for (const s of run) byArticle.set(s.id, [...(byArticle.get(s.id) ?? []), s]);
      const first = run[0] as Submission;
      const lastRow = run.at(-1) as Submission;
      return {
        id: first.seq,
        author: first.author,
        from: first.createdAt,
        to: lastRow.createdAt,
        last: lastRow.seq,
        changes: [...byArticle.values()]
          .map((steps) => entry(steps, live(steps[0]?.id ?? ''), pendingPicture))
          .filter((c): c is ReviewChange => c !== null),
      };
    })
    .sort((a, b) => a.id - b.id);
}

/**
 * What a decision covers. A batch id decides the batch up to `upTo` (its `last` as the reviewer saw
 * it); a seq decides the article entry that holds it, up to that seq. Null when nothing matches.
 */
export function seqsToDecide(
  batches: readonly ReviewBatch[],
  target: { batch: number; upTo?: number } | { seq: number },
): number[] | null {
  if ('batch' in target) {
    const batch = batches.find((b) => b.id === target.batch);
    if (batch === undefined) return null;
    const limit = target.upTo ?? batch.last;
    return batch.changes.flatMap((c) => c.seqs).filter((seq) => seq <= limit);
  }
  for (const batch of batches)
    for (const change of batch.changes)
      if (change.seqs.includes(target.seq)) return change.seqs.filter((seq) => seq <= target.seq);
  return null;
}
