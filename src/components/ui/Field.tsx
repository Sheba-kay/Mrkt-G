import React, { useCallback, useRef, useState } from 'react';
import { AlertCircle } from 'lucide-react';

/**
 * Inline form errors.
 *
 * - A field's error shows once the person leaves it with something typed, or after
 *   they try to submit. Empty fields are not flagged just for being tabbed through.
 * - Once shown, the message updates live as they type and disappears when fixed.
 * - Errors the server sends back (`ApiError.fields`) show on the same field until it changes.
 * - Submitting with errors moves focus to the first invalid field.
 */

export const errorId = (fieldId: string) => `${fieldId}-error`;

/** The message under a field. Pair with `invalid(fieldId, message)` on the input. */
export const FieldError: React.FC<{ id: string; message?: string; className?: string }> = ({ id, message, className = '' }) =>
  message ? (
    <p id={errorId(id)} className={`text-[11px] text-rose-400 mt-1 flex items-start gap-1 ${className}`}>
      <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-px" aria-hidden="true" />
      <span>{message}</span>
    </p>
  ) : null;

/** aria attributes linking an input to its error message. */
export const invalid = (fieldId: string, message?: string) => ({
  'aria-invalid': message ? (true as const) : undefined,
  'aria-describedby': message ? errorId(fieldId) : undefined
});

/** Extra classes for an input in the error state (red border, red focus). */
export const errorRing = (message?: string) => (message ? ' !border-rose-500 focus:!border-rose-400 focus:!ring-rose-500/20' : '');

/** "123/2000" counter that turns amber near the limit and red over a minimum shortfall. */
export const CharCount: React.FC<{ value: string; max: number; min?: number; id?: string }> = ({ value, max, min, id }) => {
  const n = value.trim().length;
  const tone = n > max ? 'text-rose-400' : n > max * 0.9 ? 'text-amber-400' : min && n > 0 && n < min ? 'text-stone-400' : 'text-stone-500';
  return (
    <span id={id} className={`text-[10px] tabular-nums ${tone}`}>
      {min && n < min ? `${n}/${min} min` : `${n}/${max}`}
    </span>
  );
};

/** Moves focus to the first invalid field inside `root` (after React has rendered the errors). */
export function focusFirstInvalid(root: HTMLElement | null) {
  setTimeout(() => {
    const el = root?.querySelector<HTMLElement>('[aria-invalid="true"]');
    if (!el) return;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, 0);
}

/**
 * Tracks which errors to show for a form.
 * `errors` is the full current result of a validator; call it on every render.
 */
export function useFieldErrors<K extends string>(errors: Partial<Record<K, string>>) {
  const [touched, setTouched] = useState<Partial<Record<K, true>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [server, setServer] = useState<Partial<Record<K, string>>>({});
  const formRef = useRef<HTMLFormElement>(null);

  /** The message to show for a field right now, if any. */
  const errorFor = (k: K): string | undefined => server[k] || (submitted || touched[k] ? errors[k] : undefined);

  /** onBlur handler: only flags the field if something was entered. */
  const blur = (k: K, value?: unknown) => () => {
    const filled = typeof value === 'string' ? value.trim() !== '' : value !== undefined && value !== null && value !== false;
    if (filled) setTouched(t => (t[k] ? t : { ...t, [k]: true }));
  };

  /** Call when a field changes: drops a stale server message for it. */
  const changed = (k: K) => {
    if (server[k]) setServer(s => ({ ...s, [k]: undefined }));
  };

  /** Call on submit. Returns true when the form is valid; otherwise shows every error and focuses the first. */
  const check = (root: HTMLElement | null = formRef.current) => {
    setSubmitted(true);
    if (Object.values(errors).some(Boolean)) {
      focusFirstInvalid(root);
      return false;
    }
    return true;
  };

  /** Show errors the API returned in `fields` (unknown keys are ignored). Returns true if any matched. */
  const fromServer = (fields: Record<string, string> | undefined, root: HTMLElement | null = formRef.current) => {
    if (!fields || !Object.keys(fields).length) return false;
    setServer(fields as Partial<Record<K, string>>);
    focusFirstInvalid(root);
    return true;
  };

  const reset = useCallback(() => {
    setTouched({});
    setSubmitted(false);
    setServer({});
  }, []);

  return { errorFor, blur, changed, check, fromServer, reset, formRef, submitted };
}
