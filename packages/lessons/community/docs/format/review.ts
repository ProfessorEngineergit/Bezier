/**
 * What the review queue sends (server/review.ts builds it, client/api.ts reads it). A batch is one
 * author's run of pending changes; each entry is one article with the live text, the change and a
 * line diff of the body.
 */

import type { DocArticle } from './article.js';
import type { DiffLine } from './diff.js';

/** A text field other than the body that the change alters. */
export interface FieldChange {
  field: 'title' | 'area' | 'summary' | 'keywords';
  old: string;
  new: string;
}

export interface ImageChange {
  key: string;
  change: 'added' | 'removed' | 'changed';
}

export interface ReviewChange {
  /** The newest change to this article in the batch: what approving it puts live. */
  seq: number;
  /** Every change to this article in the batch, oldest first; a decision covers all of them. */
  seqs: number[];
  id: string;
  /** `new` when no article with this id is live now. */
  kind: 'new' | 'edit' | 'restore';
  /** For a restore, the version it puts back. */
  restoredFrom?: number;
  createdAt: string;
  old: DocArticle | null;
  new: DocArticle;
  fields: FieldChange[];
  body: DiffLine[];
  images: ImageChange[];
}

export interface ReviewBatch {
  /** The seq of the batch's first change. */
  id: number;
  author: string;
  from: string;
  to: string;
  /** The newest seq in the batch. Sent back with a decision so changes added since are left alone. */
  last: number;
  changes: ReviewChange[];
}
