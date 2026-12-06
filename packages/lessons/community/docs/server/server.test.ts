import { mkdtempSync, rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ReviewBatch } from '../format/review.js';
import { readDocsConfig } from './config.js';
import { createDocsApp } from './http.js';
import { BATCH_GAP, batchesOf } from './review.js';
import { DocsStore, type Submission } from './store.js';

// A minimal 1x1 PNG; the server only checks the signature.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAHnOcQAAAAABJRU5ErkJggg==',
  'base64',
);

let dir: string;
let store: DocsStore;
let base: string;
let server: ReturnType<typeof createDocsApp>;
const AUTHOR = 'author-token-author-token';
const OTHER = 'other-token-other-token-x';
const REVIEWER = 'reviewer-token-reviewer-x';

const article = (over: Record<string, unknown> = {}, pictures: Record<string, unknown> = {}) => ({
  article: {
    id: 'wireframe-help',
    title: 'Wireframe help',
    area: 'View',
    summary: 'How to see only the edges.',
    keywords: 'wireframe edges',
    body: '1. Press Display.\n2. Choose Wireframe.',
    ...over,
  },
  images: pictures,
});

const send = (path: string, token: string | null, payload?: unknown) =>
  fetch(base + path, {
    method: payload === undefined ? 'GET' : 'POST',
    headers: {
      ...(token === null ? {} : { Authorization: `Bearer ${token}` }),
      ...(payload === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
  });

const read = async <T>(path: string, token: string | null = null) =>
  (await (await send(path, token)).json()) as T;
const live = (id: string) =>
  read<{ title: string; author: string; body: string }>(`/v1/docs/${id}`);
const queue = async () => (await read<{ batches: ReviewBatch[] }>('/v1/review', REVIEWER)).batches;
const mine = (token: string) =>
  read<{ articles: { seq: number; id: string; status: string; note: string }[] }>(
    '/v1/mine',
    token,
  );

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'docs-test-'));
  store = new DocsStore(dir);
  store.createAccount('Ada', 'author', 10, AUTHOR);
  store.createAccount('Bo', 'author', 10, OTHER);
  store.createAccount('Rae', 'reviewer', 10, REVIEWER);
  server = createDocsApp({ ...readDocsConfig(), origins: ['*'] }, store, ['badword']);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server.close();
  store.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('the wiki server', () => {
  it('publishes a reviewer’s change at once', async () => {
    const sent = await send('/v1/docs', REVIEWER, article());
    expect(sent.status).toBe(201);
    expect(await sent.json()).toMatchObject({ status: 'approved' });
    expect(await live('wireframe-help')).toMatchObject({ title: 'Wireframe help', author: 'Rae' });
  });

  it('holds an author’s change back, and the live article stays as it was', async () => {
    const sent = await send(
      '/v1/docs',
      AUTHOR,
      article({ title: 'Wireframe, the edges only', body: '1. Press Display.\n2. Wireframe.' }),
    );
    expect(sent.status).toBe(202);
    expect(await sent.json()).toMatchObject({ status: 'pending' });
    expect(await live('wireframe-help')).toMatchObject({ title: 'Wireframe help', author: 'Rae' });
    const { versions } = await read<{ versions: { status: string }[] }>(
      '/v1/docs/wireframe-help/history',
    );
    expect(versions.map((v) => v.status)).toEqual(['approved']);
    expect((await mine(AUTHOR)).articles[0]).toMatchObject({
      id: 'wireframe-help',
      status: 'pending',
      note: '',
    });
    // A new article from an author is not public either.
    expect((await send('/v1/docs', AUTHOR, article({ id: 'new-one' }))).status).toBe(202);
    expect((await send('/v1/docs/new-one', null)).status).toBe(404);
  });

  it('refuses the review to anyone without a reviewer token', async () => {
    expect((await send('/v1/review', null)).status).toBe(401);
    expect((await send('/v1/review', AUTHOR)).status).toBe(403);
    const { articles } = await mine(AUTHOR);
    const seq = articles[0]?.seq ?? 0;
    expect((await send(`/v1/review/changes/${seq}/approve`, AUTHOR, {})).status).toBe(403);
    expect((await send(`/v1/review/batches/${seq}/approve`, null, {})).status).toBe(401);
    expect((await send('/v1/docs/new-one', null)).status).toBe(404);
  });

  it('shows the reviewer one batch per author, each article with old text, new text and a diff', async () => {
    const batches = await queue();
    expect(batches).toHaveLength(1);
    const [batch] = batches;
    expect(batch?.author).toBe('Ada');
    const edit = batch?.changes.find((c) => c.id === 'wireframe-help');
    expect(edit).toMatchObject({ kind: 'edit', old: { title: 'Wireframe help' } });
    expect(edit?.new.title).toBe('Wireframe, the edges only');
    expect(edit?.fields).toEqual([
      { field: 'title', old: 'Wireframe help', new: 'Wireframe, the edges only' },
    ]);
    expect(edit?.body).toEqual([
      { op: 'same', text: '1. Press Display.' },
      { op: 'remove', text: '2. Choose Wireframe.' },
      { op: 'add', text: '2. Wireframe.' },
    ]);
    expect(batch?.changes.find((c) => c.id === 'new-one')).toMatchObject({
      kind: 'new',
      old: null,
    });
  });

  it('approves a batch as the reviewer saw it, and leaves later changes waiting', async () => {
    const [seen] = await queue();
    if (seen === undefined) throw new Error('no batch');
    // Ada sends one more change after the reviewer opened the batch.
    await send('/v1/docs', AUTHOR, article({ id: 'late-one' }));
    const approved = await send(`/v1/review/batches/${seen.id}/approve`, REVIEWER, {
      note: 'Thanks',
      upTo: seen.last,
    });
    expect(approved.status).toBe(200);
    expect(((await approved.json()) as { decided: number[] }).decided).toHaveLength(2);
    expect(await live('wireframe-help')).toMatchObject({
      title: 'Wireframe, the edges only',
      author: 'Ada',
    });
    expect((await send('/v1/docs/new-one', null)).status).toBe(200);
    expect((await send('/v1/docs/late-one', null)).status).toBe(404);
    expect((await queue()).flatMap((b) => b.changes.map((c) => c.id))).toEqual(['late-one']);
    const { versions } = await read<{ versions: { author: string; status: string }[] }>(
      '/v1/docs/wireframe-help/history',
    );
    expect(versions.map((v) => [v.author, v.status])).toEqual([
      ['Ada', 'approved'],
      ['Rae', 'superseded'],
    ]);
    expect((await mine(AUTHOR)).articles.find((a) => a.id === 'new-one')).toMatchObject({
      status: 'approved',
      note: 'Thanks',
    });
  });

  it('rejects one change with a note the author reads, and keeps it', async () => {
    const [batch] = await queue();
    const seq = batch?.changes[0]?.seq ?? 0;
    const rejected = await send(`/v1/review/changes/${seq}/reject`, REVIEWER, {
      note: 'Please add a picture of the Display menu.',
    });
    expect(rejected.status).toBe(200);
    expect((await send('/v1/docs/late-one', null)).status).toBe(404);
    expect(await queue()).toEqual([]);
    expect((await mine(AUTHOR)).articles.find((a) => a.seq === seq)).toMatchObject({
      status: 'rejected',
      note: 'Please add a picture of the Display menu.',
    });
    expect(store.get(seq)?.body).toBe('1. Press Display.\n2. Choose Wireframe.');
    // Deciding it again finds nothing waiting.
    expect((await send(`/v1/review/changes/${seq}/approve`, REVIEWER, {})).status).toBe(404);
  });

  it('decides an article’s earlier steps together with its newest one', async () => {
    await send('/v1/docs', OTHER, article({ id: 'steps', body: 'First try.' }));
    await send('/v1/docs', OTHER, article({ id: 'steps', body: 'Second try.' }));
    const [batch] = await queue();
    expect(batch?.changes).toHaveLength(1);
    expect(batch?.changes[0]?.seqs).toHaveLength(2);
    await send(`/v1/review/changes/${batch?.changes[0]?.seq}/approve`, REVIEWER, {});
    expect((await live('steps')).body).toBe('Second try.');
    expect(await queue()).toEqual([]);
  });

  it('holds an author’s restore back too; a reviewer’s goes live', async () => {
    const { versions } = await read<{ versions: { seq: number }[] }>(
      '/v1/docs/wireframe-help/history',
    );
    const first = versions.at(-1)?.seq ?? 0;
    expect((await send('/v1/docs/wireframe-help/restore', null, { seq: first })).status).toBe(401);
    const byAuthor = await send('/v1/docs/wireframe-help/restore', OTHER, { seq: first });
    expect(byAuthor.status).toBe(202);
    expect(await byAuthor.json()).toMatchObject({ status: 'pending' });
    expect((await live('wireframe-help')).title).toBe('Wireframe, the edges only');
    const [batch] = await queue();
    expect(batch?.changes[0]).toMatchObject({ kind: 'restore', restoredFrom: first });
    await send(`/v1/review/batches/${batch?.id}/reject`, REVIEWER, {});

    const byReviewer = await send('/v1/docs/wireframe-help/restore', REVIEWER, { seq: first });
    expect(byReviewer.status).toBe(201);
    expect(await live('wireframe-help')).toMatchObject({ title: 'Wireframe help', author: 'Rae' });
    expect((await send('/v1/docs/wireframe-help/restore', AUTHOR, { seq: 999_999 })).status).toBe(
      404,
    );
  });

  it('refuses a picture that is not one, a picture the text does not use, and words it will not have', async () => {
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>',
    ).toString('base64');
    const body = '![x](image:one)\n\nText.';
    expect(
      (
        await send(
          '/v1/docs',
          AUTHOR,
          article({ id: 'p1', body }, { one: { data: svg, alt: 'x', arrows: [] } }),
        )
      ).status,
    ).toBe(422);
    expect(
      (
        await send(
          '/v1/docs',
          AUTHOR,
          article({ id: 'p2' }, { one: { data: PNG.toString('base64'), alt: 'x', arrows: [] } }),
        )
      ).status,
    ).toBe(422);
    expect(
      (await send('/v1/docs', AUTHOR, article({ id: 'p3', body: 'badword here' }))).status,
    ).toBe(422);
    expect(
      (await send('/v1/docs', AUTHOR, article({ id: 'p4', body: 'See https://example.org' })))
        .status,
    ).toBe(422);
    expect((await send('/v1/docs', null, article({ id: 'p5' }))).status).toBe(401);
  });

  it('shows a pending picture only to the reviewer, and every version’s picture once live', async () => {
    const body = 'Look.\n\n![The box](image:box)';
    const pictures = {
      box: {
        data: PNG.toString('base64'),
        alt: 'The box',
        arrows: [{ x1: 0.1, y1: 0.1, x2: 0.5, y2: 0.5 }],
      },
    };
    expect(
      (await send('/v1/docs', AUTHOR, article({ id: 'with-picture', body }, pictures))).status,
    ).toBe(202);
    const [batch] = await queue();
    const change = batch?.changes[0];
    expect(change?.images).toEqual([{ key: 'box', change: 'added' }]);
    const src = change?.new.images.box?.src ?? '';
    expect(src).toMatch(/^\/v1\/review\/images\/[0-9a-f]{64}$/);
    const hash = src.split('/').at(-1);
    expect((await send(`/v1/images/${hash}`, null)).status).toBe(404);
    expect((await send(src, AUTHOR)).status).toBe(403);
    expect((await send(src, REVIEWER)).status).toBe(200);
    await send(`/v1/review/batches/${batch?.id}/approve`, REVIEWER, {});

    const shown = await read<{ images: { box: { src: string; arrows: unknown[] } } }>(
      '/v1/docs/with-picture',
    );
    expect(shown.images.box.arrows).toHaveLength(1);
    // A later version drops the picture; it is still served for the earlier version.
    await send('/v1/docs', REVIEWER, article({ id: 'with-picture', body: 'No picture now.' }));
    const served = await send(shown.images.box.src, null);
    expect(served.status).toBe(200);
    expect(served.headers.get('content-type')).toBe('image/png');
  });

  it('finds an article by the words in it, and nothing that waits or was turned down', async () => {
    const found = await read<{ articles: { id: string }[] }>('/v1/docs?q=help');
    expect(found.articles.map((a) => a.id)).toContain('wireframe-help');
    expect(found.articles.map((a) => a.id)).not.toContain('late-one');
  });
});

