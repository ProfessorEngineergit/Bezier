import { describe, expect, it } from 'vitest';
import {
  countDownloads,
  isInstaller,
  readCachedDownloads,
  refreshDownloads,
  sumInstallerDownloads,
} from './downloads.js';

// The asset names of v1.6.0 on the public repository, as GitHub lists them.
const V160 = [
  ['Bezier-1.6.0-1.x86_64.rpm', 2],
  ['Bezier-1.6.0-1.x86_64.rpm.sig', 1],
  ['Bezier.app.tar.gz', 2],
  ['Bezier.app.tar.gz.sig', 1],
  ['Bezier_1.6.0.dmg', 2],
  ['Bezier_1.6.0_amd64.AppImage', 2],
  ['Bezier_1.6.0_amd64.AppImage.sig', 1],
  ['Bezier_1.6.0_amd64.deb', 2],
  ['Bezier_1.6.0_x64-setup.exe', 4],
  ['Bezier_1.6.0_x64-setup.exe.sig', 1],
  ['Bezier_1.6.0_x64_en-US.msi', 2],
  ['BUILD-INFO-macOS.txt', 1],
  ['latest.json', 8],
  ['RELEASE_NOTES.md', 1],
  ['SHA256SUMS-Windows.txt', 1],
].map(([name, download_count]) => ({
  name: name as string,
  download_count: download_count as number,
}));

class MemoryStorage {
  items = new Map<string, string>();
  getItem(key: string) {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.items.set(key, value);
  }
}
const memory = () => new MemoryStorage() as unknown as Storage;

describe('download count', () => {
  it('counts installers and leaves out signatures, checksums and updater files', () => {
    expect(V160.filter((asset) => isInstaller(asset.name)).map((asset) => asset.name)).toEqual([
      'Bezier-1.6.0-1.x86_64.rpm',
      'Bezier_1.6.0.dmg',
      'Bezier_1.6.0_amd64.AppImage',
      'Bezier_1.6.0_amd64.deb',
      'Bezier_1.6.0_x64-setup.exe',
      'Bezier_1.6.0_x64_en-US.msi',
    ]);
    expect(sumInstallerDownloads([{ assets: V160 }, { assets: V160 }, {}])).toBe(28);
  });

  it('pages through both repositories and sums them', async () => {
    const asked: string[] = [];
    const full = Array.from({ length: 100 }, () => ({
      assets: [{ name: 'a.dmg', download_count: 1 }],
    }));
    const fetcher = (async (url: string, init?: RequestInit) => {
      asked.push(url);
      expect(init?.headers).toBeUndefined();
      const body = url.includes('Bezier-app')
        ? [{ assets: V160 }]
        : url.endsWith('page=1')
          ? full
          : [{ assets: [{ name: 'b.msi', download_count: 5 }] }];
      return new Response(JSON.stringify(body));
    }) as typeof fetch;
    expect(await countDownloads(fetcher)).toBe(100 + 5 + 14);
    expect(asked).toHaveLength(3);
  });

  it('gives up on an answer that is not a release list', async () => {
    const limited = (async () =>
      new Response('{"message":"rate limit"}', { status: 403 })) as typeof fetch;
    await expect(countDownloads(limited)).rejects.toThrow();
  });

  it('asks at most once a day and keeps the count', async () => {
    const storage = memory();
    let asked = 0;
    const count = async () => {
      asked++;
      return 671;
    };
    expect(await refreshDownloads(count, 1000, storage)).toBe(671);
    expect(readCachedDownloads(storage)).toEqual({ downloads: 671, at: 1000 });
    expect(await refreshDownloads(count, 1000 + 60_000, storage)).toBeNull();
    expect(asked).toBe(1);
    expect(await refreshDownloads(count, 1000 + 25 * 3600_000, storage)).toBe(671);
    expect(asked).toBe(2);
  });

  it('keeps the old count when GitHub cannot be reached', async () => {
    const storage = memory();
    storage.setItem('bezier.downloads', JSON.stringify({ downloads: 12, at: 0 }));
    const offline = () => Promise.reject(new Error('offline'));
    expect(await refreshDownloads(offline, 2 * 24 * 3600_000, storage)).toBeNull();
    expect(readCachedDownloads(storage)?.downloads).toBe(12);
    expect(readCachedDownloads(memory())).toBeNull();
  });
});
