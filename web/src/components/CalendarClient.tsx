"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { OCCASIONS } from "@/lib/catalog";
import { api, cn, del, formatDate, postJson, todayIso } from "@/lib/client";
import type { CalendarEntry } from "@/lib/repo";
import type { Outfit, WeatherInfo } from "@/lib/types";
import { targetWarmth } from "@/lib/styling/engine";
import { OutfitBoard } from "@/components/OutfitBoard";
import { Button, EmptyState, Field, Input, Notice, ScoreDial, Select, buttonClass } from "@/components/ui";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function currentMonth(): string {
  return todayIso().slice(0, 7);
}

function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}

function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7);
}

function warmthCheck(avgWarmth: number, target: number): string {
  const diff = avgWarmth - target;
  if (Math.abs(diff) <= 1) return "suits well";
  if (diff > 1) return "may be too warm";
  return "may be too cold";
}

function buildCells(month: string): { date: string | null; day: number | null }[] {
  const [y, m] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const offset = (first.getUTCDay() + 6) % 7;
  const cells: { date: string | null; day: number | null }[] = [];
  for (let i = 0; i < offset; i++) cells.push({ date: null, day: null });
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ date: `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`, day: d });
  }
  while (cells.length % 7 !== 0) cells.push({ date: null, day: null });
  return cells;
}

function nextDays(fromIso: string, n: number): string[] {
  const base = new Date(`${fromIso}T12:00:00Z`);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(base);
    d.setUTCDate(d.getUTCDate() + i);
    return d.toISOString().slice(0, 10);
  });
}

