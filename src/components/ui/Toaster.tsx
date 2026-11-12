import React, { useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

// Small global toast system. `toast.*` can be called from anywhere (context,
// event handlers, async callbacks) — no hook or provider needed at call sites.

type ToastKind = 'success' | 'error' | 'info';
interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

let nextId = 1;
const listeners = new Set<(items: ToastItem[]) => void>();
let items: ToastItem[] = [];

function emit() {
  for (const l of listeners) l(items);
}

function push(kind: ToastKind, message: string, durationMs?: number) {
  const id = nextId++;
  items = [...items.slice(-3), { id, kind, message }]; // keep at most 4 on screen
  emit();
  const ms = durationMs ?? (kind === 'error' ? 6000 : 3500);
  setTimeout(() => dismiss(id), ms);
}

function dismiss(id: number) {
  items = items.filter(t => t.id !== id);
  emit();
}

export const toast = {
  success: (message: string, durationMs?: number) => push('success', message, durationMs),
  error: (message: string, durationMs?: number) => push('error', message, durationMs),
  info: (message: string, durationMs?: number) => push('info', message, durationMs)
};

/** "Could not save: <reason>" from any thrown value. */
export const errorText = (prefix: string, err: unknown) =>
  `${prefix}: ${(err as any)?.message || 'Unknown error'}`;

const STYLES: Record<ToastKind, { box: string; icon: React.ReactNode }> = {
  success: { box: 'bg-emerald-900 border-emerald-700 text-emerald-50', icon: <CheckCircle2 className="w-4 h-4 text-emerald-300 flex-shrink-0" /> },
  error: { box: 'bg-rose-950 border-rose-800 text-rose-50', icon: <AlertCircle className="w-4 h-4 text-rose-300 flex-shrink-0" /> },
  info: { box: 'bg-stone-900 border-stone-700 text-stone-50', icon: <Info className="w-4 h-4 text-sky-300 flex-shrink-0" /> }
};

export const Toaster: React.FC = () => {
  const [list, setList] = useState<ToastItem[]>(items);
  useEffect(() => {
    listeners.add(setList);
    return () => {
      listeners.delete(setList);
    };
  }, []);

  return (
    <div
      aria-live="polite"
      className="fixed z-[100] top-3 md:top-20 inset-x-0 md:left-auto md:right-6 flex flex-col items-center md:items-end gap-2 px-4 md:px-0 pointer-events-none"
    >
      {list.map(t => (
        <div
          key={t.id}
          role={t.kind === 'error' ? 'alert' : 'status'}
          className={`pointer-events-auto w-full max-w-sm flex items-start gap-2.5 border rounded-2xl px-3.5 py-3 shadow-2xl text-xs font-medium animate-in fade-in slide-in-from-top-2 ${STYLES[t.kind].box}`}
        >
          {STYLES[t.kind].icon}
          <span className="flex-1 leading-relaxed">{t.message}</span>
          <button onClick={() => dismiss(t.id)} aria-label="Dismiss" className="opacity-60 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};
