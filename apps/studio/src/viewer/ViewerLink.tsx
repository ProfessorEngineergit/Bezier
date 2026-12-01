/**
 * The card a shared link opens with in the viewer: who shares what, what can be done with it, and
 * one button. A link to look opens here; a link to work together leads to the app, because working
 * on a project is the app's.
 */

import type { LinkPreview, ShareLink } from '@bezier/sync';
import { appLink, GET_BEZIER } from '../viewer.js';

export type Incoming =
  | { step: 'checking'; link: ShareLink; text: string }
  | { step: 'ended'; link: ShareLink }
  | { step: 'ready' | 'opening'; link: ShareLink; text: string; preview: LinkPreview };

export function ViewerLink({
  incoming,
  problem,
  onOpen,
  onClose,
}: {
  incoming: Incoming;
  problem: string | null;
  onOpen: () => void;
  onClose: () => void;
}) {
  const preview = 'preview' in incoming ? incoming.preview : null;
  const who = preview?.from ?? 'Someone';
  const what = preview?.project ?? 'a project';
  const join = incoming.link.kind === 'join';
  const server = incoming.link.server.replace(/^https:\/\//, '');
  const title =
    incoming.step === 'ended'
      ? 'This link has ended'
      : incoming.step === 'checking'
        ? 'Checking the link…'
        : join
          ? `${who} invites you to “${what}”`
          : `${who} shares “${what}” with you`;
  return (
    <div className="viewer-link__scrim">
      <section
        aria-label="A shared project"
        aria-modal="true"
        className="viewer-link"
        role="dialog"
      >
        <h2>{title}</h2>
        {incoming.step === 'ended' && (
          <p>
            It ran out, was used as often as it may be, or was stopped. Ask whoever sent it for a
            new one.
          </p>
        )}
        {preview !== null && (
          <>
            <p>
              {join
                ? 'Working on a project together happens in the Bezier app. Open the link there, or get Bezier first: it is free.'
                : preview.comments
                  ? 'You can look at it and comment. Changing it needs an invite to edit.'
                  : 'You can look at it. Changing it needs an invite to edit.'}
            </p>
            <p className="viewer-link__quiet">
              {server === 'sync.bezier-cad.xyz'
                ? 'It is encrypted on the devices; the server cannot read it.'
                : `It is on a server someone runs themselves, ${server}.`}
            </p>
          </>
        )}
        {problem !== null && (
          <p className="viewer-link__problem" role="alert">
            {problem}
          </p>
        )}
        <div className="viewer-link__actions">
          <button className="viewer-button" onClick={onClose} type="button">
            {incoming.step === 'ended' ? 'Close' : 'Not now'}
          </button>
          {join && incoming.step === 'ready' && (
            <>
              <a className="viewer-button" href={GET_BEZIER} rel="noreferrer" target="_blank">
                Get Bezier
              </a>
              <a className="viewer-button viewer-button--primary" href={appLink(incoming.text)}>
                Open in Bezier
              </a>
            </>
          )}
          {!join && (incoming.step === 'ready' || incoming.step === 'opening') && (
            <button
              className="viewer-button viewer-button--primary"
              data-testid="open-shared-link"
              disabled={incoming.step === 'opening'}
              onClick={onOpen}
              type="button"
            >
              {incoming.step === 'opening' ? 'Opening…' : 'Open'}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
