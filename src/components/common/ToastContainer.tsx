import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react'
import { dismissToast, useToasts } from '@/lib/toast'

export function ToastContainer() {
  const toasts = useToasts()
  if (toasts.length === 0) return null

  return (
    <div
      className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((item) => (
        <div
          key={item.id}
          className="pointer-events-auto flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-bg-surface border border-border-strong shadow-lg text-xs text-text-primary animate-slide-up"
        >
          {item.variant === 'success' && (
            <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
          )}
          {item.variant === 'error' && (
            <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0" />
          )}
          {item.variant === 'info' && <Info className="w-4 h-4 text-accent flex-shrink-0" />}
          <span className="flex-1 leading-snug">{item.message}</span>
          <button
            type="button"
            onClick={() => dismissToast(item.id)}
            className="text-text-muted hover:text-text-primary p-0.5 rounded"
            aria-label="关闭提示"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  )
}
