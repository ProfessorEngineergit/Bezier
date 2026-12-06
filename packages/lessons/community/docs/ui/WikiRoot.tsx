/**
 * The app-wide wiki root, mounted once with the `DocsHost` and the community store. Holds the wiki
 * state and renders the floating window and the ⌘K search.
 */

import { type ReactNode, useMemo } from 'react';
import { docsOf } from '../../client/store.js';
import { useCommunityStore } from '../../ui/useStore.js';
import type { DocsHost } from './context.js';
import { WikiOverlays } from './WikiWindow.js';
import { WikiProvider } from './wiki-state.js';
import './wiki.css';

export function WikiRoot({ host, children }: { host: DocsHost; children: ReactNode }) {
  const store = useCommunityStore();
  const source = useMemo(
    () => (store.on ? { url: docsOf(store).url, name: store.name } : null),
    [store],
  );
  return (
    <WikiProvider editable host={host} source={source}>
      {children}
      <WikiOverlays />
    </WikiProvider>
  );
}
