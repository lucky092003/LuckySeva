import { useTranslation } from '@/i18n/language';
import { AlertTriangle } from 'lucide-react';
import { Button } from './ui';
import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';

const FOCUSABLE = 'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), a[href]';

/**
 * In-app replacement for `window.confirm`.
 *
 * The Android WebView Capacitor ships does not implement `confirm()`: it
 * resolves `false` and never paints a dialog, so every destructive action
 * guarded by it (declining a request, cancelling a booking) silently did
 * nothing on the device.
 */
export const ConfirmDialog = ({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Keep',
  busy = false,
  onConfirm,
  onCancel,
  extra,
}: {
  open: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  extra?: ReactNode;
}) => {
  const { t } = useTranslation();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fallbackRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const messageId = useId();
  const supportsModal = typeof HTMLDialogElement !== 'undefined' &&
    typeof HTMLDialogElement.prototype.showModal === 'function';

  useLayoutEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (dialog) {
      dialog.showModal();
      return () => dialog.close();
    }
    const fallback = fallbackRef.current;
    if (!fallback) return;
    const opener = document.activeElement;
    (fallback.querySelector<HTMLElement>(FOCUSABLE) ?? fallback).focus();
    return () => { if (opener instanceof HTMLElement) opener.focus(); };
  }, [open, supportsModal]);

  const labels = { 'aria-labelledby': titleId, 'aria-describedby': message ? messageId : undefined };
  const content = (
    <>
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-red-50 text-red-500">
        <AlertTriangle size={20} />
      </div>
      <h2 id={titleId} className="mt-3 text-base font-bold text-gray-900">{title}</h2>
      {message && <p id={messageId} className="mt-1 text-xs leading-relaxed text-gray-500 whitespace-pre-wrap">{message}</p>}
      {extra && <div className="mt-3">{extra}</div>}
      <div className="mt-5 flex gap-2">
        <Button variant="outline" onClick={onCancel} disabled={busy} className="min-h-11 flex-1 py-2.5 text-xs">
          {t(cancelLabel)}
        </Button>
        <Button variant="danger" onClick={onConfirm} disabled={busy} className="min-h-11 flex-1 py-2.5 text-xs">
          {t(busy ? 'Working...' : confirmLabel)}
        </Button>
      </div>
    </>
  );

  if (supportsModal) {
    return (
      <dialog
        ref={dialogRef}
        {...labels}
        onCancel={(event) => {
          event.preventDefault();
          if (!busy) onCancel();
        }}
        className="fixed inset-0 m-auto max-h-[calc(100dvh_-_3rem)] w-[calc(100%_-_3rem)] max-w-sm overflow-y-auto rounded-2xl bg-white p-5 shadow-xl backdrop:bg-gray-900/50"
      >
        {content}
      </dialog>
    );
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 px-6">
      <div
        ref={fallbackRef}
        role="dialog"
        aria-modal="true"
        {...labels}
        tabIndex={-1}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            if (!busy) onCancel();
          }
          if (event.key !== 'Tab') return;
          const controls = event.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE);
          const first = controls[0];
          const last = controls[controls.length - 1];
          const active = document.activeElement;
          if (!first || active === event.currentTarget || active === (event.shiftKey ? first : last)) {
            event.preventDefault();
            (event.shiftKey ? last : first)?.focus();
          }
        }}
        className="max-h-[calc(100%_-_3rem)] w-full max-w-sm overflow-y-auto rounded-2xl bg-white p-5 shadow-xl"
      >
        {content}
      </div>
    </div>
  );
};
