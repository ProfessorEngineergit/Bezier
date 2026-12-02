/**
 * Puts the chosen look over `native`. A look comes from an installed plugin that is switched on and
 * was given `ui:look`; its values are checked again by `applyLook`, so nothing but token values can
 * reach the page. Plugins are beta: on stable the house look stays.
 */

import { type InstalledPlugin, listInstalledPlugins, reaches, useChannel } from '@bezier/lessons';
import { applyLook, type Look } from '@bezier/ui/system';
import { useEffect, useState } from 'react';

/** The looks the installed plugins offer, as Settings lists them. */
export function looksOf(installed: readonly InstalledPlugin[]): Look[] {
  return installed.flatMap((plugin) => {
    const look = plugin.manifest.look;
    if (look === undefined || !plugin.enabled || !plugin.granted.includes('ui:look')) return [];
    return [
      { id: plugin.id, name: plugin.manifest.name, dark: look.dark ?? {}, light: look.light ?? {} },
    ];
  });
}

/** The installed looks, read again when Settings opens. */
export function useInstalledLooks(open: boolean): Look[] {
  const allowed = reaches(useChannel(), 'beta');
  const [looks, setLooks] = useState<Look[]>([]);
  useEffect(() => {
    if (!allowed || !open) return;
    let gone = false;
    listInstalledPlugins()
      .then((installed) => !gone && setLooks(looksOf(installed)))
      .catch(() => undefined);
    return () => {
      gone = true;
    };
  }, [allowed, open]);
  return allowed ? looks : [];
}

export function useLook(id: string): void {
  const allowed = reaches(useChannel(), 'beta');
  useEffect(() => {
    if (!allowed || id === 'native') {
      applyLook(document, null);
      return;
    }
    let gone = false;
    listInstalledPlugins()
      .then((installed) => {
        if (gone) return;
        const look = looksOf(installed).find((candidate) => candidate.id === id) ?? null;
        const refused = applyLook(document, look);
        if (refused.length > 0) console.warn('The look left out:', refused.join(' '));
      })
      .catch(() => applyLook(document, null));
    return () => {
      gone = true;
    };
  }, [allowed, id]);
}
