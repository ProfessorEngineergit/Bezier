/**
 * The wiki and the plugins on the start page, each its own entry in the sidebar. The wiki works with
 * the store off (the app's own articles); plugins need the store and stay on the beta channel, since
 * they run code other people wrote. The store address is set in Settings, Community.
 */

import { useState } from 'react';
import { reaches } from '../client/channel.js';
import { fetchServerInfo } from '../client/server-info.js';
import { type CommunityStore, lessonsOf, pluginsOf, setStoreOn } from '../client/store.js';
import { WikiPage } from '../docs/ui/WikiPage.js';
import type { PluginRuntime } from '../plugins/runtime/bridge.js';
import { PluginsHome } from '../plugins/ui/PluginsHome.js';
import { CommunityEmpty, CommunityFrame, type CommunityKind } from './CommunityFrame.js';
import { CommunityIcon } from './icons.js';
import { useChannel } from './useChannel.js';
import { useCommunityStore } from './useStore.js';

export function Community({
  query = '',
  onSettings,
  runtime,
  stopped,
  kind,
}: {
  /** The start page's search text. */
  query?: string;
  /** Opens Settings on its Community page. */
  onSettings: () => void;
  /** The editor's plugin runtime, so install and disable take effect immediately. */
  runtime?: PluginRuntime | undefined;
  /** Reasons the runtime stopped plugins, by id. */
  stopped?: Record<string, string>;
  /** Which entry of the sidebar is open. */
  kind: CommunityKind;
}) {
  const store = useCommunityStore();
  const channel = useChannel();
  if (kind !== 'plugins' || !reaches(channel, 'beta'))
    return (
      <div className="lessons lessons-root cl-root">
        <WikiPage title="Wiki" />
      </div>
    );
  return (
    <div className="lessons lessons-root cl-root">
      {!store.on ? (
        <Off onSettings={onSettings} store={store} />
      ) : (
        <PluginsHome
          query={query}
          runtime={runtime}
          source={pluginsOf(store)}
          {...(stopped === undefined ? {} : { stopped })}
        />
      )}
    </div>
  );
}
function Off({ store, onSettings }: { store: CommunityStore; onSettings: () => void }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function turnOn() {
    setBusy(true);
    setProblem(null);
    try {
      // Check the store responds before enabling, so failure is reported here rather than as an
      // empty page.
      await fetchServerInfo(lessonsOf(store).url);
      setStoreOn(true);
    } catch (caught) {
      console.warn('The community store did not answer.', caught);
      setProblem(`${store.name} did not answer. Check your connection and try again.`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <CommunityFrame message={null} note="" onDismiss={() => {}} title="Plugins">
      {store.url === '' ? (
        <CommunityEmpty mark={<CommunityIcon />} title="Bezier Community opens with the launch">
          <p className="lessons-dim">
            Lessons and plugins other people share will be here. Running a store of your own? Give
            Bezier its address in Settings.
          </p>
          <div className="lessons-empty__actions">
            <button className="lessons-button" onClick={onSettings} type="button">
              Community settings
            </button>
          </div>
        </CommunityEmpty>
      ) : (
        <CommunityEmpty mark={<CommunityIcon />} title={store.name}>
          <p className="lessons-dim">
            Lessons to follow and plugins to add, shared by other people and looked at by a person
            before they are listed. Turning this on asks the store what it has; nothing of yours is
            sent, and there is no account to make.
          </p>
          <div className="lessons-empty__actions">
            <button
              className="lessons-button lessons-button--primary"
              disabled={busy}
              onClick={() => void turnOn()}
              type="button"
            >
              {busy ? 'Asking…' : 'Turn on Community'}
            </button>
          </div>
          {problem !== null && (
            <p className="cl-field-error" role="alert">
              {problem}
            </p>
          )}
        </CommunityEmpty>
      )}
    </CommunityFrame>
  );
}
