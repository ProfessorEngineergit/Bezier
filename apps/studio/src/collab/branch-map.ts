/**
 * The lines of a live project as a map: the project itself and each of its branches, when each was
 * started and by whom, when and by whom it was merged back, and who is on it now. Read from the
 * vault's signed history (`Branch …` and `Merge …` commits, `branches.ts`) and from presence. Pure,
 * so the picture can be tested without a server.
 */

/** What the map needs of a vault commit. */
export interface MapCommit {
  readonly author: string;
  readonly message: string;
  readonly at: string;
  readonly tree: Readonly<Record<string, { readonly name: string; readonly branchOf?: string }>>;
}

/** What the map needs of someone with a project open. */
export interface MapPerson {
  readonly name: string;
  readonly device: string;
  readonly project: string;
  readonly mode: 'editing' | 'viewing';
}

export interface MapEvent {
  readonly at: string;
  /** Who did it, by name ("You" for this user). */
  readonly by: string;
}

export interface MapLine {
  readonly id: string;
  /** "Main" for the project itself, the branch's own name otherwise ("Taller lid"). */
  readonly name: string;
  readonly main: boolean;
  /** Null for the project itself, or for a branch older than the history the server keeps. */
  readonly started: MapEvent | null;
  readonly merges: readonly MapEvent[];
  readonly people: readonly MapPerson[];
}

export interface BranchMap {
  /** The project first, then its branches in the order they were started. */
  readonly lines: readonly MapLine[];
  /**
   * Every start and merge, oldest first. The map spaces them evenly: what matters is the order,
   * and a day between two merges would otherwise squeeze a busy hour into a hair.
   */
  readonly moments: readonly string[];
}

/**
 * The map of the project `root` (or of the project a branch `root` belongs to). `commits` are
 * newest first, as `Repository.history` returns them; `names` turns a user id into a name.
 */
export function branchMap(
  root: string,
  commits: readonly MapCommit[],
  present: readonly MapPerson[],
  names: (user: string) => string,
): BranchMap {
  const tree = commits[0]?.tree ?? {};
  const main = tree[root]?.branchOf ?? root;
  const mainName = tree[main]?.name ?? '';
  const ids = Object.keys(tree).filter((id) => tree[id]?.branchOf === main);

  const started = new Map<string, MapEvent>();
  // Newest first: the last commit that still holds the branch is the one that started it, as long
  // as the history reaches back that far (the commit before it has no such branch).
  for (const [index, commit] of commits.entries()) {
    for (const id of ids) {
      if (commit.tree[id] === undefined) continue;
      const older = commits[index + 1];
      if (older === undefined) started.delete(id);
      else if (older.tree[id] === undefined)
        started.set(id, { at: commit.at, by: names(commit.author) });
    }
  }

  const merges = new Map<string, MapEvent[]>();
  for (const commit of commits) {
    const id = ids.find((each) => commit.message === `Merge ${tree[each]?.name ?? ''}`);
    if (id === undefined) continue;
    merges.set(id, [{ at: commit.at, by: names(commit.author) }, ...(merges.get(id) ?? [])]);
  }

  const peopleOn = (id: string) => present.filter((person) => person.project === id);
  const branches = ids
    .map(
      (id): MapLine => ({
        id,
        name: shortName(tree[id]?.name ?? '', mainName),
        main: false,
        started: started.get(id) ?? null,
        merges: merges.get(id) ?? [],
        people: peopleOn(id),
      }),
    )
    .sort(
      (a, b) =>
        (a.started?.at ?? '').localeCompare(b.started?.at ?? '') || a.id.localeCompare(b.id),
    );

  const lines: MapLine[] = [
    { id: main, name: 'Main', main: true, started: null, merges: [], people: peopleOn(main) },
    ...branches,
  ];
  const moments = [
    ...new Set(
      branches.flatMap((line) => [
        ...(line.started === null ? [] : [line.started.at]),
        ...line.merges.map((merge) => merge.at),
      ]),
    ),
  ].sort();
  return { lines, moments };
}

/** "Bracket (Taller lid)" is the branch "Taller lid" of "Bracket". */
export function shortName(full: string, mainName: string): string {
  const prefix = `${mainName} (`;
  return full.startsWith(prefix) && full.endsWith(')') ? full.slice(prefix.length, -1) : full;
}

/**
 * Where a moment sits across the map, from 0 (left) to 1 (now, at the right). Moments are spaced
 * evenly, with room before the first and before now.
 */
export function across(moments: readonly string[], at: string | null): number {
  if (at === null) return 0;
  const index = moments.indexOf(at);
  return index < 0 ? 0 : (index + 1) / (moments.length + 1);
}
