import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, ArrowUpRight, Ban, CalendarDays, Camera, Lock, ScanEye, Sparkles, Users, Wand2 } from "lucide-react";
import { ScoreDial, SectionLabel, buttonClass } from "@/components/ui";
import {
  CountUp,
  FloatLayer,
  ImageUnwrap,
  MaskWord,
  Reveal,
  ScrollProgress,
  ScrollTrack,
  TiltCard,
  TiltStage,
} from "@/components/landing";
import { cn } from "@/lib/client";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: "FiTLY — Your wardrobe, styled for today",
  description:
    "FiTLY is your personal stylist. Upload the clothes you own, let AI read each piece, and get complete outfits made only from your wardrobe.",
};

const STEPS = [
  {
    title: "Photograph your clothes",
    body: "Shoot or drop in tees, shirts, jeans, jackets, shoes and accessories. Up to 60 photos at once, straight from your phone.",
  },
  {
    title: "FiTLY reads each piece",
    body: "Category, colour, pattern, style, season and warmth are stored once. You can correct any detail at any time.",
  },
  {
    title: "Get complete outfits",
    body: "Pick a style, occasion and weather — or just ask the stylist. Each look is scored out of 100 with a short reason.",
  },
  {
    title: "Wear, plan, share",
    body: "Log what you wore, plan the week on a calendar, save favourites and share looks on the Style Wall.",
  },
];

const COMMITMENTS = [
  {
    icon: Ban,
    title: "It never invents clothes",
    body: "Every look points to items you uploaded. If you do not own a black jacket, FiTLY tells you plainly.",
  },
  {
    icon: ScanEye,
    title: "It shows which engine answered",
    body: "Gemini or the rule-based stylist — each reply is labelled. Missing AI keys are stated, not hidden.",
  },
  {
    icon: Lock,
    title: "Private to your account",
    body: "Your photos, wardrobe, history and saved looks are yours. Shared looks hide after reports.",
  },
];

const STATS = [
  { value: 14, label: "Clothing categories" },
  { value: 6, label: "Scoring criteria" },
  { value: 0, label: "Invented pieces" },
];

const RAIL = [
  { src: "/look/tee.jpg", label: "Black tee", kind: "Top" },
  { src: "/look/shirt.jpg", label: "Oxford shirt", kind: "Top" },
  { src: "/look/jacket.jpg", label: "Suede jacket", kind: "Outerwear" },
  { src: "/look/jeans.jpg", label: "Straight jeans", kind: "Bottom" },
  { src: "/look/sneakers.jpg", label: "White sneakers", kind: "Shoes" },
];

const TOOLS = [
  { icon: Sparkles, title: "AI stylist", body: "Ask for a look in plain words. Every answer is labelled.", className: "lg:col-span-3" },
  { icon: Users, title: "Style Wall", body: "Share real outfits and borrow ideas from members.", className: "lg:col-span-3" },
  { icon: CalendarDays, title: "Outfit calendar", body: "Plan the week before it starts.", className: "lg:col-span-2" },
  { icon: Camera, title: "Virtual try-on", body: "See your real clothes composed as one look.", className: "lg:col-span-2" },
  { icon: ScanEye, title: "Wardrobe insights", body: "See what you wear most and what is missing.", className: "md:col-span-2 lg:col-span-2" },
];

function ToolCard({
  icon: Icon,
  title,
  body,
  className,
}: {
  icon: typeof Sparkles;
  title: string;
  body: string;
  className?: string;
}) {
  return (
    <TiltCard className={cn("group h-full", className)}>
      <div className="shadow-soft flex h-full flex-col rounded-[30px] border border-white/80 bg-card p-1.5 transition-shadow duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:shadow-[0_36px_70px_-30px_rgba(36,36,74,0.5)]">
        <div className="flex h-full flex-col rounded-[24px] border border-white/70 bg-gradient-to-b from-card to-[#fbfbfe] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
          <div className="flex items-start justify-between gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-paper text-accent">
              <Icon className="h-[18px] w-[18px]" strokeWidth={1.7} />
            </span>
            <span className="inline-flex h-8 w-8 -translate-x-1 items-center justify-center rounded-full bg-ink text-white opacity-0 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0 group-hover:opacity-100">
              <ArrowUpRight className="h-3.5 w-3.5" />
            </span>
          </div>
          <h3 className="mt-5 text-[15.5px] font-bold">{title}</h3>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{body}</p>
        </div>
      </div>
    </TiltCard>
  );
}

