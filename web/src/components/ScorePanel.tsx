import { cn } from "@/lib/client";
import type { ScoreBreakdown } from "@/lib/types";

export function ScoreBars({ breakdown, className }: { breakdown: ScoreBreakdown; className?: string }) {
  return (
    <div className={cn("space-y-3.5", className)}>
      {breakdown.parts.map((part) => (
        <div key={part.key}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-[12px] font-semibold text-ink/70">{part.label}</span>
            <span className="text-[12px] font-bold tabular-nums">{Math.round(part.score * 100)}</span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-paper-2">
            <div
              className="h-full rounded-full bg-ink"
              style={{ width: `${Math.max(3, Math.round(part.score * 100))}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ScorePanel({ breakdown }: { breakdown: ScoreBreakdown }) {
  return (
    <div className="space-y-6">
      <div className="flex items-end gap-4 border-b-2 border-ink/10 pb-5">
        <span className="font-display text-[4rem] font-semibold leading-[0.85]">{breakdown.total}</span>
        <div className="pb-1">
          <p className="text-[12px] font-bold text-muted">Compatibility score</p>
          <p className="text-[13px] text-muted">out of 100 — weighted across {breakdown.parts.length} criteria</p>
        </div>
      </div>
      <div className="divide-y divide-line-soft">
        {breakdown.parts.map((part) => (
          <div key={part.key} className="py-4 first:pt-0 last:pb-0">
            <div className="flex items-baseline justify-between gap-4">
              <h3 className="text-[14px] font-bold">{part.label}</h3>
              <div className="flex items-center gap-3">
                <span className="text-[11px] text-muted">weight {Math.round(part.weight * 100)}%</span>
                <span className="w-9 text-right text-sm font-bold tabular-nums">{Math.round(part.score * 100)}</span>
              </div>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-paper-2">
              <div
                className="h-full rounded-full bg-ink"
                style={{ width: `${Math.max(3, Math.round(part.score * 100))}%` }}
              />
            </div>
            <p className="mt-2.5 text-[13px] leading-relaxed text-muted">{part.explanation}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