describe('batches', () => {
  const at = (minutes: number) => new Date(Date.UTC(2026, 11, 5, 18, minutes)).toISOString();
  const row = (seq: number, account: number, minutes: number, id = `a${seq}`): Submission => ({
    seq,
    id,
    status: 'pending',
    note: '',
    author: `author ${account}`,
    title: id,
    area: 'View',
    summary: 's',
    keywords: '',
    body: 'b',
    images: {},
    createdAt: at(minutes),
    account,
    restoredFrom: null,
    decidedAt: null,
  });

  it('cuts one author’s run where a gap is longer than half an hour, and never mixes authors', () => {
    expect(BATCH_GAP).toBe(30 * 60_000);
    const batches = batchesOf(
      [row(1, 1, 0), row(2, 2, 1), row(3, 1, 20), row(4, 1, 50), row(5, 1, 81)],
      () => null,
      (hash) => hash,
    );
    expect(batches.map((b) => [b.author, b.changes.map((c) => c.seq)])).toEqual([
      ['author 1', [1, 3, 4]],
      ['author 2', [2]],
      ['author 1', [5]],
    ]);
    expect(batches[0]).toMatchObject({ id: 1, last: 4, from: at(0), to: at(50) });
  });
});

describe('an existing database', () => {
  it('keeps every decided change as it was when review arrives', () => {
    const old = mkdtempSync(join(tmpdir(), 'docs-old-'));
    const db = new DatabaseSync(join(old, 'docs.db'));
    // The table as it was before review.
    db.exec(`
      CREATE TABLE submissions (
        seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL, account INTEGER NOT NULL,
        author TEXT NOT NULL, status TEXT NOT NULL, note TEXT NOT NULL DEFAULT '',
        title TEXT NOT NULL, area TEXT NOT NULL, summary TEXT NOT NULL, keywords TEXT NOT NULL,
        body TEXT NOT NULL, images TEXT NOT NULL, created_at TEXT NOT NULL);
      INSERT INTO submissions (id, account, author, status, title, area, summary, keywords, body, images, created_at)
        VALUES ('kept', 1, 'Ada', 'superseded', 'Old', 'View', 's', '', 'one', '{}', '2026-11-01T00:00:00Z'),
               ('kept', 2, 'Bo', 'approved', 'Kept', 'View', 's', '', 'two', '{}', '2026-11-02T00:00:00Z');
    `);
    db.close();
    const opened = new DocsStore(old);
    try {
      expect(opened.live('kept')).toMatchObject({ title: 'Kept', restoredFrom: null });
      expect(opened.history('kept').map((v) => v.status)).toEqual(['approved', 'superseded']);
      expect(opened.pending()).toEqual([]);
    } finally {
      opened.close();
      rmSync(old, { recursive: true, force: true });
    }
  });
});
