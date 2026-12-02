/**
 * Which screen shows (the library, Settings, or a project), told to the window and to the design
 * system: the Dock and Window menu title follow the open project, and dialogs tied to a screen close
 * when the person leaves it, so a report window opened over a model does not follow them into the
 * library (`@bezier/ui/system` layers).
 */

import { setScreen } from '@bezier/ui/system';
import { useEffect } from 'react';

export function useScreen(
  libraryOpen: boolean,
  settingsOpen: boolean,
  openName: string | undefined,
): void {
  const screen = libraryOpen ? 'library' : settingsOpen ? 'settings' : 'project';
  useEffect(() => {
    setScreen(screen);
  }, [screen]);
  useEffect(() => {
    if (!libraryOpen) window.document.title = `Bezier / ${openName ?? 'Untitled'}`;
  }, [libraryOpen, openName]);
}
