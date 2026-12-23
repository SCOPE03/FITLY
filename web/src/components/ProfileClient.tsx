"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Save } from "lucide-react";
import { COLOR_VOCAB, FITS, OCCASIONS, STYLES, STYLE_MAP } from "@/lib/catalog";
import { patchJson } from "@/lib/client";
import type { Profile } from "@/lib/types";
import { Button, Chip, Field, Notice, SectionLabel, TextArea } from "@/components/ui";

type Learned = { styles: Record<string, number>; colors: Record<string, number> };

export function ProfileClient({ profile, learned }: { profile: Profile; learned: Learned }) {
  const router = useRouter();
  const [styles, setStyles] = useState<string[]>(profile.preferred_styles);
  const [favorite, setFavorite] = useState<string[]>(profile.favorite_colors);
  const [avoided, setAvoided] = useState<string[]>(profile.avoided_colors);
  const [fits, setFits] = useState<string[]>(profile.preferred_fits);
  const [occasions, setOccasions] = useState<string[]>(profile.preferred_occasions);
  const [inspiration, setInspiration] = useState(profile.inspiration);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const dirty =
    JSON.stringify([styles, favorite, avoided, fits, occasions, inspiration]) !==
    JSON.stringify([profile.preferred_styles, profile.favorite_colors, profile.avoided_colors, profile.preferred_fits, profile.preferred_occasions, profile.inspiration]);

  function toggle(list: string[], setList: (v: string[]) => void, value: string, max: number) {
    if (list.includes(value)) setList(list.filter((x) => x !== value));
    else if (list.length < max) setList([...list, value]);
  }

  function toggleColor(kind: "favorite" | "avoided", name: string) {
    if (kind === "favorite") {
      setAvoided((prev) => prev.filter((c) => c !== name));
      toggle(favorite, setFavorite, name, 10);
    } else {
      setFavorite((prev) => prev.filter((c) => c !== name));
      toggle(avoided, setAvoided, name, 10);
    }
  }

  async function save() {
    setSaving(true);
    setMessage(null);
    try {
      await patchJson("/api/profile", {
        preferred_styles: styles,
        favorite_colors: favorite,
        avoided_colors: avoided,
        preferred_fits: fits,
        preferred_occasions: occasions,
        inspiration: inspiration.trim(),
      });
      setMessage({ tone: "success", text: "Fashion profile saved. New outfits and stylist answers use it right away." });
      router.refresh();
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? e.message : "Could not save your profile." });
    } finally {
      setSaving(false);
    }
  }

  const learnedStyles = Object.entries(learned.styles).sort((a, b) => b[1] - a[1]);
  const learnedColors = Object.entries(learned.colors).sort((a, b) => b[1] - a[1]);

  return (
    <div className="space-y-9">
      {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}

      <section className="rounded-[26px] border border-white/70 bg-card shadow-soft p-6 md:p-7">
        <SectionLabel>Style DNA</SectionLabel>
        <h2 className="mt-1.5 font-display text-[1.9rem] leading-none">Styles you reach for</h2>
        <p className="mt-2 text-[13px] leading-relaxed text-muted">Pick up to 6. FiTLY weights these in every outfit score and the stylist treats them as your default.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {STYLES.filter((s) => s.id !== "custom").map((s) => (
            <Chip key={s.id} active={styles.includes(s.id)} onClick={() => toggle(styles, setStyles, s.id, 6)} aria-pressed={styles.includes(s.id)} disabled={!styles.includes(s.id) && styles.length >= 6}>
              {s.label}
            </Chip>
          ))}
        </div>
      </section>

      <section className="rounded-[26px] border border-white/70 bg-card shadow-soft p-6 md:p-7">
        <SectionLabel>Colour preferences</SectionLabel>
        <h2 className="mt-1.5 font-display text-[1.9rem] leading-none">Colours you love — and colours to skip</h2>
        <p className="mt-2 text-[13px] leading-relaxed text-muted">Favourites get a boost; avoided colours are penalised strongly in scoring and unselected where possible. A colour cannot be both.</p>

        <div className="mt-6 grid gap-7 lg:grid-cols-2">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted">Favourite colours <span className="text-muted/70">({favorite.length}/10)</span></p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {COLOR_VOCAB.map((c) => (
                <Chip key={c.name} active={favorite.includes(c.name)} onClick={() => toggleColor("favorite", c.name)} aria-pressed={favorite.includes(c.name)} disabled={!favorite.includes(c.name) && favorite.length >= 10} className="py-1 text-[11px]">
                  <span className="inline-block h-2.5 w-2.5 rounded-full border border-black/10" style={{ backgroundColor: c.hex }} />
                  {c.name}
                </Chip>
              ))}
            </div>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted">Colours to avoid <span className="text-muted/70">({avoided.length}/10)</span></p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {COLOR_VOCAB.map((c) => (
                <Chip key={c.name} active={avoided.includes(c.name)} onClick={() => toggleColor("avoided", c.name)} aria-pressed={avoided.includes(c.name)} disabled={!avoided.includes(c.name) && avoided.length >= 10} className="py-1 text-[11px]">
                  <span className="inline-block h-2.5 w-2.5 rounded-full border border-black/10" style={{ backgroundColor: c.hex }} />
                  {c.name}
                </Chip>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-[26px] border border-white/70 bg-card shadow-soft p-6 md:p-7">
        <SectionLabel>Fit & occasions</SectionLabel>
        <h2 className="mt-1.5 font-display text-[1.9rem] leading-none">How you like clothes to sit</h2>
        <div className="mt-5 grid gap-7 lg:grid-cols-2">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted">Preferred fits</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {FITS.map((f) => (
                <Chip key={f} active={fits.includes(f)} onClick={() => toggle(fits, setFits, f, 4)} aria-pressed={fits.includes(f)}>
                  {f}
                </Chip>
              ))}
            </div>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted">Preferred occasions</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {OCCASIONS.map((o) => (
                <Chip key={o.id} active={occasions.includes(o.id)} onClick={() => toggle(occasions, setOccasions, o.id, 6)} aria-pressed={occasions.includes(o.id)} disabled={!occasions.includes(o.id) && occasions.length >= 6}>
                  {o.label}
                </Chip>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-[26px] border border-white/70 bg-card shadow-soft p-6 md:p-7">
        <SectionLabel>Inspiration</SectionLabel>
        <h2 className="mt-1.5 font-display text-[1.9rem] leading-none">What inspires your style</h2>
        <p className="mt-2 text-[13px] leading-relaxed text-muted">A few words about the mood you want. FiTLY stores it with your profile and the AI stylist reads it when Gemini is connected.</p>
        <Field label="Notes" htmlFor="profile-inspiration" hint={`${inspiration.length}/600`} className="mt-4">
          <TextArea id="profile-inspiration" value={inspiration} maxLength={600} onChange={(e) => setInspiration(e.target.value)} placeholder="e.g. quiet luxury, 90s minimal, Japanese workwear, relaxed tailoring…" />
        </Field>
      </section>

      <section className="rounded-[26px] border border-white/70 bg-card shadow-soft p-6 md:p-7">
        <SectionLabel>Learned from behaviour</SectionLabel>
        <h2 className="mt-1.5 font-display text-[1.9rem] leading-none">What FiTLY has learned about you</h2>
        <p className="mt-2 text-[13px] leading-relaxed text-muted">This updates automatically from your outfit feedback and saved looks. It nudges scores; it never overrides your explicit profile.</p>
        {learnedStyles.length === 0 && learnedColors.length === 0 ? (
          <p className="mt-4 text-[13px] text-muted">No signals yet. Rate a few outfits (“Love it” / “Not for me”) and save looks you like.</p>
        ) : (
          <div className="mt-5 flex flex-wrap gap-2">
            {learnedStyles.map(([id, v]) => (
              <span key={`s-${id}`} className={`rounded-full border px-3 py-1 text-[12px] ${v >= 0 ? "border-forest/35 bg-ink/8 text-ink" : "border-danger/35 bg-ink/8 text-danger"}`}>
                {STYLE_MAP[id] ?? id} {v > 0 ? "+" : ""}
                {v.toFixed(2)}
              </span>
            ))}
            {learnedColors.map(([name, v]) => (
              <span key={`c-${name}`} className={`rounded-full border px-3 py-1 text-[12px] ${v >= 0 ? "border-forest/35 bg-ink/8 text-ink" : "border-danger/35 bg-ink/8 text-danger"}`}>
                {name} {v > 0 ? "+" : ""}
                {v.toFixed(2)}
              </span>
            ))}
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
        <Button onClick={save} size="lg" loading={saving} disabled={!dirty}>
          <Save className="h-4 w-4" /> {dirty ? "Save fashion profile" : "Profile saved"}
        </Button>
        <Link href="/settings" className="text-[12.5px] text-muted underline decoration-line underline-offset-4 hover:text-ink">
          Set your city for weather in Settings →
        </Link>
      </div>
    </div>
  );
}
