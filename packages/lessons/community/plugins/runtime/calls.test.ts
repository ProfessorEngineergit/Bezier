import { describe, expect, it, vi } from 'vitest';
import type { InstalledPlugin } from '../client/installed.js';
import type { Running } from './bridge.js';
import { handleCall } from './calls.js';
import type { PluginHost } from './contract.js';

function running(granted: InstalledPlugin['granted']): Running {
  return {
    plugin: { id: 'ada.test', granted } as InstalledPlugin,
    identity: { id: 'ada.test', name: 'Test' },
    frame: {} as HTMLIFrameElement,
    port: {} as MessagePort,
    panel: { show: () => {}, hide: () => {}, dispose: () => {} },
    commands: [],
    cleanup: () => {},
  };
}

const host = (menu: PluginHost['menu']) =>
  ({ menu, tokens: () => ({ accent: '#fff' }) }) as unknown as PluginHost;

describe('plugin UI calls', () => {
  it('draws a menu only for a plugin with a panel, and hands back the choice', async () => {
    const menu = vi.fn(async () => 'b');
    const items = [
      { id: 'a', label: 'A' },
      { id: 'b', label: 'B', disabled: true },
    ];
    await expect(handleCall(host(menu), running([]), 'ui.menu', [items, null])).rejects.toThrow(
      'ui:panel',
    );
    expect(
      await handleCall(host(menu), running(['ui:panel']), 'ui.menu', [items, { x: 4, y: 5 }]),
    ).toBe('b');
    expect(menu).toHaveBeenCalledWith(
      { id: 'ada.test', name: 'Test' },
      [
        { id: 'a', label: 'A', disabled: false },
        { id: 'b', label: 'B', disabled: true },
      ],
      { x: 4, y: 5 },
      expect.anything(),
    );
  });

  it('refuses menus that are empty, too long or placed nowhere', async () => {
    const call = (args: unknown[]) =>
      handleCall(
        host(async () => null),
        running(['ui:panel']),
        'ui.menu',
        args,
      );
    await expect(call([[], null])).rejects.toThrow('items');
    const many = Array.from({ length: 31 }, (_, i) => ({ id: String(i), label: 'x' }));
    await expect(call([many, null])).rejects.toThrow('items');
    await expect(call([[{ id: 'a', label: 'x'.repeat(61) }], null])).rejects.toThrow('label');
    await expect(call([[{ id: 'a', label: 'A' }], { x: Number.NaN, y: 0 }])).rejects.toThrow(
      'place',
    );
  });

  it('gives the tokens to every plugin', async () => {
    expect(await handleCall(host(undefined), running([]), 'ui.tokens', [])).toEqual({
      accent: '#fff',
    });
  });
});
