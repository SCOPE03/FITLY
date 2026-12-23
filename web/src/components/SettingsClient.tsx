"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { CloudSun, MapPin, Trash2 } from "lucide-react";
import type { AiStatus, WeatherInfo } from "@/lib/types";
import { api, formatDate, patchJson } from "@/lib/client";
import { Button, Field, Input, Notice, SectionLabel } from "@/components/ui";

type Usage = {
  today: number;
  month: number;
  totalTokens: number;
  totalCost: number;
  byOperation: { operation: string; calls: number; tokens: number; cost: number }[];
};

type Props = {
  user: { name: string; email: string; created_at: string };
  city: string;
  aiStatus: AiStatus & { serviceReachable: boolean };
  usage: Usage;
  limits: { aiDailyLimit: number };
};

export function SettingsClient({ user, city: initialCity, aiStatus, usage, limits }: Props) {
  const router = useRouter();

  // Account
  const [name, setName] = useState(user.name);
  const [savingName, setSavingName] = useState(false);
  const [nameMsg, setNameMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  // Location
  const [city, setCity] = useState(initialCity);
  const [savingCity, setSavingCity] = useState(false);
  const [cityMsg, setCityMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [weather, setWeather] = useState<WeatherInfo | null>(null);
  const [weatherBusy, setWeatherBusy] = useState(false);
  const [weatherError, setWeatherError] = useState("");

  // Password
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  // Danger
  const [deletePassword, setDeletePassword] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteMsg, setDeleteMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  async function saveName(e: FormEvent) {
    e.preventDefault();
    setSavingName(true);
    setNameMsg(null);
    try {
      await patchJson("/api/settings", { name: name.trim() });
      setNameMsg({ tone: "success", text: "Name updated." });
      router.refresh();
    } catch (err) {
      setNameMsg({ tone: "error", text: err instanceof Error ? err.message : "Could not update your name." });
    } finally {
      setSavingName(false);
    }
  }

  async function saveCity(e: FormEvent) {
    e.preventDefault();
    setSavingCity(true);
    setCityMsg(null);
    setWeather(null);
    setWeatherError("");
    try {
      await patchJson("/api/settings", { city: city.trim() });
      setCityMsg({ tone: "success", text: city.trim() ? `City saved as “${city.trim()}”. Weather-aware outfits will use it.` : "City cleared. FiTLY will use seasonal estimates." });
      router.refresh();
    } catch (err) {
      setCityMsg({ tone: "error", text: err instanceof Error ? err.message : "Could not save your city." });
    } finally {
      setSavingCity(false);
    }
  }

  async function checkWeather() {
    setWeatherBusy(true);
    setWeatherError("");
    try {
      const query = city.trim() ? `?city=${encodeURIComponent(city.trim())}` : "";
      const data = await api<{ weather: WeatherInfo }>(`/api/weather${query}`);
      setWeather(data.weather);
    } catch (err) {
      setWeather(null);
      setWeatherError(err instanceof Error ? err.message : "Weather is not available right now.");
    } finally {
      setWeatherBusy(false);
    }
  }

  async function savePassword(e: FormEvent) {
    e.preventDefault();
    setPasswordMsg(null);
    if (newPassword !== confirmPassword) {
      setPasswordMsg({ tone: "error", text: "The new passwords do not match." });
      return;
    }
    setSavingPassword(true);
    try {
      await patchJson("/api/settings", { currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordMsg({ tone: "success", text: "Password updated. Other devices have been signed out." });
      router.refresh();
    } catch (err) {
      setPasswordMsg({ tone: "error", text: err instanceof Error ? err.message : "Could not update your password." });
    } finally {
      setSavingPassword(false);
    }
  }

  async function deleteAccount() {
    setDeleting(true);
    setDeleteMsg(null);
    try {
      await api("/api/settings", { method: "DELETE", body: JSON.stringify({ password: deletePassword }) });
      router.push("/");
      router.refresh();
    } catch (err) {
      setDeleteMsg({ tone: "error", text: err instanceof Error ? err.message : "Could not delete your account." });
      setDeleting(false);
    }
  }

  const statusRows: { label: string; value: string; ok?: boolean | null }[] = [
    { label: "Clothing AI (vision)", value: aiStatus.configured ? `Gemini · ${aiStatus.visionModel}` : "Not configured — local colour analysis only", ok: aiStatus.configured },
    { label: "Stylist AI", value: aiStatus.configured ? `Gemini · ${aiStatus.chatModel}` : "Rule-based stylist on real wardrobe data", ok: aiStatus.configured },
    { label: "Virtual model image AI", value: aiStatus.configured ? `Gemini · ${aiStatus.imageModel}` : "Not configured — Mode B disabled", ok: aiStatus.configured },
    { label: "Python AI service", value: aiStatus.serviceReachable ? "Reachable" : "Not reachable — using built-in fallbacks", ok: aiStatus.serviceReachable },
    { label: "Rust image processor", value: aiStatus.rustProcessor ? "Configured — used for uploads when running" : "Not configured — using sharp pipeline", ok: aiStatus.rustProcessor },
    { label: "Password recovery email", value: aiStatus.emailConfigured ? "Resend connected" : "Not configured — reset link is shown on screen", ok: aiStatus.emailConfigured },
    { label: "Database", value: "Local SQLite (Supabase PostgreSQL + RLS migration included, not connected)", ok: null },
  ];

  return (
    <div className="space-y-9">
      {/* Account */}
      <section className="rounded-[26px] border border-white/70 bg-card shadow-soft p-6 md:p-7">
        <SectionLabel>Account</SectionLabel>
        <h2 className="mt-1.5 font-display text-[1.9rem] leading-none">Your details</h2>
        <form onSubmit={saveName} className="mt-5 grid gap-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <Field label="Name" htmlFor="set-name">
            <Input id="set-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Email" htmlFor="set-email" hint="cannot be changed">
            <Input id="set-email" value={user.email} disabled readOnly />
          </Field>
          <Button type="submit" variant="secondary" loading={savingName} disabled={!name.trim() || name.trim() === user.name}>
            Save
          </Button>
        </form>
        <p className="mt-3 text-[12px] text-muted">Member since {formatDate(user.created_at)}.</p>
        {nameMsg ? <Notice tone={nameMsg.tone} className="mt-4">{nameMsg.text}</Notice> : null}
      </section>

      {/* Location */}
      <section className="rounded-[26px] border border-white/70 bg-card shadow-soft p-6 md:p-7">
        <SectionLabel>Location & weather</SectionLabel>
        <h2 className="mt-1.5 font-display text-[1.9rem] leading-none">Where do you get dressed?</h2>
        <p className="mt-2 text-[13px] leading-relaxed text-muted">FiTLY uses Open-Meteo (no key needed) to read live temperature, rain and sky conditions for your city. Weather changes warmth, layering and footwear scores.</p>
        <form onSubmit={saveCity} className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
          <Field label="City" htmlFor="set-city" className="flex-1">
            <Input id="set-city" value={city} maxLength={80} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Lisbon, Mumbai, Berlin" />
          </Field>
          <div className="flex gap-2">
            <Button type="submit" loading={savingCity} disabled={city.trim() === initialCity}>
              Save city
            </Button>
            <Button type="button" variant="secondary" onClick={checkWeather} loading={weatherBusy}>
              <CloudSun className="h-4 w-4" /> Check weather
            </Button>
          </div>
        </form>
        {cityMsg ? <Notice tone={cityMsg.tone} className="mt-4">{cityMsg.text}</Notice> : null}
        {weatherError ? <Notice tone="warn" className="mt-4">{weatherError}</Notice> : null}
        {weather ? (
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-line-soft bg-paper/60 px-4 py-3 text-[13px]">
            <span className="font-display text-[1.6rem] leading-none">{Math.round(weather.temperature)}°C</span>
            <span>{weather.condition}{weather.isRain ? " · rain" : ""}</span>
            <span className="inline-flex items-center gap-1.5 text-muted">
              <MapPin className="h-3.5 w-3.5" /> {weather.location}
            </span>
            {weather.daily?.[0] ? <span className="text-muted">Today {weather.daily[0].min}° / {weather.daily[0].max}°</span> : null}
          </div>
        ) : null}
      </section>

      {/* Password */}
      <section className="rounded-[26px] border border-white/70 bg-card shadow-soft p-6 md:p-7">
        <SectionLabel>Security</SectionLabel>
        <h2 className="mt-1.5 font-display text-[1.9rem] leading-none">Change password</h2>
        <form onSubmit={savePassword} className="mt-5 grid gap-5 sm:grid-cols-3">
          <Field label="Current password" htmlFor="set-cur">
            <Input id="set-cur" type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
          </Field>
          <Field label="New password" htmlFor="set-new" hint="8+ chars, letter + number">
            <Input id="set-new" type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
          </Field>
          <Field label="Confirm new password" htmlFor="set-conf">
            <Input id="set-conf" type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
          </Field>
          <div className="sm:col-span-3">
            <Button type="submit" variant="secondary" loading={savingPassword} disabled={!currentPassword || !newPassword || !confirmPassword}>
              Update password
            </Button>
          </div>
        </form>
        {passwordMsg ? <Notice tone={passwordMsg.tone} className="mt-4">{passwordMsg.text}</Notice> : null}
      </section>

      {/* AI status */}
      <section className="rounded-[26px] border border-white/70 bg-card shadow-soft p-6 md:p-7">
        <SectionLabel>AI, services & usage</SectionLabel>
        <h2 className="mt-1.5 font-display text-[1.9rem] leading-none">What is connected</h2>
        <dl className="mt-5 divide-y divide-line-soft border-y border-line-soft">
          {statusRows.map((r) => (
            <div key={r.label} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
              <dt className="text-[13px] font-medium">{r.label}</dt>
              <dd className="flex items-center gap-2 text-right text-[12.5px] text-muted">
                <span className={`inline-block h-2 w-2 rounded-full ${r.ok === true ? "bg-ink" : r.ok === false ? "bg-ink" : "bg-muted/50"}`} />
                {r.value}
              </dd>
            </div>
          ))}
        </dl>

        <div className="mt-7">
          <h3 className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted">AI usage & cost control</h3>
          <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
            Clothing is analysed once at upload and stored. Simple operations (scores, colour harmony, outfit search) never call an AI model. Daily Gemini limit per user: {limits.aiDailyLimit}.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="border-t border-ink/70 pt-2.5">
              <p className="text-[10px] uppercase tracking-[0.16em] text-muted">Calls today</p>
              <p className="mt-1 font-display text-[1.9rem] leading-none">{usage.today}</p>
            </div>
            <div className="border-t border-ink/70 pt-2.5">
              <p className="text-[10px] uppercase tracking-[0.16em] text-muted">Calls this month</p>
              <p className="mt-1 font-display text-[1.9rem] leading-none">{usage.month}</p>
            </div>
            <div className="border-t border-ink/70 pt-2.5">
              <p className="text-[10px] uppercase tracking-[0.16em] text-muted">Tokens (all time)</p>
              <p className="mt-1 font-display text-[1.9rem] leading-none">{usage.totalTokens.toLocaleString()}</p>
            </div>
            <div className="border-t border-ink/70 pt-2.5">
              <p className="text-[10px] uppercase tracking-[0.16em] text-muted">Est. cost (all time)</p>
              <p className="mt-1 font-display text-[1.9rem] leading-none">${usage.totalCost.toFixed(4)}</p>
            </div>
          </div>
          {usage.byOperation.length > 0 ? (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-[12.5px]">
                <thead>
                  <tr className="border-b border-line text-[10px] uppercase tracking-[0.14em] text-muted">
                    <th className="py-2 pr-4 font-medium">Operation (this month)</th>
                    <th className="py-2 pr-4 font-medium">Calls</th>
                    <th className="py-2 pr-4 font-medium">Tokens</th>
                    <th className="py-2 font-medium">Est. cost</th>
                  </tr>
                </thead>
                <tbody>
                  {usage.byOperation.map((op) => (
                    <tr key={op.operation} className="border-b border-line-soft">
                      <td className="py-2 pr-4 capitalize">{op.operation}</td>
                      <td className="py-2 pr-4 tabular-nums">{op.calls}</td>
                      <td className="py-2 pr-4 tabular-nums">{op.tokens.toLocaleString()}</td>
                      <td className="py-2 tabular-nums">${op.cost.toFixed(4)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-4 text-[12.5px] text-muted">No AI calls recorded yet. Rule-based features work without any AI spend.</p>
          )}
        </div>
      </section>

      {/* Danger */}
      <section className="rounded-[26px] border border-danger/30 bg-card shadow-soft p-6 md:p-7">
        <SectionLabel className="text-danger">Danger zone</SectionLabel>
        <h2 className="mt-1.5 font-display text-[1.9rem] leading-none">Delete account</h2>
        <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-muted">
          This removes your profile, wardrobe metadata, photos, outfits, calendar, history and feedback permanently. There is no undo.
        </p>
        {deleteMsg ? <Notice tone={deleteMsg.tone} className="mt-4">{deleteMsg.text}</Notice> : null}
        {!confirmDelete ? (
          <Button variant="danger" className="mt-5" onClick={() => setConfirmDelete(true)}>
            <Trash2 className="h-4 w-4" /> I want to delete my account
          </Button>
        ) : (
          <div className="mt-5 max-w-md space-y-3">
            <Field label="Confirm with your password" htmlFor="del-pass">
              <Input id="del-pass" type="password" autoComplete="current-password" value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} placeholder="Your password" />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button variant="danger" onClick={deleteAccount} loading={deleting} disabled={!deletePassword}>
                Permanently delete my account
              </Button>
              <Button variant="ghost" onClick={() => { setConfirmDelete(false); setDeletePassword(""); }} disabled={deleting}>
                Keep my account
              </Button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
