import { define } from '../define.js';

export const START = [
  define({
    id: 'community',
    title: 'Community: the wiki, lessons and plugins',
    area: 'Learn and Community',
    summary:
      'Read and improve the wiki, follow lessons other people share, and add plugins, without an account to browse.',
    keywords:
      'community store lessons plugins docs wiki download install share server extension marketplace leaderboard write article improve address points review',
    body: `Bezier's community lives in the sidebar of the start page. Under **Learn** are **Lessons** and the **Wiki**; **Plugins** sit at the bottom, next to **Contribute**. Lessons and articles from other people come from Bezier's community store, which is on unless you switch it off in Settings, Community. See [open Settings](doc:open-settings).

![](image:docs)

## Wiki

The articles that come with Bezier need no store and no network. Type in the search above the list to narrow it, or click an article to read it. Ctrl or Cmd and K finds an article from anywhere. See [search](doc:search).

Press **Collapse** to take the wiki off the page into a window that floats over the app. It stays open when you open a project, so an article can sit beside the model it is about.

## Writing in the wiki

Press **Edit** on an article, or **New article** above the list. You write on the article as it will read: type **/** at the start of a line for headings, steps, notes, pictures and keys, and select words to make them bold or a link. Drop or paste a picture anywhere, then press **Arrows** on it to point at what matters.

**Publish** sends your version for review. A person reads it before it is live for everyone; until then the article says it is waiting. Every version is kept: **History** on an article lists them. Publishing needs a token from whoever runs the store, asked for the first time you publish.

## Lessons from other people

Lessons other people share are listed on the Lessons page below your own. Press Download on one, then Open. See [learn](doc:learn).

![](image:lessons)

## Plugins

Plugins are on the beta channel, since they run code other people wrote. Press Install, read what the plugin may do, and confirm with Install. Installed plugins are listed at the top of the page, where each can be switched off or removed.

## Your own store

If you run a store of your own, open Settings, choose Community, type its address under Another store and press Use. Bezier asks the store what it has; nothing of yours is sent.

> A report button on each lesson and plugin tells the store's owner about one that should not be there. Who has helped most is on the Contribute page.`,
    shots: {
      docs: 'The wiki on the start page',
      lessons: 'Lessons on the start page',
    },
    settings: ['community'],
    places: ['community'],
  }),
  define({
    id: 'wiki',
    title: 'The wiki',
    area: 'Learn and Community',
    summary:
      'Every article of Bezier in one place: search it, read it, keep it open beside a model.',
    keywords:
      'wiki docs help articles manual documentation search read float collapse expand command k',
    body: `The wiki is these pages. The articles come with Bezier, so they need no network and no account.

1. Open **Wiki** in the sidebar of the start page.
2. Type in the search above the list to narrow it, or click an article to read it. Ctrl or Cmd and K finds an article from anywhere, also inside a project. See [search](doc:search).
3. Press **Collapse** to take the wiki off the page into a window that floats over the app. It stays open when you open a project, so an article can sit beside the model it is about. Drag it by its bar, size it from its corner, and press **Expand** on the start page to put it back.

> Writing and changing articles, and the community's lessons, plugins and leaderboard, are in development builds only. See [Updates](doc:settings-updates).`,
    places: ['wiki'],
  }),
] as const;
