import type { DashboardIndex } from '@bezier/storage';
import { FolderIcon } from '@bezier/ui';
import { Button, Dialog, List, Row } from '@bezier/ui/system';
import type { ReactNode } from 'react';
import type { DocumentInfo } from './boot.js';

interface MoveProjectDialogProps {
  doc: DocumentInfo;
  index: DashboardIndex;
  currentFolder: string | null;
  onClose: () => void;
  onMove: (folderId: string | null) => void;
  restoreFocusTo: HTMLElement | null;
}

export function MoveProjectDialog({
  doc,
  index,
  currentFolder,
  onClose,
  onMove,
  restoreFocusTo,
}: MoveProjectDialogProps) {
  return (
    <LibraryDialog
      label="Move project"
      onClose={onClose}
      restoreFocusTo={restoreFocusTo}
      actions={<Button onClick={onClose}>Cancel</Button>}
      title={`Move “${doc.name}”`}
    >
      <p className="bz-dialog__text">Choose where this project should live.</p>
      <List label="Folders">
        {[{ id: null, name: 'Projects' }, ...index.folders].map((folder) => (
          <Row
            icon={<FolderIcon />}
            key={folder.id ?? 'projects'}
            name={folder.name}
            onClick={() => onMove(folder.id)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') onMove(folder.id);
            }}
            selected={currentFolder === folder.id}
            tabIndex={0}
            trail={currentFolder === folder.id ? 'Current' : undefined}
          />
        ))}
      </List>
    </LibraryDialog>
  );
}

export interface LibraryDialogProps {
  label: string;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Buttons at the foot, the main one last. */
  actions?: ReactNode;
  /**
   * Focused again once the dialog closes. The caller must capture it synchronously before the
   * card's menu unmounts; see `ConfirmDialog`'s `restoreFocusTo`, which this mirrors.
   */
  restoreFocusTo: HTMLElement | null;
}

/** A dialog of the library and of sharing: the design system's dialog under its old name. */
export function LibraryDialog({
  label,
  title,
  onClose,
  children,
  actions,
  restoreFocusTo,
}: LibraryDialogProps) {
  return (
    <Dialog
      actions={actions}
      className="library-dialog"
      label={label}
      onClose={onClose}
      title={title}
      trigger={restoreFocusTo}
    >
      {children}
    </Dialog>
  );
}
