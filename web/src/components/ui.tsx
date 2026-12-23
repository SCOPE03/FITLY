import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/client";

export { cn };

type Variant = "primary" | "secondary" | "ghost" | "accent" | "danger";
type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-ink text-white shadow-[0_10px_22px_-12px_rgba(29,29,43,0.6)] hover:bg-ink-2 active:scale-[0.98]",
  accent: "bg-accent text-white shadow-[0_10px_22px_-12px_rgba(42,82,214,0.6)] hover:bg-accent-dark active:scale-[0.98]",
  secondary: "border border-ink/10 bg-card text-ink shadow-[0_8px_20px_-14px_rgba(29,29,43,0.35)] hover:border-ink/25",
  ghost: "text-ink hover:bg-ink/[0.05]",
  danger: "border border-danger/30 bg-card text-danger hover:border-danger hover:bg-danger hover:text-white",
};

const SIZES: Record<Size, string> = {
  sm: "h-9 px-4 text-[12.5px]",
  md: "h-11 px-5 text-[13.5px]",
  lg: "h-12 px-6 text-[14.5px]",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", className?: string): string {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-full font-sans font-semibold transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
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
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; loading?: boolean }) {
  return (
    <button className={buttonClass(variant, size, className)} disabled={disabled || loading} {...rest}>
      {loading ? <Spinner className="h-3.5 w-3.5" /> : null}
      {children}
    </button>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cn("animate-spin", className ?? "h-4 w-4")} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** Clothes hanger mark used across cards, empty states and the landing page. */
export function Hanger({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 44" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M32 13c0-4.2 2.4-6.2 5-6.2 2.6 0 4.6 1.7 4.6 4.1 0 2.7-2.5 3.3-4.6 5.7" />
      <path d="M32 16.6 7.4 32.8c-1.9 1.3-.9 3.8 1.4 3.8h46.4c2.3 0 3.3-2.5 1.4-3.8L32 16.6Z" />
    </svg>
  );
}

const FIELD_BASE =
  "w-full rounded-2xl border border-transparent bg-[#f5f5fb] px-4 text-[14px] text-ink placeholder:text-muted/60 transition focus:border-accent/40 focus:bg-card focus:outline-none focus:ring-4 focus:ring-accent/10 disabled:opacity-60";

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(FIELD_BASE, "h-12", className)} {...rest} />;
}

export function TextArea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(FIELD_BASE, "min-h-[96px] py-3 leading-relaxed", className)} {...rest} />;
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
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
      <span className="mb-1.5 flex items-baseline justify-between gap-3">
        <span className="text-[12.5px] font-semibold text-ink/80">{label}</span>
        {hint ? <span className="text-[11.5px] text-muted">{hint}</span> : null}
      </span>
      {children}
      {error ? <span className="mt-1.5 block text-xs text-danger">{error}</span> : null}
    </label>
  );
}

/** Soft pill label that marks the start of a section. */
export function SectionLabel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full border border-white/70 bg-card/80 px-3.5 py-1.5 text-[11.5px] font-semibold text-ink/70 shadow-[0_8px_20px_-14px_rgba(29,29,43,0.35)] backdrop-blur",
        className,
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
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
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[12px] font-semibold transition-colors",
        active ? "border-ink bg-ink text-white" : "border-ink/8 bg-card text-ink/75 shadow-[0_6px_16px_-12px_rgba(29,29,43,0.3)] hover:border-ink/25 hover:text-ink",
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
  neutral: "bg-paper text-ink/70",
  accent: "bg-accent/10 text-accent",
  forest: "bg-forest/10 text-forest",
  gold: "bg-gold/10 text-gold",
  outline: "border border-ink/10 text-muted",
};

export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold", TONES[tone], className)}>{children}</span>;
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
    info: "border-ink/5 bg-card text-ink shadow-[0_10px_28px_-20px_rgba(29,29,43,0.35)]",
    warn: "border-gold/25 bg-[#fff8ec] text-ink",
    error: "border-danger/25 bg-[#fdf1f0] text-ink",
    success: "border-forest/25 bg-[#eefaf3] text-ink",
  }[tone];
  return <div className={cn("rounded-2xl border px-4 py-3.5 text-[13px] leading-relaxed", styles, className)}>{children}</div>;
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
    <header className="mb-9 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
      <div className="max-w-2xl">
        {eyebrow ? <SectionLabel className="mb-4">{eyebrow}</SectionLabel> : null}
        <h1 className="font-display text-[2.15rem] leading-[1.04] tracking-[-0.01em] text-balance sm:text-[2.6rem] md:text-[3rem]">{title}</h1>
        {description ? <p className="mt-3.5 max-w-xl text-[14.5px] leading-relaxed text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2.5">{actions}</div> : null}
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
    <div className={cn("shadow-soft flex flex-col items-center justify-center rounded-[28px] border border-ink/5 bg-card px-6 py-14 text-center", className)}>
      <div className="max-w-sm">
        <span className="mx-auto mb-4 inline-flex h-14 w-14 items-center justify-center rounded-full bg-paper text-accent">
          <Hanger className="h-7 w-7" />
        </span>
        <p className="font-display text-[1.55rem] leading-tight">{title}</p>
        {children ? <p className="mt-2 text-sm leading-relaxed text-muted">{children}</p> : null}
        {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
      </div>
    </div>
  );
}

export function ScoreDial({ score, size = 56, className }: { score: number; size?: number; className?: string }) {
  const r = 24;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, score));
  const offset = c * (1 - clamped / 100);
  return (
    <div className={cn("relative inline-flex shrink-0 items-center justify-center", className)} style={{ width: size, height: size }}>
      <svg viewBox="0 0 56 56" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="28" cy="28" r={r} fill="none" stroke="var(--color-paper-2)" strokeWidth="4" />
        <circle cx="28" cy="28" r={r} fill="none" stroke="var(--color-accent)" strokeWidth="4" strokeDasharray={c} strokeDashoffset={offset} strokeLinecap="round" />
      </svg>
      <span className="absolute font-bold tabular-nums tracking-tight text-ink" style={{ fontSize: Math.max(11, size * 0.28) }}>
        {Math.round(clamped)}
      </span>
    </div>
  );
}

export function ColorSwatch({ hex, size = 16, className }: { hex: string; size?: number; className?: string }) {
  return (
    <span
      className={cn("inline-block shrink-0 rounded-full border border-black/10", className)}
      style={{ backgroundColor: hex, width: size, height: size }}
      aria-hidden="true"
    />
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="shadow-soft rounded-2xl border border-white/70 bg-card/90 p-4">
      <p className="text-[11.5px] font-medium text-muted">{label}</p>
      <p className="mt-1.5 font-display text-[2rem] leading-none">{value}</p>
      {hint ? <p className="mt-2 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-2xl bg-ink/[0.06]", className)} />;
}
