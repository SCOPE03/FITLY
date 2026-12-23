import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getCurrentUser } from "@/lib/auth";

export default async function AuthLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (user) redirect("/dashboard");

  return (
    <div className="min-h-screen bg-paper p-3 text-ink sm:p-6 lg:p-16">
      <div className="relative grid min-h-[calc(100vh-1.5rem)] overflow-hidden border border-white/15 bg-[#0b0b0b] sm:min-h-[calc(100vh-3rem)] lg:grid-cols-[.92fr_1.08fr] lg:min-h-[calc(100vh-8rem)]">
        <div className="pointer-events-none absolute inset-0 z-10 opacity-[.04] scanlines" aria-hidden="true" />
        <section className="relative z-20 flex flex-col justify-between border-b border-white/15 p-6 sm:p-10 lg:border-b-0 lg:border-r lg:p-14">
          <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-[.2em] text-white/35"><Link href="/" className="text-white"><img src="/fitly-logo-glitch.png" alt="FITLY" className="h-7 w-auto max-w-[112px] object-contain object-left" /></Link><span>AUTH / 01</span></div>
          <div className="my-16 max-w-[340px] lg:my-0"><div className="mb-8 inline-flex h-12 w-12 items-center justify-center border border-white/70 font-mono text-xl text-white">F</div><p className="font-mono text-[10px] uppercase tracking-[.2em] text-white/40">Private wardrobe intelligence</p><h1 className="mt-5 text-5xl font-black uppercase leading-[.82] tracking-[-.08em] text-white sm:text-7xl">Enter<br /><span className="text-white/25">the</span><br />system.</h1><p className="mt-7 max-w-[280px] text-sm leading-relaxed text-white/45">Your wardrobe index is personal. Sign in to continue where your style left off.</p></div>
          <div className="font-mono text-[9px] uppercase tracking-[.16em] text-white/30">Encrypted session · 2026</div>
        </section>
        <section className="relative flex items-center justify-center overflow-hidden p-6 sm:p-10 lg:p-14">
          <img src="/fitly-reference-columns.jpg" alt="Monochrome scanline columns" className="absolute inset-0 h-full w-full object-cover opacity-25 mix-blend-screen" />
          <div className="absolute inset-0 bg-black/65" />
          <div className="relative z-10 w-full max-w-[360px] border border-white/15 bg-black/75 p-6 backdrop-blur-sm sm:p-9">{children}</div>
        </section>
      </div>
    </div>
  );
}
