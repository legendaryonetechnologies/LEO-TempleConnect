import React, { useEffect } from 'react';
import { X, AlertTriangle, CheckCircle2, Info, AlertCircle } from 'lucide-react';
import { cn, getStatusBadgeClass } from '../lib/utils';
import { useTempleStore } from '../store/useTempleStore';

export const StatusBadge: React.FC<{ status: string; className?: string }> = ({ status, className }) => (
  <span
    className={cn(
      'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
      getStatusBadgeClass(status),
      className
    )}
  >
    {status}
  </span>
);

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D9CBB8] bg-[#FDFBF7] px-6 py-12 text-center dark:border-[#3F312C] dark:bg-[#1E1715]">
    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#FEEED4] text-[#9A3412] dark:bg-[#3A251B] dark:text-[#FCD9A5]">
      {icon}
    </div>
    <h3 className="text-sm font-semibold text-[#241A16] dark:text-[#F4ECE4]">{title}</h3>
    <p className="mt-1 max-w-sm text-xs text-[#6E5C52] dark:text-[#B5A398]">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  size = 'md',
  children,
  footer,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const widths = {
    sm: 'max-w-md',
    md: 'max-w-xl',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px] no-print"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={cn(
          'flex max-h-[90vh] w-full flex-col overflow-hidden rounded-2xl border border-[#E5D9C8] bg-[#FDFBF7] shadow-2xl dark:border-[#3A2E29] dark:bg-[#1E1715]',
          widths[size]
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-[#E5D9C8] px-5 py-4 dark:border-[#342925]">
          <div>
            <h2 className="font-serif text-lg font-semibold text-[#241A16] dark:text-[#F4ECE4]">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-[#6E5C52] dark:text-[#B5A398]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[#6E5C52] transition hover:bg-[#F2EAE0] hover:text-[#241A16] dark:text-[#B5A398] dark:hover:bg-[#2E2421] dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-[#E5D9C8] bg-[#FAF6EF] px-5 py-3 dark:border-[#342925] dark:bg-[#191311]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const Drawer: React.FC<DrawerProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[1px] no-print"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-lg flex-col border-l border-[#E5D9C8] bg-[#FDFBF7] shadow-2xl dark:border-[#3A2E29] dark:bg-[#1E1715]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-[#E5D9C8] px-5 py-4 dark:border-[#342925]">
          <div>
            <h2 className="font-serif text-lg font-semibold text-[#241A16] dark:text-[#F4ECE4]">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-[#6E5C52] dark:text-[#B5A398]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded-lg p-1.5 text-[#6E5C52] transition hover:bg-[#F2EAE0] dark:text-[#B5A398] dark:hover:bg-[#2E2421]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-[#E5D9C8] bg-[#FAF6EF] px-5 py-3 dark:border-[#342925] dark:bg-[#191311]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  destructive = false,
  onConfirm,
  onCancel,
}) => (
  <Modal
    open={open}
    onClose={onCancel}
    title={title}
    size="sm"
    footer={
      <>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-[#D9CBB8] bg-white px-3.5 py-2 text-xs font-medium text-[#4A3B32] transition hover:bg-[#F2EAE0] dark:border-[#463832] dark:bg-[#271F1C] dark:text-[#E5D9C8]"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className={cn(
            'rounded-lg px-3.5 py-2 text-xs font-medium text-white transition',
            destructive
              ? 'bg-rose-700 hover:bg-rose-800'
              : 'bg-[#6B1D2C] hover:bg-[#521420]'
          )}
        >
          {confirmLabel}
        </button>
      </>
    }
  >
    <div className="flex items-start gap-3">
      <div
        className={cn(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
          destructive
            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
            : 'bg-[#FEEED4] text-[#9A3412] dark:bg-[#3A251B] dark:text-[#FCD9A5]'
        )}
      >
        <AlertTriangle className="h-4 w-4" />
      </div>
      <p className="text-sm leading-relaxed text-[#4A3B32] dark:text-[#D9CCC2]">{message}</p>
    </div>
  </Modal>
);

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useTempleStore();
  if (!toasts.length) return null;

  return (
    <div className="fixed right-4 bottom-4 z-[60] flex w-full max-w-sm flex-col gap-2 no-print" aria-live="polite">
      {toasts.map((t) => {
        const icon =
          t.variant === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          ) : t.variant === 'error' ? (
            <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
          ) : t.variant === 'warning' ? (
            <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          ) : (
            <Info className="h-4 w-4 text-[#9A3412] dark:text-[#FCD9A5]" />
          );
        return (
          <div
            key={t.id}
            className="flex items-start gap-2.5 rounded-xl border border-[#E5D9C8] bg-white px-3.5 py-3 shadow-lg dark:border-[#3E312B] dark:bg-[#241C19]"
          >
            <span className="mt-0.5 shrink-0">{icon}</span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#241A16] dark:text-[#F4ECE4]">{t.title}</p>
              {t.description && (
                <p className="mt-0.5 text-xs text-[#6E5C52] dark:text-[#B5A398]">{t.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 text-[#8A776C] hover:text-[#241A16] dark:hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

export const PageHeader: React.FC<{
  title: string;
  description: string;
  actions?: React.ReactNode;
  badge?: string;
}> = ({ title, description, actions, badge }) => (
  <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="font-serif text-2xl font-semibold tracking-tight text-[#241A16] dark:text-[#F4ECE4]">
          {title}
        </h1>
        {badge && (
          <span className="rounded-full border border-[#FCD9A5] bg-[#FFF8ED] px-2.5 py-0.5 text-[11px] font-medium text-[#9A3412] dark:border-[#6B4423] dark:bg-[#332016] dark:text-[#FCD9A5]">
            {badge}
          </span>
        )}
      </div>
      <p className="mt-1 text-sm text-[#6E5C52] dark:text-[#B5A398]">{description}</p>
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2 no-print">{actions}</div>}
  </div>
);

export const FieldLabel: React.FC<{
  label: string;
  required?: boolean;
  htmlFor?: string;
  hint?: string;
}> = ({ label, required, htmlFor, hint }) => (
  <label
    htmlFor={htmlFor}
    className="mb-1 flex items-center justify-between text-xs font-medium text-[#4A3B32] dark:text-[#E5D9C8]"
  >
    <span>
      {label}
      {required && <span className="ml-0.5 text-rose-600">*</span>}
    </span>
    {hint && <span className="text-[11px] font-normal text-[#8A776C]">{hint}</span>}
  </label>
);

export const inputClass =
  'w-full rounded-lg border border-[#D9CBB8] bg-white px-3 py-2 text-sm text-[#241A16] placeholder-[#9B897E] transition focus:border-[#9A3412] focus:outline-none focus:ring-2 focus:ring-[#D97706]/25 dark:border-[#463832] dark:bg-[#171210] dark:text-[#F4ECE4] dark:placeholder-[#7A685E]';

export const btnPrimaryClass =
  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#6B1D2C] px-3.5 py-2 text-xs font-medium text-[#FFF8ED] shadow-xs transition hover:bg-[#521420] disabled:cursor-not-allowed disabled:opacity-50';

export const btnSaffronClass =
  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#C2410C] px-3.5 py-2 text-xs font-medium text-white shadow-xs transition hover:bg-[#9A3412] disabled:cursor-not-allowed disabled:opacity-50';

export const btnSecondaryClass =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#D9CBB8] bg-white px-3.5 py-2 text-xs font-medium text-[#4A3B32] transition hover:bg-[#F2EAE0] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#463832] dark:bg-[#241C19] dark:text-[#E5D9C8] dark:hover:bg-[#2E2421]';
