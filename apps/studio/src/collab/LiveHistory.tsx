/**
 * The lines and history of the open shared project, in the History panel under the steps. Lines:
 * the map (`BranchMap`) of where you are, who is on which line and what was merged where; a line
 * opens by clicking it. On a branch, Merge shows on the map what it would do before it is pressed,
 * and can be undone after. A new branch starts from a row with a name ready, so one click and Enter
 * start it. Activity: the latest changes, each with a way back to before it (a new edit, visible to
 * everyone and undoable) or a branch from before it.
 */

import type { CadDocument } from '@bezier/core';
import { MoreIcon } from '@bezier/ui';
import {
  Button,
  Buttons,
  Group,
  IconButton,
  List,
  type MenuGroup,
  Row,
  useMenu,
} from '@bezier/ui/system';
import { useEffect, useRef, useState } from 'react';
import { BranchMap } from './BranchMap.js';
import { branchMap, type BranchMap as LinesMap } from './branch-map.js';
import {
  type Change,
  createBranch,
  discardBranch,
  historyOf,
  type MergePlan,
  mergeBranch,
  openLine,
  previewMerge,
} from './branches.js';
import './branch-map.css';
import { type OpenProject, useCollab } from './CollabProvider.js';
import { links } from './collab-store.js';

export interface LiveHistoryProps {
  project: OpenProject;
  /** Asked from the title bar's line: the lines open, whatever was folded. */
  linesAsked: number;
}

/** The newest changes shown; the server keeps a few hundred. */
const SHOWN = 40;

