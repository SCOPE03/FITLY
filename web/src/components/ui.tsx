import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/client";

export { cn };

type Variant = "primary" | "secondary" | "ghost" | "accent" | "danger";
type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary: "border-accent bg-accent text-white hover:bg-accent-dark hover:border-accent-dark",
  accent:
    "border-accent bg-accent text-paper hover:bg-accent-dark hover:border-accent-dark",
  secondary:
    "border-line bg-transparent text-ink hover:border-ink/40 hover:bg-ink/[0.04]",
  ghost: "border-transparent bg-transparent text-ink hover:bg-ink/[0.05]",
  danger:
    "border-danger/40 bg-transparent text-danger hover:border-danger hover:bg-danger/10",
};

const SIZES: Record<Size, string> = {
  sm: "min-h-11 px-4 text-[13px]",
  md: "min-h-11 px-5 text-[14px]",
  lg: "min-h-12 px-6 text-[14px]",
};

export function buttonClass(
  variant: Variant = "primary",
  size: Size = "md",
  className?: string,
): string {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-[2px] border font-sans font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
    VARIANTS[variant],
    SIZES[size],
    className,
  );
}

export function Button({
  variant = "primary",
  size = "md",
  loading,
  className,
  children,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}) {
  return (
    <button
      className={buttonClass(variant, size, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <Spinner className="h-3.5 w-3.5" /> : null}
      {children}
    </button>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg
      className={cn("animate-spin", className ?? "h-4 w-4")}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle
        cx="12"
        cy="12"
        r="9"
        stroke="currentColor"
        strokeOpacity="0.25"
        strokeWidth="3"
      />
      <path
        d="M21 12a9 9 0 0 0-9-9"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Clothes hanger mark used across cards, empty states and the landing page. */
export function Hanger({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 64 44"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M32 13c0-4.2 2.4-6.2 5-6.2 2.6 0 4.6 1.7 4.6 4.1 0 2.7-2.5 3.3-4.6 5.7" />
      <path d="M32 16.6 7.4 32.8c-1.9 1.3-.9 3.8 1.4 3.8h46.4c2.3 0 3.3-2.5 1.4-3.8L32 16.6Z" />
    </svg>
  );
}

const FIELD_BASE =
  "w-full rounded-[2px] border border-line bg-card px-3.5 font-sans text-[14px] text-ink placeholder:text-muted transition-colors focus:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60";

export function Input({
  className,
  ...rest
}: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(FIELD_BASE, "h-12", className)} {...rest} />;
}

export function TextArea({
  className,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(FIELD_BASE, "min-h-[96px] py-3 leading-relaxed", className)}
      {...rest}
    />
  );
}

export function Select({
  className,
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(FIELD_BASE, "h-12 pr-9", className)} {...rest}>
      {children}
    </select>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
  htmlFor,
  className,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  htmlFor?: string;
  className?: string;
}) {
  return (
    <label className={cn("block", className)} htmlFor={htmlFor}>
      <span className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="text-[13px] font-medium text-ink">{label}</span>
        {hint ? <span className="text-[12px] text-muted">{hint}</span> : null}
      </span>
      {children}
      {error ? (
        <span className="mt-1.5 block text-[13px] text-danger">{error}</span>
      ) : null}
    </label>
  );
}

