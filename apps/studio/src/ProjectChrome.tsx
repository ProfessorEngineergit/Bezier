/**
 * Project UI drawn over the canvas that is not geometry: the export menu behind its title-bar
 * button, and the collaborators in a shared project.
 *
 * Project notices are registered with the shell's notification feed here, keeping their
 * app-owned lifetime while the title bar renders them.
 */

import type { Notice } from '@bezier/ui';
import { useNotificationSource } from '@bezier/ui';
import { useCollab } from './collab/CollabProvider.js';
import { ProjectPeople } from './collab/ProjectPeople.js';
import { type ExportBody, ExportMenu } from './ExportMenu.js';
import type { ExportFormat } from './use-export.js';

export interface ProjectChromeProps {
  exportOpen: boolean;
  onCloseExport: () => void;
  /** Writes the format; `keys` are the bodies that go out, null for all. */
  onExport: (format: ExportFormat, keys: readonly string[] | null) => void;
  bodies: readonly ExportBody[];
  /** The bodies picked in the model: Export starts with those. */
  selectedKeys: readonly string[];
  /** Opened from a body's menu: Export starts with these. */
  exportStart: readonly string[] | null;
  /** Whether a sketch is open or selected, for DXF and SVG. */
  hasSketch: boolean;
  notices: readonly Notice[];
  onDismiss: (id: string) => void;
}

/** The title bar's Export button, which the menu opens under. */
const exportButton = () => document.querySelector<HTMLElement>('.titlebar [data-bar="export"]');

export function ProjectChrome({
  exportOpen,
  onCloseExport,
  onExport,
  bodies,
  selectedKeys,
  exportStart,
  hasSketch,
  notices,
  onDismiss,
}: ProjectChromeProps) {
  useNotificationSource(notices, onDismiss);
  const collab = useCollab();
  const shared = collab.openProject;
  // Someone who may only look, whose link does not allow exports: told so instead of the menu.
  const exportsAllowed = shared === null || collab.mayExport(shared.vault);

  return (
    <>
      <ProjectPeople />
      {exportOpen && exportsAllowed && exportButton() !== null && (
        <ExportMenu
          anchor={exportButton() as HTMLElement}
          bodies={bodies}
          hasSketch={hasSketch}
          onClose={onCloseExport}
          onPick={onExport}
          selectedKeys={selectedKeys}
          startKeys={exportStart}
        />
      )}
      {exportOpen && !exportsAllowed && (
        // Anchored to the right edge, under the button that opened it.
        <div className="menu__anchor menu__anchor--right">
          <div className="menu export-refused" role="status">
            <p>Whoever shared this project has not allowed exporting it.</p>
            <button className="prefs-button" onClick={onCloseExport} type="button">
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
}