export default async function LandingPage() {
  const user = await getCurrentUser();
  const startHref = user ? "/dashboard" : "/signup";
  const ctaLabel = user ? "Open your wardrobe" : "Build your wardrobe";

  return (
    <div className="min-h-screen overflow-x-hidden">
      <ScrollProgress />

      <header className="sticky top-4 z-40 px-4">
        <div className="shadow-[0_18px_40px_-24px_rgba(29,29,43,0.45)] mx-auto flex h-[62px] max-w-[1120px] items-center justify-between gap-4 rounded-full border border-white/80 bg-card/80 pl-5 pr-2.5 backdrop-blur-xl sm:pl-6">
          <Link href="/" className="flex shrink-0 items-center" aria-label="FiTLY home">
            <span className="font-display text-[28px] leading-none tracking-[-0.01em]">FiTLY</span>
          </Link>
          <nav className="hidden items-center gap-1 md:flex" aria-label="Sections">
            <a href="#app" className="rounded-full px-4 py-2 text-[13px] font-semibold text-ink/60 transition-colors duration-300 hover:bg-paper hover:text-ink">
              Inside the app
            </a>
            <a href="#look" className="rounded-full px-4 py-2 text-[13px] font-semibold text-ink/60 transition-colors duration-300 hover:bg-paper hover:text-ink">
              The wardrobe
            </a>
            <a href="#how" className="rounded-full px-4 py-2 text-[13px] font-semibold text-ink/60 transition-colors duration-300 hover:bg-paper hover:text-ink">
              How it works
            </a>
            <a href="#honest" className="rounded-full px-4 py-2 text-[13px] font-semibold text-ink/60 transition-colors duration-300 hover:bg-paper hover:text-ink">
              Honest AI
            </a>
          </nav>
          <div className="flex items-center gap-3">
            {user ? (
              <Link href="/dashboard" className={buttonClass("primary", "sm", "h-10 px-5")}>
                Open FiTLY
              </Link>
            ) : (
              <>
                <Link href="/login" className="hidden text-[13.5px] font-semibold text-ink/65 transition-colors hover:text-ink sm:inline">
                  Sign in
                </Link>
                <Link href="/signup" className={buttonClass("primary", "sm", "h-10 px-5")}>
                  Create account
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative">
        <div className="mx-auto grid max-w-[1200px] items-center gap-16 px-4 pb-20 pt-14 sm:px-6 lg:grid-cols-[1.04fr_0.96fr] lg:gap-10 lg:px-8 lg:pb-28 lg:pt-20">
          <div>
            <SectionLabel>AI wardrobe stylist</SectionLabel>
            <h1 className="mt-6 font-display text-[clamp(2.9rem,7.4vw,5.6rem)] leading-[0.96] tracking-[-0.02em]">
              <span className="block">
                <MaskWord delay={0.05}>Your</MaskWord> <MaskWord delay={0.13}>wardrobe,</MaskWord>
              </span>
              <span className="block italic text-accent">
                <MaskWord delay={0.24}>styled</MaskWord> <MaskWord delay={0.3}>for</MaskWord>{" "}
                <MaskWord delay={0.36}>today.</MaskWord>
              </span>
            </h1>
            <Reveal delay={0.5} className="mt-6 max-w-md text-[15.5px] leading-relaxed text-ink/65">
              FiTLY looks at every piece you upload, checks the weather, and hands you a complete outfit made only from the clothes you already own.
            </Reveal>
            <Reveal delay={0.62} className="mt-8 flex flex-wrap items-center gap-3">
              <Link href={startHref} className={buttonClass("primary", "lg", "group gap-2.5 pl-6 pr-2.5")}>
                {ctaLabel}
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15 transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:translate-x-1 group-hover:-translate-y-px">
                  <ArrowRight className="h-4 w-4" />
                </span>
              </Link>
              <a href="#look" className={buttonClass("secondary", "lg")}>
                See a real look
              </a>
            </Reveal>
            <dl className="mt-12 grid max-w-lg grid-cols-3 gap-6 border-t border-ink/10 pt-6">
              {STATS.map((s, i) => (
                <Reveal key={s.label} delay={0.72 + i * 0.08}>
                  <div className="flex flex-col">
                    <dt className="order-2 mt-2 text-[11.5px] leading-snug text-muted">{s.label}</dt>
                    <dd className="order-1 font-display text-[2.3rem] leading-none">
                      <CountUp value={s.value} />
                    </dd>
                  </div>
                </Reveal>
              ))}
            </dl>
          </div>

          {/* 3D look stage */}
          <div className="relative mx-auto w-full max-w-[430px]">
            <TiltStage className="relative">
              <div className="shadow-[0_50px_100px_-40px_rgba(37,37,86,0.55)] rounded-[40px] border border-white/80 bg-card/70 p-2 backdrop-blur-sm">
                <div className="overflow-hidden rounded-[32px] bg-paper">
                  <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-4">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">Today&apos;s look</p>
                      <p className="mt-1 font-display text-[1.25rem] leading-none sm:text-[1.5rem]">The weekend edit</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <ScoreDial score={91} size={44} />
                      <span className="text-[10px] leading-tight text-muted">
                        Score
                        <br />
                        out of 100
                      </span>
                    </div>
                  </div>
                  <ImageUnwrap
                    src="/look/flatlay.jpg"
                    alt="Flat lay of a real outfit: burgundy hoodie, dark jeans, black loafers, sunglasses, grey scarf and black wallet"
                    className="aspect-[4/5] w-full"
                    parallax={4}
                    priority
                  />
                  <div className="flex items-center justify-between gap-2 px-4 py-3.5">
                    <div className="flex min-w-0 flex-wrap gap-1.5">
                      {["Hoodie", "Denim", "Loafers"].map((tag) => (
                        <span key={tag} className="rounded-full bg-card px-2.5 py-1 text-[11px] font-semibold text-ink/70">
                          {tag}
                        </span>
                      ))}
                    </div>
                    <span className="text-[11px] text-muted">4 real pieces</span>
                  </div>
                </div>
              </div>

              <FloatLayer z={70} rotate={-6} duration={7} className="-left-16 top-32 hidden w-[26%] sm:block">
                <div className="shadow-[0_24px_40px_-20px_rgba(29,29,43,0.45)] overflow-hidden rounded-[22px] border border-white bg-card p-1.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/look/jacket.jpg" alt="Suede jacket from the wardrobe" className="aspect-[3/4] w-full rounded-[16px] object-cover" />
                </div>
              </FloatLayer>
              <FloatLayer z={90} rotate={4} delay={0.6} duration={6} className="-right-8 bottom-24 hidden sm:block">
                <div className="shadow-[0_20px_36px_-16px_rgba(29,29,43,0.5)] h-24 w-24 overflow-hidden rounded-full border-[5px] border-white bg-card">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/look/sneakers.jpg" alt="White sneakers from the wardrobe" className="h-full w-full object-cover" />
                </div>
              </FloatLayer>
              <FloatLayer
                z={110}
                rotate={-2}
                delay={1.1}
                duration={8}
                className="shadow-soft -bottom-7 -left-4 hidden items-center gap-2 rounded-full border border-white bg-card/95 px-4 py-2.5 text-[11.5px] font-semibold sm:flex"
              >
                <span className="h-2 w-2 rounded-full bg-forest" aria-hidden="true" />
                Built from your photos
              </FloatLayer>
            </TiltStage>
          </div>
        </div>
      </section>

      {/* Garment rail */}
      <section className="marquee marquee-mask overflow-hidden py-6" aria-label="Real pieces from a wardrobe">
        <div className="flex w-max animate-marquee">
          {[0, 1].map((copy) => (
            <ul key={copy} className="flex items-center gap-4 pr-4" aria-hidden={copy === 1 ? true : undefined}>
              {RAIL.map((item) => (
                <li key={item.label} className="group w-[150px] shrink-0 sm:w-[186px]">
                  <div className="shadow-soft overflow-hidden rounded-[24px] border border-white/80 bg-card p-1.5 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-1.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.src}
                      alt={item.label}
                      loading="lazy"
                      className="aspect-[4/5] w-full rounded-[18px] bg-paper-2 object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
                    />
                  </div>
                  <p className="mt-2.5 px-1 text-[12px] font-semibold text-ink/75">{item.label}</p>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </section>

      {/* Inside the app */}
      <section id="app" className="scroll-mt-28 py-14 md:py-24">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
          <Reveal className="max-w-2xl">
            <SectionLabel>Inside the app</SectionLabel>
            <h2 className="mt-5 font-display text-[clamp(2.1rem,4.6vw,3.2rem)] leading-[1.04]">More than an outfit generator.</h2>
            <p className="mt-3.5 max-w-lg text-[15px] leading-relaxed text-muted">Six tools that all work from the same wardrobe you build once.</p>
          </Reveal>

          <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-6">
            {/* Feature card */}
            <TiltCard className="group h-full md:col-span-2 lg:col-span-3 lg:row-span-2" max={4}>
              <div className="shadow-soft flex h-full flex-col rounded-[30px] border border-white/80 bg-card p-1.5 transition-shadow duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:shadow-[0_36px_70px_-30px_rgba(36,36,74,0.5)]">
                <div className="flex h-full flex-col rounded-[24px] border border-white/70 bg-gradient-to-b from-card to-[#fbfbfe] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
                  <ImageUnwrap
                    src="/hero.jpg"
                    alt="Folded knitwear and white sneakers on a wooden bench"
                    className="min-h-[240px] flex-1 rounded-[20px]"
                    parallax={5}
                  />
                  <div className="flex items-start justify-between gap-4 px-2 pb-2 pt-5">
                    <div>
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-paper text-accent">
                        <Wand2 className="h-[18px] w-[18px]" strokeWidth={1.7} />
                      </span>
                      <h3 className="mt-4 text-[17px] font-bold">Outfit generator</h3>
                      <p className="mt-1.5 max-w-sm text-[13.5px] leading-relaxed text-muted">
                        Scored looks made only from pieces you own, checked against the weather and the occasion.
                      </p>
                    </div>
                    <span className="mt-1 inline-flex h-8 w-8 shrink-0 -translate-x-1 items-center justify-center rounded-full bg-ink text-white opacity-0 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0 group-hover:opacity-100">
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </div>
            </TiltCard>

            {TOOLS.map((tool) => (
              <ToolCard key={tool.title} icon={tool.icon} title={tool.title} body={tool.body} className={tool.className} />
            ))}
          </div>
        </div>
      </section>

      {/* The wardrobe */}
      <section id="look" className="scroll-mt-28 py-14 md:py-24">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-[1fr_0.92fr] lg:gap-16">
            <div>
              <Reveal>
                <SectionLabel>One small wardrobe</SectionLabel>
                <h2 className="mt-5 font-display text-[clamp(2.1rem,4.4vw,3.2rem)] leading-[1.04]">
                  Five pieces came in as five phone photos.
                </h2>
                <p className="mt-4 max-w-md text-[15px] leading-relaxed text-muted">
                  FiTLY read each one — category, colour, warmth — and can now build looks for cold mornings, office days and weekends from those real clothes alone.
                </p>
              </Reveal>
              <ul className="mt-8 border-t border-ink/[0.08]">
                {RAIL.map((piece, i) => (
                  <Reveal key={piece.label} delay={i * 0.06} y={16} blur={4}>
                    <li className="group flex items-center gap-4 border-b border-ink/[0.08] py-2">
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl border border-white bg-card p-1">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={piece.src}
                          alt={piece.label}
                          loading="lazy"
                          className="h-full w-full rounded-xl object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-110"
                        />
                      </div>
                      <div className="min-w-0 flex-1 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1">
                        <p className="text-[14px] font-semibold text-ink">{piece.label}</p>
                        <p className="text-[11.5px] text-muted">{piece.kind}</p>
                      </div>
                      <ArrowRight className="h-4 w-4 -translate-x-2 text-ink/40 opacity-0 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0 group-hover:opacity-100" />
                    </li>
                  </Reveal>
                ))}
              </ul>
            </div>

            <div className="relative">
              <div className="shadow-soft rounded-[38px] border border-white/80 bg-card p-2">
                <ImageUnwrap
                  src="/look/rail.jpg"
                  alt="A clothing rail holding a black tee, cream shirt, suede jacket and blue jeans"
                  className="aspect-[4/5] w-full rounded-[30px]"
                  parallax={7}
                />
              </div>
              <FloatLayer
                z={0}
                rotate={-3}
                duration={7}
                className="shadow-soft -left-4 bottom-10 hidden items-center gap-2.5 rounded-2xl border border-white bg-card/95 px-4 py-3 sm:flex"
              >
                <ScoreDial score={91} size={40} />
                <div>
                  <p className="text-[12px] font-semibold">Real look, scored</p>
                  <p className="text-[11px] text-muted">Checked for today&apos;s weather</p>
                </div>
              </FloatLayer>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="scroll-mt-28 py-14 md:py-24">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
          <div className="grid gap-12 lg:grid-cols-[0.82fr_1.18fr] lg:gap-20">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <Reveal>
                <SectionLabel>How it works</SectionLabel>
                <h2 className="mt-5 font-display text-[clamp(2rem,4.2vw,3rem)] leading-[1.04]">
                  A full look from pieces already in your closet.
                </h2>
                <p className="mt-4 max-w-sm text-[14.5px] leading-relaxed text-muted">
                  Four steps between your wardrobe and a finished look. No styling quiz, no guessing what you own.
                </p>
                <Link href={startHref} className={buttonClass("primary", "lg", "group mt-7 gap-2.5 pl-6 pr-2.5")}>
                  {user ? "Open your wardrobe" : "Start with three photos"}
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15 transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:translate-x-1 group-hover:-translate-y-px">
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </Link>
              </Reveal>
            </div>

            <ScrollTrack>
              <ol>
                {STEPS.map((step, i) => (
                  <Reveal key={step.title} delay={i * 0.04} y={20} amount={0.4}>
                    <li className="group flex gap-5 pb-10 last:pb-0">
                      <span className="relative z-10 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink text-[13px] font-bold text-white shadow-[0_10px_20px_-10px_rgba(29,29,43,0.6)] transition-colors duration-500 group-hover:bg-accent">
                        {i + 1}
                      </span>
                      <div className="pt-1">
                        <h3 className="text-[17px] font-bold leading-snug">{step.title}</h3>
                        <p className="mt-1.5 max-w-lg text-[14px] leading-relaxed text-muted">{step.body}</p>
                      </div>
                    </li>
                  </Reveal>
                ))}
              </ol>
            </ScrollTrack>
          </div>
        </div>
      </section>

      {/* Honest AI */}
      <section id="honest" className="scroll-mt-28 pb-14 md:pb-24">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
          <Reveal>
            <div className="relative grid gap-10 overflow-hidden rounded-[38px] bg-[#1d1d2b] p-7 text-white sm:p-10 lg:grid-cols-[0.95fr_1.05fr] lg:gap-16 lg:p-14">
              <div
                className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#2a52d6]/30 blur-3xl"
                aria-hidden="true"
              />
              <div className="relative">
                <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.07] px-3.5 py-1.5 text-[11.5px] font-semibold text-white/75">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#8fa6ff]" aria-hidden="true" />
                  Honest by design
                </span>
                <h2 className="mt-5 font-display text-[clamp(2.1rem,4.6vw,3.3rem)] leading-[1.04]">
                  It styles your clothes.
                  <br />
                  It never <span className="italic text-[#a9b8ff]">invents</span> them.
                </h2>
                <p className="mt-5 max-w-md text-[14.5px] leading-relaxed text-white/60">
                  Most AI tools give confident answers with nothing behind them. FiTLY follows one rule: every outfit points to real clothes in your wardrobe.
                </p>
              </div>
              <div className="relative space-y-3">
                {COMMITMENTS.map((c, i) => (
                  <Reveal key={c.title} delay={i * 0.08} y={16} blur={4}>
                    <div className="group flex gap-4 rounded-[24px] border border-white/10 bg-white/[0.06] p-5 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:bg-white/[0.11]">
                      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition-colors duration-500 group-hover:bg-white/20">
                        <c.icon className="h-5 w-5" strokeWidth={1.8} />
                      </span>
                      <div>
                        <h3 className="text-[15px] font-bold text-white">{c.title}</h3>
                        <p className="mt-1.5 text-[13.5px] leading-relaxed text-white/60">{c.body}</p>
                      </div>
                    </div>
                  </Reveal>
                ))}
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* CTA */}
      <section className="px-4 pb-20 pt-4 text-center md:pb-28">
        <Reveal>
          <SectionLabel className="justify-center">Start today</SectionLabel>
        </Reveal>
        <h2 className="mx-auto mt-6 max-w-4xl font-display text-[clamp(2.4rem,6vw,4.6rem)] leading-[0.98] tracking-[-0.02em]">
          <MaskWord inView>Give</MaskWord> <MaskWord inView delay={0.05}>the</MaskWord>{" "}
          <MaskWord inView delay={0.1}>back</MaskWord> <MaskWord inView delay={0.15}>of</MaskWord>{" "}
          <MaskWord inView delay={0.2}>your</MaskWord> <MaskWord inView delay={0.25}>closet</MaskWord>{" "}
          <MaskWord inView delay={0.3}>a</MaskWord>{" "}
          <MaskWord inView delay={0.36}>
            <span className="italic text-accent">front row.</span>
          </MaskWord>
        </h2>
        <Reveal delay={0.2} className="mx-auto mt-5 max-w-md text-[15px] leading-relaxed text-muted">
          Create your account, upload the pieces you wear most, and let FiTLY build the next outfit.
        </Reveal>
        <Reveal delay={0.3} className="mt-8 flex justify-center">
          <Link href={startHref} className={buttonClass("primary", "lg", "group gap-2.5 pl-6 pr-2.5")}>
            {user ? "Open FiTLY" : "Create your account"}
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15 transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:translate-x-1 group-hover:-translate-y-px">
              <ArrowRight className="h-4 w-4" />
            </span>
          </Link>
        </Reveal>
        <Reveal delay={0.4} className="mt-4 text-[12px] text-muted">
          Free · Your photos stay private
        </Reveal>
      </section>

      <footer className="border-t border-white/70">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <span className="font-display text-[24px] leading-none">FiTLY</span>
            <span className="text-[12.5px] text-muted">Your wardrobe, styled for today.</span>
          </div>
          <div className="flex items-center gap-5 text-[13px] font-semibold text-ink/70">
            <Link href="/login" className="hover:text-ink">
              Sign in
            </Link>
            <Link href="/signup" className="hover:text-ink">
              Create account
            </Link>
            <span className="font-normal text-muted">© {new Date().getFullYear()} FiTLY</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
