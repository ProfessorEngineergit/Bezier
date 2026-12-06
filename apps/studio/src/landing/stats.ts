/**
 * Numbers on the landing page. App numbers are counted from the build. The download count is the
 * sum of GitHub's per-file download counts over the releases of the public repositories, kept for a
 * day so the start page asks at most once a day and never waits for it.
 */

import { listFeatures } from '@bezier/core';
import { KEYMAP_PRESETS } from '@bezier/ui';
import { useEffect, useState } from 'react';
import { ARTICLES } from '../help/index.js';
import { WORKSPACES } from '../workspaces/WorkspaceModes.js';
import { countDownloads, readCachedDownloads, refreshDownloads } from './downloads.js';

export const REPOSITORY_URL = 'https://github.com/ProfessorEngineergit/bezier';

export interface Fact {
  id: string;
  value: string;
  label: string;
}

/** Counts of what the app contains. */
export function facts(): readonly Fact[] {
  return [
    { id: 'steps', value: String(listFeatures().length), label: 'kinds of step in a history' },
    { id: 'workspaces', value: String(WORKSPACES.length), label: 'workspaces on one model' },
    {
      id: 'keys',
      value: String(KEYMAP_PRESETS.length),
      label: 'sets of keys, from the CAD you know',
    },
    { id: 'wiki', value: String(ARTICLES.length), label: 'wiki articles' },
  ];
}

/** The download count, or null when there is none to show. A stale count shows while it refreshes. */
export function useDownloads(): number | null {
  const [count, setCount] = useState<number | null>(() => readCachedDownloads()?.downloads ?? null);
  useEffect(() => {
    let live = true;
    refreshDownloads(countDownloads).then((fresh) => {
      if (live && fresh !== null) setCount(fresh);
    });
    return () => {
      live = false;
    };
  }, []);
  return count;
}