export function LiveHistory({ project, linesAsked }: LiveHistoryProps) {
  const collab = useCollab();
  const collabRef = useRef(collab);
  collabRef.current = collab;
  const [changes, setChanges] = useState<readonly Change[] | null>(null);
  const [names, setNames] = useState<ReadonlyMap<string, string>>(new Map());
  const [parent, setParent] = useState<{ id: string; name: string } | null>(null);
  /** A new branch being named, and from where; null while there is none. */
  const [naming, setNaming] = useState<{ before: CadDocument | null; label: string } | null>(null);
  const [linesOpen, setLinesOpen] = useState(true);
  const [activityOpen, setActivityOpen] = useState(true);
  const lines = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const [map, setMap] = useState<LinesMap | null>(null);
  /** What Merge would do, while it is pointed at; null before it is worked out. */
  const [plan, setPlan] = useState<MergePlan | 'reading' | null>(null);
  const [undo, setUndo] = useState<(() => Promise<void>) | null>(null);
  const [tick, setTick] = useState(0);
  const vault = collab.vault(project.vault);
  const menu = useMenu('Change');
  const canWrite = !project.readOnly;

  // biome-ignore lint/correctness/useExhaustiveDependencies: `tick` is the trigger to read again
  useEffect(() => {
    const c = collabRef.current;
    const v = c.vault(project.vault);
    if (v === undefined) return;
    let live = true;
    void (async () => {
      try {
        const ws = await c.workspace(v);
        const [history, state, info] = await Promise.all([
          historyOf(await c.liveChannel(v, project.project)),
          ws.state(),
          c.isLink(v.id) ? null : c.vaultClient().get(v.id),
        ]);
        const commits = state.branch === null ? [] : await ws.repo.history([state.branch.head]);
        if (!live) return;
        setChanges(history);
        const of = state.tree[project.project]?.branchOf;
        setParent(
          of === undefined ? null : { id: of, name: state.tree[of]?.name ?? 'the project' },
        );
        const me = c.identity?.userId;
        const known = new Map(
          (info?.members ?? []).map((m) => [
            m.userId,
            m.userId === me ? 'You' : (m.name ?? 'Someone'),
          ]),
        );
        setNames(known);
        setMap(
          branchMap(
            project.project,
            commits,
            project.everyone,
            (user) => known.get(user) ?? 'Someone',
          ),
        );
      } catch (error) {
        if (live) setSaid(error instanceof Error ? error.message : String(error));
      }
    })();
    return () => {
      live = false;
    };
  }, [project.vault, project.project, tick]);

  // The title bar's line opens the lines and brings them into view.
  useEffect(() => {
    if (linesAsked === 0) return;
    setLinesOpen(true);
    lines.current?.scrollIntoView({ block: 'nearest' });
  }, [linesAsked]);

  if (vault === undefined) return null;

  const act = async (what: () => Promise<string | null>) => {
    setBusy(true);
    setSaid(null);
    try {
      setSaid(await what());
    } catch (error) {
      setSaid(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
      setTick((n) => n + 1);
    }
  };

  const branch = (name: string, before: CadDocument | null) =>
    act(async () => {
      const library = project.library();
      if (library === null) return 'The library is not open.';
      const ws = await collab.workspace(vault);
      const localId = await createBranch(ws, (p) => collab.liveChannel(vault, p), library, links, {
        vault: vault.id,
        parent: project.project,
        name,
        from: before ?? project.document(),
      });
      project.open(localId);
      return null;
    });

  const merge = () =>
    act(async () => {
      const ws = await collab.workspace(vault);
      const result = await mergeBranch(ws, (p) => collab.liveChannel(vault, p), project.project);
      setPlan(null);
      setUndo(() => result.undo);
      if (!result.changed) return 'Main has everything from this branch already.';
      return result.conflicts > 0
        ? `Merged into Main. Where both changed the same thing, this branch's version was taken (${result.conflicts}).`
        : 'Merged into Main.';
    });

  const undoMerge = () =>
    act(async () => {
      await undo?.();
      setUndo(null);
      return 'The merge is undone. What others did since stays.';
    });

  // Pointing at Merge draws it on the map and says what it would bring.
  const consider = () => {
    if (plan !== null) return;
    setPlan('reading');
    void (async () => {
      try {
        const ws = await collab.workspace(vault);
        setPlan(await previewMerge(ws, (p) => collab.liveChannel(vault, p), project.project));
      } catch {
        setPlan(null);
      }
    })();
  };

  const go = (line: string) =>
    act(async () => {
      const library = project.library();
      if (library === null) return 'The library is not open.';
      const localId = await openLine(
        await collab.workspace(vault),
        (p) => collab.liveChannel(vault, p),
        library,
        links,
        { vault: vault.id, project: line, readOnly: !canWrite },
      );
      project.open(localId);
      return null;
    });

  const discard = () =>
    act(async () => {
      await discardBranch(await collab.workspace(vault), project.project);
      return 'The branch is gone from the vault. Your copy here stays as a project of its own.';
    });

  const shown = (changes ?? []).slice(-SHOWN).reverse();
  // Main is the first line, so a new one is numbered after those there are.
  const suggestion = `Branch ${map?.lines.length ?? 1}`;
  const startNaming = () => {
    if (!busy && naming === null) setNaming({ before: null, label: '' });
  };
  return (
    <section
      aria-label="Lines and changes"
      className="collab-changes"
      data-testid="project-changes"
    >
      <div ref={lines}>
        <Group onToggle={() => setLinesOpen((open) => !open)} open={linesOpen} title="Lines" />
      </div>
      {linesOpen && (
        <>
          {map === null ? (
            <p className="collab-changes__text">Reading the lines…</p>
          ) : (
            <BranchMap
              current={project.project}
              map={map}
              me={collab.config.name}
              onOpen={(line) => void go(line)}
              preview={plan === null ? null : project.project}
              readOnly={!canWrite}
            />
          )}

          {canWrite && (
            <List label="New branch">
              <Row
                className="collab-changes__new"
                name="New branch"
                onClick={startNaming}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && naming === null) startNaming();
                }}
                onRename={(name) => {
                  const from = naming;
                  setNaming(null);
                  if (name !== null) void branch(name, from?.before ?? null);
                }}
                renameOnBlur="cancel"
                renameValue={suggestion}
                renaming={naming !== null}
                tabIndex={0}
              />
            </List>
          )}
          {naming?.before != null && (
            <p className="collab-changes__text">From before “{naming.label}”.</p>
          )}

          {parent !== null && canWrite && (
            <div className="collab-changes__merge">
              <Buttons>
                <Button disabled={busy} onClick={() => void discard()}>
                  Discard branch
                </Button>
                <Button
                  disabled={busy}
                  onBlur={() => setPlan(null)}
                  onClick={() => void merge()}
                  onFocus={consider}
                  onPointerEnter={consider}
                  onPointerLeave={() => setPlan(null)}
                  variant="primary"
                >
                  Merge into Main
                </Button>
              </Buttons>
              {plan !== null && (
                <p className="collab-changes__text" role="status">
                  {plan === 'reading' ? 'Looking at what would go in…' : planText(plan)}
                </p>
              )}
            </div>
          )}
        </>
      )}

      {said !== null && (
        <div className="collab-changes__said" role="status">
          <p className="collab-changes__text">{said}</p>
          {undo !== null && (
            <Buttons>
              <Button disabled={busy} onClick={() => void undoMerge()}>
                Undo merge
              </Button>
            </Buttons>
          )}
        </div>
      )}

      <Group
        onToggle={() => setActivityOpen((open) => !open)}
        open={activityOpen}
        title="Activity"
      />
      {activityOpen &&
        (changes === null ? (
          <p className="collab-changes__text">Reading the history…</p>
        ) : shown.length === 0 ? (
          <p className="collab-changes__text">Nothing has changed since it was shared.</p>
        ) : (
          <List label="Recent changes">
            {shown.map((change) => {
              const who = names.get(change.user) ?? 'Someone';
              const actions = (): MenuGroup[] => [
                {
                  items: [
                    {
                      id: 'back',
                      label: 'Go back to before',
                      run: () =>
                        void act(async () => {
                          await project.restore(change.before);
                          return 'Back to before that change. Undo brings it back.';
                        }),
                    },
                    {
                      id: 'branch',
                      label: 'Branch from before',
                      run: () => {
                        setLinesOpen(true);
                        setNaming({ before: change.before, label: change.description });
                      },
                    },
                  ],
                },
              ];
              return (
                <Row
                  actions={
                    canWrite ? (
                      <IconButton
                        disabled={busy}
                        label={`More for ${change.description}`}
                        onClick={(event) => menu.open(event, actions())}
                      >
                        <MoreIcon />
                      </IconButton>
                    ) : undefined
                  }
                  data-change={change.seq}
                  key={change.seq}
                  name={
                    <>
                      <b>{who}</b> {change.description}
                    </>
                  }
                  onContextMenu={
                    canWrite
                      ? (event) => {
                          event.preventDefault();
                          menu.open(event, actions());
                        }
                      : undefined
                  }
                  trail={when(change.at)}
                />
              );
            })}
          </List>
        ))}
      {menu.element}
    </section>
  );
}

/** What a merge would bring, in a sentence. */
function planText(plan: MergePlan): string {
  if (plan.changes === 0) return 'Main has everything from this branch already.';
  const what = plan.changes === 1 ? 'One change goes' : `${plan.changes} changes go`;
  return plan.conflicts === 0
    ? `${what} into Main.`
    : `${what} into Main. ${plan.conflicts === 1 ? 'One thing was' : `${plan.conflicts} things were`} changed on both lines; this branch's version is taken.`;
}

function when(at: string): string {
  const seconds = Math.max(0, (Date.now() - Date.parse(at)) / 1000);
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.round(seconds / 60)} min ago`;
  if (seconds < 86_400) return `${Math.round(seconds / 3600)} h ago`;
  return new Date(at).toLocaleDateString();
}
