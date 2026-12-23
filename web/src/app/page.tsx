import Link from "next/link";
import type { Metadata } from "next";
import { ArrowDownRight, ArrowUpRight, CircleDot, ScanLine, Sparkles, Timer } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: "FiTLY — Wardrobe intelligence",
  description: "A visual intelligence system for the clothes you already own.",
};

const FEATURES = [
  { index: "01", label: "READ", title: "Your wardrobe, as data.", body: "FiTLY sees the pieces you own, maps their properties, and builds a living visual index from your actual closet.", icon: ScanLine },
  { index: "02", label: "COMPOSE", title: "Looks with a point of view.", body: "Generate complete outfits from real pieces. Weather, occasion, proportion and colour all enter the frame.", icon: Sparkles },
  { index: "03", label: "REMEMBER", title: "A record of what works.", body: "Save, plan, wear and refine. Your personal style intelligence compounds every time you use it.", icon: Timer },
];

const SIGNALS = ["WARDROBE INDEX", "STYLE MEMORY", "REAL CLOTHES ONLY", "NO GUESSWORK"];

export default async function LandingPage() {
  const user = await getCurrentUser();
  const ctaHref = user ? "/dashboard" : "/signup";
  const ctaText = user ? "ENTER SYSTEM" : "START YOUR INDEX";

  return (
    <main className="fitly-site min-h-screen overflow-hidden bg-paper text-ink">
      <div className="pointer-events-none fixed inset-0 z-50 opacity-[.055] mix-blend-screen scanlines" aria-hidden="true" />
      <div className="pointer-events-none fixed inset-0 z-40 bg-[radial-gradient(circle_at_50%_20%,transparent_0%,rgba(0,0,0,.35)_100%)]" aria-hidden="true" />

      <header className="relative z-20 border-b border-white/15 px-5 py-5 sm:px-8 lg:px-12">
        <div className="flex items-center justify-between gap-8">
          <Link href="/" className="group flex items-center gap-3" aria-label="FiTLY home">
            <img src="/fitly-logo-glitch.png" alt="FITLY" className="h-8 w-auto max-w-[126px] object-contain object-left" />
          </Link>
          <nav className="hidden items-center gap-7 font-mono text-[10px] uppercase tracking-[.18em] text-white/50 md:flex" aria-label="Main navigation">
            <a href="#system" className="transition-colors hover:text-white">System</a>
            <a href="#signal" className="transition-colors hover:text-white">Signal</a>
            <a href="#method" className="transition-colors hover:text-white">Method</a>
          </nav>
          <div className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[.15em]">
            {!user && <Link href="/login" className="hidden text-white/55 transition-colors hover:text-white sm:block">Login</Link>}
            <Link href={ctaHref} className="group inline-flex items-center gap-3 border border-white bg-white px-3 py-2 text-black transition-colors hover:bg-transparent hover:text-white">
              <span>{user ? "OPEN APP" : "JOIN BETA"}</span><ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
          </div>
        </div>
      </header>

      <section id="system" className="relative z-10 mx-auto grid max-w-[1500px] items-stretch border-x border-white/10 lg:grid-cols-[1.08fr_.92fr]">
        <div className="relative flex min-h-[650px] flex-col justify-between border-b border-white/10 p-6 sm:p-10 lg:min-h-[770px] lg:border-b-0 lg:border-r lg:p-14">
          <div className="flex items-start justify-between font-mono text-[9px] uppercase tracking-[.22em] text-white/40"><span>01 / INTRODUCTION</span><span>FI–2026</span></div>
          <div className="max-w-[850px]">
            <p className="mb-7 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[.22em] text-white/45"><CircleDot className="h-3 w-3 text-white" /> Personal wardrobe intelligence</p>
            <h1 className="max-w-[800px] text-[clamp(4.5rem,12vw,10.5rem)] font-black uppercase leading-[.78] tracking-[-.09em] text-white">Dress<br /><span className="text-white/20">with</span><br />intent<span className="text-white/25">.</span></h1>
            <div className="mt-9 grid max-w-xl grid-cols-[1fr_auto] gap-6 border-t border-white/20 pt-5 sm:grid-cols-[1fr_180px]"><p className="max-w-md text-[14px] leading-relaxed text-white/55">FiTLY turns the clothes you already own into a visual system for getting dressed. Less feed. More signal.</p><span className="font-mono text-[9px] uppercase leading-relaxed tracking-[.16em] text-white/35">A wardrobe<br />is a point<br />of view.</span></div>
          </div>
          <div className="flex items-end justify-between font-mono text-[9px] uppercase tracking-[.18em] text-white/35"><span>Scroll to inspect</span><ArrowDownRight className="h-5 w-5 text-white/70" /></div>
        </div>
        <div className="relative min-h-[520px] overflow-hidden bg-black lg:min-h-[770px]">
          <img src="/fitly-reference-hands.jpg" alt="Monochrome scanline hands reaching toward each other" className="absolute inset-0 h-full w-full object-cover opacity-90 mix-blend-screen" />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,.1),rgba(0,0,0,.7)),linear-gradient(90deg,rgba(0,0,0,.6),transparent)]" />
          <div className="absolute inset-x-0 top-0 flex justify-between border-b border-white/15 p-5 font-mono text-[9px] uppercase tracking-[.18em] text-white/50"><span>LIVE VISUAL FEED</span><span className="flex items-center gap-2"><i className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" /> ONLINE</span></div>
          <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-10"><div className="max-w-[280px] border-l border-white/60 pl-4"><p className="font-mono text-[10px] uppercase tracking-[.2em] text-white/50">The interface between</p><p className="mt-2 text-2xl font-bold uppercase leading-[.9] tracking-[-.05em] text-white">what you own<br />and what you see.</p></div></div>
          <div className="absolute right-5 top-20 hidden border border-white/25 p-3 font-mono text-[8px] uppercase leading-relaxed tracking-[.16em] text-white/50 sm:block">OBJECT<br /><span className="text-white">HAND_01</span><br /><br />SCAN<br /><span className="text-white">ACTIVE</span></div>
        </div>
      </section>

      <section id="signal" className="relative z-10 border-y border-white/10 bg-[#0b0b0b]">
        <div className="mx-auto flex max-w-[1500px] overflow-x-auto border-x border-white/10 no-scrollbar">{SIGNALS.map((signal, i) => <div key={signal} className="flex min-w-[220px] flex-1 items-center gap-3 border-r border-white/10 px-5 py-4 font-mono text-[9px] uppercase tracking-[.16em] text-white/45 sm:px-8"><span className="text-white/20">0{i + 1}</span>{signal}<span className="ml-auto text-white/25">↗</span></div>)}</div>
      </section>

      <section id="method" className="relative z-10 mx-auto max-w-[1500px] border-x border-white/10 px-5 py-20 sm:px-10 lg:px-14 lg:py-28">
        <div className="mb-14 flex flex-col justify-between gap-7 border-b border-white/15 pb-8 md:flex-row md:items-end"><div><p className="font-mono text-[10px] uppercase tracking-[.2em] text-white/35">02 / THE METHOD</p><h2 className="mt-5 max-w-2xl text-5xl font-black uppercase leading-[.82] tracking-[-.07em] text-white sm:text-7xl">Make your<br /><span className="text-white/25">own</span> signal.</h2></div><p className="max-w-xs text-sm leading-relaxed text-white/45">A new kind of wardrobe tool. Built around your data, your taste and the reality of your closet.</p></div>
        <div className="grid border-l border-t border-white/15 md:grid-cols-3">{FEATURES.map(({ index, label, title, body, icon: Icon }) => <article key={index} className="group min-h-[310px] border-b border-r border-white/15 p-6 transition-colors hover:bg-white hover:text-black sm:p-8"><div className="flex items-start justify-between"><span className="font-mono text-[10px] tracking-[.18em] text-white/30 group-hover:text-black/40">{index} / {label}</span><Icon className="h-5 w-5 text-white/60 group-hover:text-black" strokeWidth={1.3} /></div><div className="mt-24"><h3 className="max-w-[230px] text-2xl font-bold uppercase leading-[.9] tracking-[-.05em]">{title}</h3><p className="mt-4 max-w-[260px] text-[13px] leading-relaxed text-white/45 group-hover:text-black/60">{body}</p></div></article>)}</div>
      </section>

      <section className="relative z-10 border-y border-white/10 bg-white px-5 py-20 text-black sm:px-10 lg:px-14 lg:py-28"><div className="mx-auto grid max-w-[1500px] items-end gap-12 lg:grid-cols-[1fr_auto]"><div><p className="font-mono text-[10px] uppercase tracking-[.2em] text-black/40">03 / INITIALIZE</p><h2 className="mt-6 max-w-4xl text-[clamp(4rem,11vw,10rem)] font-black uppercase leading-[.75] tracking-[-.1em]">Get dressed<br /><span className="text-black/20">on purpose.</span></h2></div><Link href={ctaHref} className="group flex h-32 w-32 shrink-0 flex-col justify-between border border-black p-4 font-mono text-[10px] uppercase tracking-[.12em] transition-colors hover:bg-black hover:text-white sm:h-40 sm:w-40"><ArrowUpRight className="ml-auto h-6 w-6 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" /><span>{ctaText}</span></Link></div></section>

      <footer className="relative z-10 flex flex-col justify-between gap-5 border-t border-white/15 px-5 py-8 font-mono text-[9px] uppercase tracking-[.18em] text-white/35 sm:flex-row sm:px-10 lg:px-14"><div className="flex items-center gap-3 text-white"><img src="/fitly-logo-glitch.png" alt="FITLY" className="h-6 w-auto max-w-[92px] object-contain object-left" /><span> SYSTEM</span></div><div className="flex flex-wrap gap-5"><Link href="/login" className="hover:text-white">Login</Link><Link href="/signup" className="hover:text-white">Create account</Link><span>© {new Date().getFullYear()}</span></div></footer>
    </main>
  );
}
