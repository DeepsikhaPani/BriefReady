import { forwardRef, useId } from "react";
import { cn } from "@/lib/cn";

export const inputClasses =
  "w-full rounded-[var(--radius-control)] border border-rule-strong bg-surface px-3 py-2 text-[15px] text-ink placeholder:text-graphite/80 transition-colors hover:border-graphite/60 focus:border-action focus:outline-none focus:ring-3 focus:ring-action-soft disabled:opacity-60";

interface TextAreaFieldProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  hideLabel?: boolean;
  hint?: React.ReactNode;
  /** Shown at the right of the hint row, e.g. a character counter. */
  meta?: React.ReactNode;
}

export const TextAreaField = forwardRef<HTMLTextAreaElement, TextAreaFieldProps>(function TextAreaField(
  { label, hideLabel = false, hint, meta, className, id, ...rest },
  ref,
) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const hintId = hint ? `${fieldId}-hint` : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={fieldId} className={cn("text-[14px] font-semibold text-ink", hideLabel && "sr-only")}>
        {label}
      </label>
      <textarea
        ref={ref}
        id={fieldId}
        aria-describedby={hintId}
        className={cn(inputClasses, "min-h-32 resize-y leading-relaxed", className)}
        {...rest}
      />
      {(hint || meta) && (
        <div className="flex items-start justify-between gap-3 text-[13px] text-graphite">
          {hint ? <p id={hintId}>{hint}</p> : <span />}
          {meta && <span className="shrink-0 tabular-nums">{meta}</span>}
        </div>
      )}
    </div>
  );
});
