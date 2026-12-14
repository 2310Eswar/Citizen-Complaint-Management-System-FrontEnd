import React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  closeLabel?: string;
  contentClassName?: string;
}

export const Dialog: React.FC<DialogProps> = ({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  closeLabel = 'Close dialog',
  contentClassName = '',
}) => {
  const portalContainer = typeof document !== 'undefined' ? document.body : undefined;

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal container={portalContainer}>
        <DialogPrimitive.Overlay className="civic-dialog-overlay fixed inset-0 z-50 bg-black/55 backdrop-blur-sm" />
        <DialogPrimitive.Content
          className={`civic-dialog-content flex flex-col overflow-hidden border border-border bg-[var(--shell)] shadow-floating focus:outline-none dark:border-white/[0.1] ${contentClassName}`}
        >
          {/* Fixed dialog header */}
          <div className="flex shrink-0 items-start justify-between gap-4 border-b border-border/80 px-6 py-4 dark:border-white/[0.08]">
            <div className="min-w-0 space-y-1">
              <DialogPrimitive.Title className="font-display text-lg font-bold tracking-tight text-ink">
                {title}
              </DialogPrimitive.Title>
              {description && (
                <DialogPrimitive.Description className="text-sm leading-snug text-ink-muted">
                  {description}
                </DialogPrimitive.Description>
              )}
            </div>
            <DialogPrimitive.Close
              aria-label={closeLabel}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </DialogPrimitive.Close>
          </div>

          {/* Independently scrollable body */}
          <div className="civic-dialog-body min-h-0 flex-1 px-6 py-4">{children}</div>

          {/* Sticky footer when explicit footer actions are supplied */}
          {footer && (
            <div className="flex shrink-0 flex-wrap justify-end gap-3 border-t border-border/80 bg-[var(--shell)] px-6 py-3.5 dark:border-white/[0.08]">
              {footer}
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};
