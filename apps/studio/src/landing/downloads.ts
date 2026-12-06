/**
 * How often Bezier was downloaded: GitHub's download count of every installer, summed over the
 * releases of the public repository and the retired one that held the downloads up to 1.5.1.
 *
 * Only installers count (dmg, msi, exe, AppImage, deb, rpm). Signatures, checksums, build notes,
 * `latest.json` and the macOS updater archive (`Bezier.app.tar.gz`) are files the updater or a
 * curious reader fetches, not downloads. On Windows and Linux the updater fetches the installer
 * itself, so updates there count too; GitHub's numbers cannot tell them apart.
 *
 * GitHub allows 60 unauthenticated requests an hour per address, so the sum is kept for a day and
 * asked for at most once a day, with no headers that say who asks.
 */

export const RELEASE_REPOSITORIES = [
  'ProfessorEngineergit/Bezier',
  'ProfessorEngineergit/Bezier-app',
] as const;

const INSTALLER = /\.(dmg|msi|exe|appimage|deb|rpm)$/i;
const PAGE = 100;
/** No release list is near this long; it only stops a loop on an odd answer. */
const MOST_PAGES = 10;
const KEY = 'bezier.downloads';
const DAY = 24 * 60 * 60 * 1000;

export interface ReleaseAsset {
  name: string;
  download_count: number;
}

export interface Release {
  assets?: readonly ReleaseAsset[];
}

export function isInstaller(name: string): boolean {
  return INSTALLER.test(name);
}

export function sumInstallerDownloads(releases: readonly Release[]): number {
  let sum = 0;
  for (const release of releases)
    for (const asset of release.assets ?? [])
      if (isInstaller(asset.name) && Number.isFinite(asset.download_count))
        sum += Math.max(0, asset.download_count);
  return sum;
}

/** Asks GitHub for every release of both repositories; throws when any answer is not usable. */
export async function countDownloads(fetcher: typeof fetch = fetch): Promise<number> {
  let sum = 0;
  for (const repository of RELEASE_REPOSITORIES) {
    for (let page = 1; page <= MOST_PAGES; page++) {
      const response = await fetcher(
        `https://api.github.com/repos/${repository}/releases?per_page=${PAGE}&page=${page}`,
        { credentials: 'omit', referrerPolicy: 'no-referrer' },
      );
      if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
      const releases = (await response.json()) as unknown;
      if (!Array.isArray(releases)) throw new Error('GitHub answered with something else');
      sum += sumInstallerDownloads(releases as Release[]);
      if (releases.length < PAGE) break;
    }
  }
  return sum;
}

export interface CachedDownloads {
  downloads: number;
  at: number;
}

function browserStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function readCachedDownloads(storage = browserStorage()): CachedDownloads | null {
  try {
    const stored = JSON.parse(storage?.getItem(KEY) ?? 'null') as Partial<CachedDownloads> | null;
    if (typeof stored?.downloads === 'number' && typeof stored.at === 'number')
      return { downloads: stored.downloads, at: stored.at };
  } catch {
    // A broken entry counts as none.
  }
  return null;
}

let asking: Promise<number | null> | null = null;

/**
 * A new count when the kept one is older than a day or missing, otherwise null. Failures give null
 * and keep the old count; the next start tries again. One question at a time per session.
 */
export function refreshDownloads(
  count: () => Promise<number>,
  now = Date.now(),
  storage = browserStorage(),
): Promise<number | null> {
  const cached = readCachedDownloads(storage);
  if (cached !== null && now - cached.at < DAY && cached.at <= now) return Promise.resolve(null);
  asking ??= count()
    .then((downloads) => {
      try {
        storage?.setItem(KEY, JSON.stringify({ downloads, at: now }));
      } catch {
        // Shown anyway; only keeping it is lost.
      }
      return downloads;
    })
    .catch(() => null)
    .finally(() => {
      asking = null;
    });
  return asking;
}
