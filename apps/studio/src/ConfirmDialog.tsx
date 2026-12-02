/**
 * A second step for actions that cannot be undone, on the design system's dialog: the question,
 * one sentence of what it means, Cancel first (and focused), the action last in the danger colour.
 */

import { Button, Dialog } from '@bezier/ui/system';
import { useRef } from 'react';

interface ConfirmDialogProps {
  title: string;
  detail: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
  /**
   * Focused again once the dialog closes. The caller must capture it synchronously before the
   * opener (a menu item, a card's more button) unmounts: opening the dialog usually replaces that
   * menu in the same render, and by then focus has fallen to `<body>`.
   */
  restoreFocusTo: HTMLElement | null;
}

export function ConfirmDialog({
  title,
  detail,
  confirmLabel,
  onCancel,
  onConfirm,
  restoreFocusTo,
}: ConfirmDialogProps) {
  // A double click confirms once, and a cancel after confirming is not a second answer.
  const committed = useRef(false);
  const confirm = () => {
    if (committed.current) return;
    committed.current = true;
    onConfirm();
  };
  const dismiss = () => {
    if (!committed.current) onCancel();
  };
  return (
    <Dialog
      actions={
        <>
          <Button onClick={dismiss}>Cancel</Button>
          <Button onClick={confirm} variant="danger">
            {confirmLabel}
          </Button>
        </>
      }
      alert
      className="confirm-dialog"
      label={title}
      onClose={dismiss}
      title={title}
      trigger={restoreFocusTo}
    >
      <p className="bz-dialog__text">{detail}</p>
    </Dialog>
  );
}
