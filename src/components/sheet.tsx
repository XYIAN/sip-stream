import { Dialog } from 'primereact/dialog';
import type { ReactNode } from 'react';

interface SheetProps {
  title: string;
  open: boolean;
  onClose?: () => void;
  children: ReactNode;
}

/** A dialog that sits at the bottom of a phone and in the middle of anything wider. */
export function Sheet({ title, open, onClose, children }: SheetProps) {
  const dismissable = onClose !== undefined;
  return (
    <Dialog
      header={title}
      visible={open}
      onHide={() => onClose?.()}
      closable={dismissable}
      closeOnEscape={dismissable}
      dismissableMask={dismissable}
      draggable={false}
      resizable={false}
      blockScroll
      pt={{
        mask: { className: 'sheet-mask' },
        root: { className: 'sheet' },
        header: { className: 'sheet-header' },
        headerTitle: { className: 'sheet-title', role: 'heading', 'aria-level': 2 },
        closeButton: { className: 'icon-button' },
        content: { className: 'sheet-content' },
      }}
    >
      {children}
    </Dialog>
  );
}