export function CalendarClient() {
  const today = todayIso();
  const [month, setMonth] = useState(currentMonth());
  const [entries, setEntries] = useState<CalendarEntry[]>([]);
  const [outfits, setOutfits] = useState<Outfit[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [loading, setLoading] = useState(true);
  const [outfitsLoading, setOutfitsLoading] = useState(true);
  const [form, setForm] = useState({ outfitId: "", occasion: "", notes: "" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [weather, setWeather] = useState<WeatherInfo | null>(null);

  const loadMonth = useCallback(async (m: string) => {
    setLoading(true);
    try {
      const data = await api<{ entries: CalendarEntry[] }>(`/api/calendar?month=${m}`);
      setEntries(data.entries);
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? e.message : "Could not load the calendar." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMonth(month);
  }, [month, loadMonth]);

  useEffect(() => {
    (async () => {
      try {
        const data = await api<{ outfits: Outfit[] }>("/api/outfits?limit=120");
        setOutfits(data.outfits);
      } catch {
        setOutfits([]);
      } finally {
        setOutfitsLoading(false);
      }
    })();
  }, []);

  // Load the 7-day forecast so the planner can show weather for any future day.
  useEffect(() => {
    (async () => {
      try {
        const data = await api<{ weather: WeatherInfo }>("/api/weather");
        setWeather(data.weather);
      } catch {
        setWeather(null);
      }
    })();
  }, []);

  const entryByDate = useMemo(() => new Map(entries.map((e) => [e.date, e])), [entries]);
  const cells = useMemo(() => buildCells(month), [month]);
  const selectedEntry = entryByDate.get(selectedDate) ?? null;
  const week = useMemo(() => nextDays(today, 7), [today]);
  const dayForecast = useMemo(() => weather?.daily?.find((d) => d.date === selectedDate) ?? null, [weather, selectedDate]);
  const forecastTemp = dayForecast ? Math.round((dayForecast.min + dayForecast.max) / 2) : null;
  const outfitWarmth = useMemo(() => {
    if (!selectedEntry) return null;
    const items = selectedEntry.outfit.items.filter((i) => i.category !== "accessory");
    if (items.length === 0) return null;
    return items.reduce((s, i) => s + i.warmth, 0) / items.length;
  }, [selectedEntry]);

  // Pick a sensible outfit in the form when outfits load.
  useEffect(() => {
    if (!form.outfitId && outfits.length > 0) {
      const preferred = [...outfits].sort((a, b) => Number(b.saved) - Number(a.saved) || b.score - a.score)[0];
      setForm((f) => ({ ...f, outfitId: preferred.id }));
    }
  }, [outfits, form.outfitId]);

  function selectDay(date: string) {
    setSelectedDate(date);
    setMessage(null);
  }

  async function schedule() {
    if (!form.outfitId) {
      setMessage({ tone: "error", text: "Pick an outfit to schedule." });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const res = await postJson<{ entry: CalendarEntry }>("/api/calendar", {
        date: selectedDate,
        outfitId: form.outfitId,
        occasion: form.occasion || undefined,
        notes: form.notes.trim() || undefined,
      });
      setEntries((prev) => [...prev.filter((e) => e.date !== res.entry.date), res.entry].sort((a, b) => a.date.localeCompare(b.date)));
      setForm((f) => ({ ...f, occasion: "", notes: "" }));
      setMessage({ tone: "success", text: `Planned for ${formatDate(selectedDate, { weekday: "long", day: "numeric", month: "long" })}.` });
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? e.message : "Could not schedule this outfit." });
    } finally {
      setBusy(false);
    }
  }

  async function unschedule() {
    setBusy(true);
    setMessage(null);
    try {
      await del(`/api/calendar?date=${selectedDate}`);
      setEntries((prev) => prev.filter((e) => e.date !== selectedDate));
      setMessage({ tone: "success", text: "Plan removed." });
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? e.message : "Could not remove the plan." });
    } finally {
      setBusy(false);
    }
  }

  if (!outfitsLoading && outfits.length === 0) {
    return (
      <EmptyState
        title="Nothing to plan yet"
        action={
          <Link href="/outfits/generate" className={buttonClass("primary", "lg")}>
            Generate an outfit
          </Link>
        }
      >
        Build an outfit first — then schedule it for any day here and see your week at a glance.
      </EmptyState>
    );
  }

  return (
    <div className="grid gap-9 lg:grid-cols-[1.35fr_0.65fr]">
      <div className="space-y-7">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-[2rem] leading-none">{monthLabel(month)}</h2>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={() => setMonth(shiftMonth(month, -1))} className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-ink/20 hover:border-ink" aria-label="Previous month">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => { setMonth(currentMonth()); selectDay(today); }} className="h-9 rounded-xl border border-ink/20 px-3 text-[12px] hover:border-ink">
              Today
            </button>
            <button type="button" onClick={() => setMonth(shiftMonth(month, 1))} className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-ink/20 hover:border-ink" aria-label="Next month">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="shadow-soft rounded-[26px] border border-white/70 bg-card p-3 sm:p-4">
          <div className="grid grid-cols-7 gap-1.5">
            {WEEKDAYS.map((w) => (
              <div key={w} className="pb-1 text-center text-[10px] font-medium uppercase tracking-[0.16em] text-muted">
                {w}
              </div>
            ))}
            {cells.map((cell, i) => {
              if (!cell.date) return <div key={`blank-${i}`} className="min-h-[86px] rounded-xl" aria-hidden="true" />;
              const entry = entryByDate.get(cell.date);
              const isSelected = cell.date === selectedDate;
              const isToday = cell.date === today;
              return (
                <button
                  key={cell.date}
                  type="button"
                  onClick={() => selectDay(cell.date!)}
                  className={cn(
                    "flex min-h-[86px] flex-col items-stretch rounded-xl border p-1.5 text-left transition-colors",
                    isSelected ? "border-ink bg-paper" : "border-line-soft hover:border-ink/40",
                  )}
                  aria-label={`${formatDate(cell.date, { weekday: "long", day: "numeric", month: "long" })}${entry ? ` — ${entry.outfit.name}` : ""}`}
                  aria-pressed={isSelected}
                >
                  <span className={cn("inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] tabular-nums", isToday ? "bg-ink font-semibold text-paper" : "text-ink")}>{cell.day}</span>
                  {entry ? (
                    <span className="mt-1.5 block min-w-0">
                      <span className="block truncate text-[11px] font-medium leading-tight">{entry.outfit.name}</span>
                      <span className="mt-0.5 flex items-center gap-1 text-[10px] text-muted">
                        <span className="inline-block h-2 w-2 rounded-full bg-ink" /> {Math.round(entry.outfit.score)}
                        {entry.occasion ? ` · ${entry.occasion}` : ""}
                      </span>
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
          {loading ? <p className="px-1 pt-3 text-[11px] text-muted">Loading plans…</p> : null}
        </div>

        <div>
          <p className="mb-3 flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.18em] text-muted">
            <CalendarDays className="h-3.5 w-3.5" /> Next 7 days
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {week.map((d) => {
              const entry = entryByDate.get(d);
              return (
                <button key={d} type="button" onClick={() => { setSelectedDate(d); setMonth(d.slice(0, 7)); }} className={cn("rounded-xl border p-2.5 text-left transition-colors", d === selectedDate ? "border-ink" : "border-line hover:border-ink/40")}>
                  <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted">{formatDate(d, { weekday: "short" })}</p>
                  <p className="mt-0.5 font-display text-[1.4rem] leading-none">{formatDate(d, { day: "numeric" })}</p>
                  <p className="mt-1.5 truncate text-[11px] text-muted">{entry ? entry.outfit.name : "Free"}</p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <aside className="lg:sticky lg:top-6 lg:self-start">
        <div className="shadow-soft rounded-[26px] border border-white/70 bg-card p-5">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted">Plan for</p>
          <h3 className="mt-1.5 font-display text-[1.9rem] leading-none">{formatDate(selectedDate, { weekday: "long", day: "numeric", month: "long" })}</h3>

          {message ? <Notice tone={message.tone} className="mt-4">{message.text}</Notice> : null}

          {selectedEntry ? (
            <div className="mt-5 space-y-4">
              <div className="rounded-[20px] border border-white/60 bg-paper/50 p-3">
                <OutfitBoard items={selectedEntry.outfit.items} compact />
              </div>
                              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <Link href={`/outfits/${selectedEntry.outfit.id}`} className="block truncate font-display text-[1.35rem] leading-tight hover:underline">
                    {selectedEntry.outfit.name}
                  </Link>
                  <p className="mt-0.5 text-[12px] text-muted">
                    {selectedEntry.occasion || "No occasion set"}
                    {selectedEntry.notes ? ` · ${selectedEntry.notes}` : ""}
                  </p>
                </div>
                <ScoreDial score={selectedEntry.outfit.score} size={44} />
                {forecastTemp != null && (
                  <p className="mt-2 text-[11px] text-muted">
                    Forecast: {dayForecast!.min}–{dayForecast!.max}°C · {dayForecast!.condition} · {dayForecast!.rainChance}% rain
                    {outfitWarmth != null ? (
                      <span className="ml-2">{warmthCheck(outfitWarmth, targetWarmth(forecastTemp))}</span>
                    ) : null}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href={`/outfits/${selectedEntry.outfit.id}`} className={buttonClass("secondary", "sm")}>
                  Open outfit
                </Link>
                <Button variant="danger" size="sm" onClick={unschedule} loading={busy}>
                  <Trash2 className="h-3.5 w-3.5" /> Remove plan
                </Button>
              </div>
              <p className="text-[11.5px] leading-relaxed text-muted">To plan a different look for this day, remove the plan and schedule again.</p>
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              <Field label="Outfit" htmlFor="cal-outfit">
                <Select id="cal-outfit" value={form.outfitId} onChange={(e) => setForm((f) => ({ ...f, outfitId: e.target.value }))} disabled={busy}>
                  {outfitsLoading ? <option value="">Loading outfits…</option> : null}
                  {outfits.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name} · {Math.round(o.score)}/100{o.saved ? " · saved" : ""}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Occasion" hint="optional" htmlFor="cal-occasion">
                <Select id="cal-occasion" value={form.occasion} onChange={(e) => setForm((f) => ({ ...f, occasion: e.target.value }))} disabled={busy}>
                  <option value="">No occasion</option>
                  {OCCASIONS.map((o) => (
                    <option key={o.id} value={o.label}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Notes" hint="optional" htmlFor="cal-notes">
                <Input id="cal-notes" value={form.notes} maxLength={300} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="e.g. dinner with Sam, 7pm" disabled={busy} />
              </Field>
              {dayForecast && forecastTemp != null && (
                <div className="rounded-xl border border-white/60 bg-paper/50 px-3 py-2 text-[12px] text-muted">
                  <span className="font-medium">Forecast for this day:</span> {dayForecast.min}–{dayForecast.max}°C · {dayForecast.condition} · {dayForecast.rainChance}% rain
                </div>
              )}
              <Button onClick={schedule} loading={busy} className="w-full">
                Schedule this outfit
              </Button>
              <p className="text-[11.5px] leading-relaxed text-muted">
                Planning saves the look to this day. When you actually wear it, mark it as worn on the outfit page to log history and update wear counts.
              </p>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
