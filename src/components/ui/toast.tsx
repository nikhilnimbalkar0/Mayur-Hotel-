import { CheckCircle2, AlertTriangle, Info, X, XCircle } from 'lucide-react';
import { useUIStore } from '@/stores/useUIStore';
import { cn } from '@/utils/cn';

export function ToastContainer() {
  const { toasts, dismissToast } = useUIStore();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.variant === 'success'
            ? CheckCircle2
            : toast.variant === 'warning'
              ? AlertTriangle
              : toast.variant === 'error'
                ? XCircle
                : Info;

        return (
          <div
            key={toast.id}
            className={cn(
              'flex items-start gap-3 rounded-xl border bg-white p-3.5 shadow-lg',
              toast.variant === 'success' && 'border-emerald-200',
              toast.variant === 'warning' && 'border-amber-200',
              toast.variant === 'error' && 'border-red-200',
              (!toast.variant || toast.variant === 'default') && 'border-[#E7E5E4]'
            )}
          >
            <Icon
              className={cn(
                'mt-0.5 h-4 w-4 shrink-0',
                toast.variant === 'success' && 'text-emerald-700',
                toast.variant === 'warning' && 'text-amber-700',
                toast.variant === 'error' && 'text-red-700',
                (!toast.variant || toast.variant === 'default') && 'text-[#9A3412]'
              )}
            />
            <div className="flex-1 text-sm">
              <p className="font-medium text-[#1C1917]">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs text-[#57534E]">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 text-[#78716C] hover:bg-[#F3F0EA] hover:text-[#1C1917] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
