/** Client for the wiki API (server/http.ts). */

import type { Arrow, DocArea, DocArticle } from '../format/article.js';
import type { ReviewBatch } from '../format/review.js';

export type { DiffLine } from '../format/diff.js';
export type { FieldChange, ImageChange, ReviewBatch, ReviewChange } from '../format/review.js';

type Fetch = typeof fetch;

export interface DocsSource {
  /** The store's docs endpoint, e.g. `https://community.example.org/docs`. */
  url: string;
  name: string;
}

export interface Page {
  articles: DocArticle[];
  next?: string;
}

/** A change to publish: the article plus each picture's bytes and arrows. */
export interface Outgoing {
  article: {
    id: string;
    title: string;
    area: DocArea;
    summary: string;
    keywords: string;
    body: string;
  };
  images: Record<string, { data: string; alt: string; arrows: readonly Arrow[] }>;
}

async function call(
  source: DocsSource,
  path: string,
  options: { token?: string; payload?: unknown; signal?: AbortSignal; fetchImpl?: Fetch } = {},
): Promise<unknown> {
  return (await request(source, path, options)).json().catch(() => null);
}

async function request(
  source: DocsSource,
  path: string,
  options: { token?: string; payload?: unknown; signal?: AbortSignal; fetchImpl?: Fetch } = {},
): Promise<Response> {
  const { token, payload, signal, fetchImpl = fetch } = options;
  let response: Response;
  try {
    response = await fetchImpl(`${source.url}${path}`, {
      ...(signal === undefined ? {} : { signal }),
      ...(payload === undefined ? {} : { method: 'POST', body: JSON.stringify(payload) }),
      headers: {
        ...(token === undefined ? {} : { Authorization: `Bearer ${token}` }),
        ...(payload === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new Error(`${source.name} did not answer. Check your connection and try again.`);
  }
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    const sentence = (body as { error?: unknown } | null)?.error;
    throw new Error(typeof sentence === 'string' ? sentence : `${source.name} refused that.`);
  }
  return response;
}

/** Resolves server picture paths to loadable URLs. */
function resolve(source: DocsSource, article: DocArticle, picturePath = ''): DocArticle {
  return {
    ...article,
    images: Object.fromEntries(
      Object.entries(article.images).map(([key, image]) => [
        key,
        { ...image, src: `${source.url}${picturePath}${image.src}` },
      ]),
    ),
  };
}

export async function listDocs(
  source: DocsSource,
  query: { q?: string; cursor?: string },
  signal?: AbortSignal,
  fetchImpl?: Fetch,
): Promise<Page> {
  const params = new URLSearchParams();
  if (query.q !== undefined && query.q.trim() !== '') params.set('q', query.q.trim());
  if (query.cursor !== undefined) params.set('cursor', query.cursor);
  const page = (await call(source, `/v1/docs?${params}`, {
    ...(signal === undefined ? {} : { signal }),
    ...(fetchImpl === undefined ? {} : { fetchImpl }),
  })) as Page;
  return {
    articles: page.articles.map((article) => resolve(source, article)),
    ...(page.next === undefined ? {} : { next: page.next }),
  };
}

/** Fetches a single article by id, e.g. for a link to one not in the loaded list. */
export async function getDoc(
  source: DocsSource,
  id: string,
  fetchImpl?: Fetch,
): Promise<DocArticle> {
  const article = (await call(source, `/v1/docs/${encodeURIComponent(id)}`, {
    ...(fetchImpl === undefined ? {} : { fetchImpl }),
  })) as DocArticle;
  return resolve(source, article);
}

export type Role = 'author' | 'reviewer';

export async function whoAmI(
  source: DocsSource,
  token: string,
): Promise<{ name: string; role: Role }> {
  return (await call(source, '/v1/me', { token })) as { name: string; role: Role };
}

/** Whether this token may review: the app shows the review screen only then. */
export async function isReviewer(source: DocsSource, token: string): Promise<boolean> {
  return (await whoAmI(source, token)).role === 'reviewer';
}

/**
 * What became of a change. `pending` waits for a reviewer; `approved` is or was live (`superseded`
 * once a later version replaced it); `rejected` was turned down or taken down, with the note.
 */
export type ChangeStatus = 'pending' | 'approved' | 'rejected' | 'superseded';

/** The answer to sending a change or a restore: live at once for a reviewer, else pending. */
export interface Sent {
  id: string;
  seq: number;
  status: 'pending' | 'approved';
}

export async function sendArticle(
  source: DocsSource,
  token: string,
  outgoing: Outgoing,
): Promise<Sent> {
  return (await call(source, '/v1/docs', { token, payload: outgoing })) as Sent;
}

/** One of the caller's own changes, newest first in `myArticles`. */
export interface MyChange {
  seq: number;
  id: string;
  title: string;
  status: ChangeStatus;
  /** The reviewer's note, if any; `taken down` for a removed article. */
  note: string;
  createdAt: string;
  decidedAt: string | null;
  restoredFrom?: number;
}

export async function myArticles(source: DocsSource, token: string): Promise<MyChange[]> {
  const body = (await call(source, '/v1/mine', { token })) as { articles: MyChange[] };
  return body.articles;
}

/** The caller's newest change to one article, e.g. so the editor can say it is waiting. */
export async function myLatestChange(
  source: DocsSource,
  token: string,
  id: string,
): Promise<MyChange | null> {
  return (await myArticles(source, token)).find((change) => change.id === id) ?? null;
}

/**
 * The review queue, reviewer tokens only. Picture `src` values are resolved like an article's;
 * pending ones (under `/v1/review/images/`) need the token, so load them with `reviewPicture`.
 */
export async function pendingBatches(source: DocsSource, token: string): Promise<ReviewBatch[]> {
  const body = (await call(source, '/v1/review', { token })) as { batches: ReviewBatch[] };
  return body.batches.map((batch) => ({
    ...batch,
    changes: batch.changes.map((change) => ({
      ...change,
      old: change.old === null ? null : resolve(source, change.old),
      new: resolve(source, change.new),
    })),
  }));
}

/** A picture of a pending change, fetched with the reviewer's token. */
export async function reviewPicture(source: DocsSource, token: string, src: string): Promise<Blob> {
  const path = src.startsWith(source.url) ? src.slice(source.url.length) : src;
  return (await request(source, path, { token })).blob();
}

export interface Decided {
  /** The seqs this decision moved out of pending. */
  decided: number[];
  status: 'approved' | 'rejected';
}

/**
 * Approves or rejects a whole batch. Pass the batch's `last` as shown, so changes the author sent
 * after the reviewer opened it stay pending. The note is what the author reads in `myArticles`.
 */
export async function decideBatch(
  source: DocsSource,
  token: string,
  batch: Pick<ReviewBatch, 'id' | 'last'>,
  decision: 'approve' | 'reject',
  note = '',
): Promise<Decided> {
  return (await call(source, `/v1/review/batches/${batch.id}/${decision}`, {
    token,
    payload: { note, upTo: batch.last },
  })) as Decided;
}

/** Approves or rejects one entry of a batch, by its `seq` (its earlier steps go with it). */
export async function decideChange(
  source: DocsSource,
  token: string,
  seq: number,
  decision: 'approve' | 'reject',
  note = '',
): Promise<Decided> {
  return (await call(source, `/v1/review/changes/${seq}/${decision}`, {
    token,
    payload: { note },
  })) as Decided;
}

/** An entry in an article's version history. */
export interface Version {
  seq: number;
  author: string;
  title: string;
  createdAt: string;
  /** `approved` for the live version, `superseded` for older ones. */
  status: string;
}

export async function historyOf(source: DocsSource, id: string): Promise<Version[]> {
  const body = (await call(source, `/v1/docs/${encodeURIComponent(id)}/history`)) as {
    versions: Version[];
  };
  return body.versions;
}

export async function versionOf(source: DocsSource, id: string, seq: number): Promise<DocArticle> {
  const article = (await call(
    source,
    `/v1/docs/${encodeURIComponent(id)}/versions/${seq}`,
  )) as DocArticle;
  return resolve(source, article);
}

/**
 * Restores an earlier version as a new change by the caller: live at once for a reviewer, pending
 * for an author.
 */
export async function restoreVersion(
  source: DocsSource,
  token: string,
  id: string,
  seq: number,
): Promise<Sent> {
  return (await call(source, `/v1/docs/${encodeURIComponent(id)}/restore`, {
    token,
    payload: { seq },
  })) as Sent;
}
