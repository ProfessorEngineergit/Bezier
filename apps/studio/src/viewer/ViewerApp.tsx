/**
 * The viewer at app.bezier-cad.xyz: a model someone shared, its comments, Export when the link
 * allows it, and the way to Bezier. Its own page, not the app with parts hidden: nothing here
 * builds or changes the model, so it starts the geometry engine and the view, and none of the
 * editor. The desktop app is never the viewer (`viewer.ts`).
 */

import { previewLink } from '@bezier/sync';
import { CommentIcon, ExportIcon } from '@bezier/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { finishLoading } from '../boot-loader.js';
import { useCollab } from '../collab/CollabProvider.js';
import { CommentsPanel } from '../collab/Comments.js';
import { onLink, takeShared } from '../collab/IncomingLink.js';
import { useCollabProject } from '../collab/use-collab-project.js';
import { useComments } from '../collab/use-comments.js';
import { ExportMenu } from '../ExportMenu.js';
import { Session, type SessionDeps, type SessionView } from '../session.js';
import { bootOnce } from '../use-bootstrap.js';
import { useExport } from '../use-export.js';
import { useTasks } from '../use-tasks.js';
import { ViewCube } from '../ViewCube.js';
import { ViewerHome } from '../ViewerHome.js';
import { Viewport, type ViewportHandle } from '../Viewport.js';
import { GET_BEZIER } from '../viewer.js';
import { type Incoming, ViewerLink } from './ViewerLink.js';
import './viewer-app.css';

const NOTHING: readonly never[] = [];

