/**
 * A line diff of two article bodies, for the review of a wiki change. Computed on the server so
 * the app and the operator's CLI show the same thing.
 *
 * Longest common subsequence over lines, after the common start and end are cut off. Bodies are at
 * most 60 000 characters; if the changed middle is still too large for the table, the whole middle
 * is shown as removed and added, which is correct, only less precise.
 */

export interface DiffLine {
  op: 'same' | 'add' | 'remove';
  text: string;
}

const MAX_CELLS = 4_000_000;

export function diffLines(before: string, after: string): DiffLine[] {
  const a = before === '' ? [] : before.split('\n');
  const b = after === '' ? [] : after.split('\n');
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start += 1;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA -= 1;
    endB -= 1;
  }
  const same = (text: string): DiffLine => ({ op: 'same', text });
  const head = a.slice(0, start).map(same);
  const tail = a.slice(endA).map(same);
  const midA = a.slice(start, endA);
  const midB = b.slice(start, endB);
  return [...head, ...middle(midA, midB), ...tail];
}

function middle(a: string[], b: string[]): DiffLine[] {
  const removed = a.map((text): DiffLine => ({ op: 'remove', text }));
  const added = b.map((text): DiffLine => ({ op: 'add', text }));
  if (a.length === 0 || b.length === 0 || (a.length + 1) * (b.length + 1) > MAX_CELLS)
    return [...removed, ...added];
  // lengths[i * w + j] is the LCS length of a[i..] and b[j..].
  const w = b.length + 1;
  const lengths = new Uint32Array((a.length + 1) * w);
  for (let i = a.length - 1; i >= 0; i -= 1)
    for (let j = b.length - 1; j >= 0; j -= 1)
      lengths[i * w + j] =
        a[i] === b[j]
          ? (lengths[(i + 1) * w + j + 1] ?? 0) + 1
          : Math.max(lengths[(i + 1) * w + j] ?? 0, lengths[i * w + j + 1] ?? 0);
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    const left = a[i] ?? '';
    const right = b[j] ?? '';
    if (left === right) {
      out.push({ op: 'same', text: left });
      i += 1;
      j += 1;
    } else if ((lengths[(i + 1) * w + j] ?? 0) >= (lengths[i * w + j + 1] ?? 0)) {
      out.push({ op: 'remove', text: left });
      i += 1;
    } else {
      out.push({ op: 'add', text: right });
      j += 1;
    }
  }
  for (; i < a.length; i += 1) out.push({ op: 'remove', text: a[i] ?? '' });
  for (; j < b.length; j += 1) out.push({ op: 'add', text: b[j] ?? '' });
  return out;
}