/** A quiet typographic marker, without an enclosing badge. */
export function SectionLabel({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center text-[12px] font-medium text-muted",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Chip({
  active,
  children,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        "inline-flex min-h-11 items-center gap-1.5 rounded-[2px] border px-3.5 py-2 text-[13px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        active
          ? "border-ink bg-ink text-paper"
          : "border-line bg-transparent text-ink/80 hover:border-ink/40 hover:text-ink",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

type Tone = "neutral" | "accent" | "forest" | "gold" | "outline";
const TONES: Record<Tone, string> = {
  neutral: "border-line bg-transparent text-ink/75",
  accent: "border-accent/25 bg-accent/5 text-accent",
  forest: "border-forest/25 bg-forest/5 text-forest",
  gold: "border-gold/25 bg-gold/5 text-gold",
  outline: "border-line bg-transparent text-muted",
};

export function Badge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-[2px] border px-2 py-1 text-[12px] font-medium leading-tight",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Notice({
  tone = "info",
  children,
  className,
}: {
  tone?: "info" | "warn" | "error" | "success";
  children: ReactNode;
  className?: string;
}) {
  const styles = {
    info: "border-line",
    warn: "border-gold",
    error: "border-danger",
    success: "border-forest",
  }[tone];
  return (
    <div
      className={cn(
        "border-l-2 bg-transparent px-4 py-3 text-[14px] leading-relaxed text-ink",
        styles,
        className,
      )}
    >
      {children}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="relative mb-9 flex flex-col gap-6 border-b border-line pb-8 pt-2 md:flex-row md:items-end md:justify-between">
      <span className="absolute bottom-0 left-0 h-px w-20 bg-accent" aria-hidden="true" />
      <div className="max-w-2xl border-l-2 border-accent/70 pl-5">
        {eyebrow ? (
          <SectionLabel className="mb-4 font-mono text-[10px] uppercase tracking-[0.18em] text-accent">{eyebrow}</SectionLabel>
        ) : null}
        <h1 className="font-display font-normal text-[36px] leading-[0.98] tracking-[-0.04em] text-ink text-balance sm:text-[44px] md:text-[56px]">
          {title}
        </h1>
        {description ? (
          <p className="mt-4 max-w-xl text-[14px] leading-6 text-muted">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2.5">{actions}</div>
      ) : null}
    </header>
  );
}

export function EmptyState({
  title,
  children,
  action,
  className,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-start justify-center border-y border-line bg-transparent px-1 py-10 text-left",
        className,
      )}
    >
      <div className="max-w-md">
        <Hanger className="mb-4 h-7 w-10 text-muted" />
        <p className="font-sans text-[20px] font-semibold leading-tight text-ink">
          {title}
        </p>
        {children ? (
          <p className="mt-2 text-[14px] leading-relaxed text-muted">
            {children}
          </p>
        ) : null}
        {action ? (
          <div className="mt-5 flex flex-wrap gap-2">{action}</div>
        ) : null}
      </div>
    </div>
  );
}

export function ScoreDial({
  score,
  size = 56,
  className,
}: {
  score: number;
  size?: number;
  className?: string;
}) {
  const r = 24;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, score));
  const offset = c * (1 - clamped / 100);
  return (
    <div
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center",
        className,
      )}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Score: ${Math.round(clamped)} out of 100`}
    >
      <svg
        viewBox="0 0 56 56"
        className="h-full w-full -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx="28"
          cy="28"
          r={r}
          fill="none"
          stroke="var(--color-line)"
          strokeWidth="3"
        />
        <circle
          cx="28"
          cy="28"
          r={r}
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth="3"
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <span
        className="absolute font-sans font-semibold tabular-nums tracking-tight text-ink"
        style={{ fontSize: Math.max(11, size * 0.28) }}
        aria-hidden="true"
      >
        {Math.round(clamped)}
      </span>
    </div>
  );
}

export function ColorSwatch({
  hex,
  size = 16,
  className,
}: {
  hex: string;
  size?: number;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-block shrink-0 rounded-full border border-black/10",
        className,
      )}
      style={{ backgroundColor: hex, width: size, height: size }}
      aria-hidden="true"
    />
  );
}

export function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
}) {
  return (
    <div className="border-t border-line py-4">
      <p className="text-[13px] font-medium text-muted">{label}</p>
      <p className="mt-2 font-sans text-[28px] font-semibold leading-none tracking-tight text-ink">
        {value}
      </p>
      {hint ? (
        <p className="mt-2 text-[13px] leading-relaxed text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse bg-ink/[0.06]", className)} />;
}
