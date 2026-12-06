import { describe, expect, it } from 'vitest';
import { CHANNEL_FEATURES } from './channel-features.js';
import { ARTICLES, articlesFor } from './help/index.js';
import { settingsMatching, settingsOf } from './settings-catalog.js';

const ids = (channel: 'stable' | 'beta') => settingsOf(channel).map((s) => s.id);

describe('stable and beta', () => {
  it('shows Collaboration and Community on both (Community since 1.6.5)', () => {
    for (const channel of ['stable', 'beta'] as const) {
      expect(ids(channel)).toContain('collaboration');
      expect(ids(channel)).toContain('community');
      expect(ids(channel)).toContain('updates');
    }
  });

  it('finds the same settings by searching on either channel', () => {
    expect(settingsMatching(['community'], 'stable').map((s) => s.id)).toEqual(['community']);
    expect(settingsMatching(['community'], 'beta').map((s) => s.id)).toEqual(['community']);
    expect(settingsMatching(['channel'], 'stable').map((s) => s.id)).toEqual(['updates']);
    expect(settingsMatching(['beta'], 'stable').map((s) => s.id)).toEqual(['updates']);
  });

  it('shows no article about a beta thing on stable, and no link that leads to one', () => {
    // Since 1.6.5 no article is beta-only (plugins are a section of the community article), so
    // this guards the articles a future beta feature brings.
    const hidden = new Set(ARTICLES.filter((article) => article.gate === 'beta').map((a) => a.id));
    const shown = articlesFor('stable');
    expect(shown.some((article) => hidden.has(article.id))).toBe(false);
    for (const article of shown)
      for (const [, id] of article.body.matchAll(/\]\(doc:([a-z0-9-]+)\)/g))
        expect(hidden.has(id ?? ''), `${article.id} links to ${id}`).toBe(false);
    expect(articlesFor('beta')).toBe(ARTICLES);
  });

  it('names what beta adds once, and every name is unique', () => {
    const named = CHANNEL_FEATURES.map((feature) => feature.id);
    expect(new Set(named).size).toBe(named.length);
    expect(named).toEqual(['plugins']);
  });
});
