import { useEffect, useId, useRef } from 'react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel = 'CANCEL',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const titleId = useId();
  const messageId = useId();
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return undefined;
    cancelBtnRef.current?.focus();

    // capture phase keeps Escape from also closing an underlying modal
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onCancel} aria-hidden="true" />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={messageId}
        className="relative z-10 w-full max-w-sm rounded-2xl border border-[var(--line-strong)] bg-[var(--bg)] p-5 shadow-2xl"
      >
        <h2
          id={titleId}
          className="font-display-clock text-sm font-extrabold tracking-[0.18em] text-[var(--ink)]"
        >
          {title}
        </h2>
        <p id={messageId} className="mt-3 text-xs leading-relaxed text-[var(--ink-muted)]">
          {message}
        </p>

        <div className="mt-5 flex items-center justify-end gap-2 border-t border-[var(--line)] pt-4">
          <button
            ref={cancelBtnRef}
            type="button"
            onClick={onCancel}
            className="rounded-full border border-[var(--line)] px-4 py-2 text-[11px] font-semibold tracking-[0.12em] text-[var(--ink-muted)] hover:border-[var(--ink)] hover:text-[var(--ink)]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-full bg-[var(--invert-bg)] px-5 py-2 text-[11px] font-semibold tracking-[0.14em] text-[var(--invert-ink)] transition-opacity hover:opacity-85"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