export function ViewerApp() {
  const collab = useCollab();
  const tasks = useTasks();
  const viewportRef = useRef<ViewportHandle | null>(null);
  const sessionRef = useRef<Session | null>(null);
  const depsRef = useRef<SessionDeps | null>(null);
  const [view, setView] = useState<SessionView | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [incoming, setIncoming] = useState<Incoming | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [fatal, setFatal] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [from, setFrom] = useState<string | null>(null);

  useEffect(() => {
    bootOnce()
      .then((booted) => {
        depsRef.current = booted.deps;
        booted.deps.camera = () => viewportRef.current?.cameraView();
      })
      .catch((error: unknown) => setFatal(error instanceof Error ? error.message : String(error)))
      .finally(finishLoading);
  }, []);

  useEffect(
    () =>
      onLink((text, link) => {
        setProblem(null);
        setIncoming({ step: 'checking', link, text });
        previewLink(link)
          .then((preview) =>
            setIncoming(
              preview === null ? { step: 'ended', link } : { step: 'ready', link, text, preview },
            ),
          )
          .catch(() => setIncoming({ step: 'ended', link }));
      }),
    [],
  );

  /** Opens a local copy of a shared project and builds it for the view. */
  const show = useCallback(async (localId: string) => {
    let deps = depsRef.current;
    for (let tries = 0; deps === null && tries < 300; tries++) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      deps = depsRef.current;
    }
    if (deps === null) throw new Error('The geometry engine did not start.');
    const session = await Session.open(localId, deps);
    const built = await session.rebuild();
    sessionRef.current = session;
    setSessionId(localId);
    setView(built);
  }, []);

  const open = async () => {
    if (incoming?.step !== 'ready') return;
    const { preview } = incoming;
    setIncoming({ ...incoming, step: 'opening' });
    setProblem(null);
    try {
      const taken = await takeShared(
        collab,
        incoming.text,
        incoming.link,
        preview,
        () => depsRef.current?.store ?? null,
        '',
      );
      if (taken === null) throw new Error('This link is to a whole folder; open it in Bezier.');
      setIncoming(null);
      setFrom(preview.from ?? null);
      setOpening(preview.project ?? 'the model');
      await show(taken.localId);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
      setIncoming({ ...incoming, step: 'ready' });
    } finally {
      setOpening(null);
    }
  };

  // Changes made in the app arrive while it is open; the viewer only ever shows them.
  useCollabProject({
    sessionId,
    sessionRef,
    depsRef,
    tasks,
    run: async (change) => {
      const session = sessionRef.current;
      if (session !== null) setView(await change(session));
    },
    open: (id) => void show(id),
  });

  const comments = useComments();
  const exportModel = useExport({ sessionRef, tasks });
  const shared = collab.openProject;
  const mayExport = shared !== null && collab.mayExport(shared.vault);
  const name = view?.document.meta.name ?? null;
  const running = tasks.tasks[0]?.label ?? tasks.notices.at(-1)?.title ?? null;

  return (
    <div className="viewer" data-state={view === null ? 'home' : 'model'}>
      <header className="viewer-bar">
        <a className="viewer-bar__brand" href="https://bezier-cad.xyz/" aria-label="Bezier">
          <img alt="" height="22" src="/brand/bezier-dark.png" width="22" />
          <span>bezier</span>
        </a>
        {name !== null && (
          <p className="viewer-bar__title">
            <b>{name}</b>
            {from !== null && <span>shared by {from}</span>}
          </p>
        )}
        <div className="viewer-bar__end">
          {view !== null && (
            <span className="viewer-anchor">
              <button
                aria-expanded={exportOpen}
                className="viewer-button"
                onClick={() => setExportOpen((o) => !o)}
                type="button"
              >
                <ExportIcon />
                Export
              </button>
              {exportOpen && (
                <div className="menu__anchor menu__anchor--right">
                  {mayExport ? (
                    <ExportMenu
                      onClose={() => setExportOpen(false)}
                      onPick={(format) => {
                        setExportOpen(false);
                        void exportModel(format);
                      }}
                    />
                  ) : (
                    <div className="menu export-refused" role="status">
                      <p>Whoever shared this project has not allowed exporting it.</p>
                      <button
                        className="prefs-button"
                        onClick={() => setExportOpen(false)}
                        type="button"
                      >
                        Close
                      </button>
                    </div>
                  )}
                </div>
              )}
            </span>
          )}
          <a
            className="viewer-get"
            data-testid="get-bezier"
            href={GET_BEZIER}
            rel="noreferrer"
            target="_blank"
          >
            <span className="viewer-get__label">Get Bezier</span>
            <span className="viewer-get__note">free, for Mac, Windows and Linux</span>
          </a>
        </div>
      </header>

      {incoming !== null && (
        <ViewerLink
          incoming={incoming}
          onClose={() => setIncoming(null)}
          onOpen={() => void open()}
          problem={problem}
        />
      )}
      {view === null && opening === null && <ViewerHome />}
      {opening !== null && (
        <div className="viewer-opening" role="status">
          <span className="viewer-opening__bar" />
          Opening “{opening}”…
        </div>
      )}
      {fatal !== null && (
        <p className="viewer-fatal" role="alert">
          This browser could not start the geometry engine: {fatal}
        </p>
      )}

      {view !== null && (
        <main className="viewer-main">
          <div className="stage viewer-stage">
            <Viewport
              {...(sessionId === null ? {} : { documentId: sessionId })}
              fitSignal={0}
              geometry={view.display}
              bodies={view.bodies}
              handleRef={viewportRef}
              onPick={() => undefined}
              onSelectBody={() => undefined}
              picking="face"
              selected={NOTHING}
            />
            <ViewCube animate handleRef={viewportRef} />
            <p className="viewer-stage__keys">
              Drag to turn · right-drag to pan · scroll to zoom · the cube for a side
            </p>
            {running !== null && (
              <p className="viewer-stage__status" role="status">
                {running}
              </p>
            )}
          </div>
          <aside aria-label="Comments" className="viewer-comments">
            <h2 className="viewer-comments__title">
              <CommentIcon />
              Comments
              {comments.open > 0 && <span className="comments-count">{comments.open}</span>}
            </h2>
            {comments.available ? (
              <CommentsPanel comments={comments} docked viewportRef={viewportRef} />
            ) : (
              <p className="viewer-comments__quiet">
                {shared === null ? 'Connecting…' : 'Comments are not on for this link.'}
              </p>
            )}
          </aside>
        </main>
      )}
    </div>
  );
}
