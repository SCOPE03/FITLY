import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getCurrentUser } from "@/lib/auth";
import { BrandLogo } from "@/components/BrandLogo";

export default async function AuthLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await getCurrentUser();
  if (user) redirect("/dashboard");
  return (
    <main className="auth-space min-h-dvh bg-[#090909] px-4 py-4 text-ink sm:px-8 sm:py-8 lg:px-12 lg:py-12">
      <div className="mx-auto grid min-h-[calc(100dvh-2rem)] w-full max-w-[1420px] border border-white/10 bg-[#111212] shadow-[0_40px_100px_-55px_rgba(0,0,0,.9)] sm:min-h-[720px] lg:min-h-[780px] lg:grid-cols-[.82fr_1.18fr]">
        <section className="flex min-w-0 flex-col px-6 py-7 sm:px-12 sm:py-10 lg:px-16 lg:py-12">
          <Link
            href="/"
            className="group flex w-fit items-center gap-3 text-[11px] uppercase tracking-[.18em] text-[#969793] transition-colors hover:text-white"
          >
            <span className="text-white/35 transition-transform group-hover:-translate-x-1">←</span>
            Back to FiTLY
          </Link>
          <div className="mx-auto flex w-full max-w-[360px] flex-1 items-center py-12 lg:py-16">
            <div className="w-full">{children}</div>
          </div>
          <div className="flex items-end justify-between gap-5 border-t border-white/10 pt-5 text-[10px] uppercase tracking-[.16em] text-[#777a77]">
            <span>Your wardrobe / private by design</span>
            <span>FI—26</span>
          </div>
        </section>
        <section
          className="relative hidden min-h-[740px] overflow-hidden border-l border-white/10 bg-[#191b1b] lg:block"
          aria-label="FiTLY editorial portrait"
        >
          <Image
            src="/fitly-model-reference.png"
            alt="Model in a black tailored coat against a concrete architectural backdrop"
            fill
            sizes="(min-width: 1024px) 50vw, 1px"
            className="object-cover object-center opacity-90 grayscale-[.12]"
          />
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,#111212_0%,transparent_22%,transparent_78%,rgba(0,0,0,.22)_100%)]" />
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(0deg,rgba(0,0,0,.72),transparent_38%,rgba(0,0,0,.14))]" />
          <div className="absolute inset-x-10 bottom-10 flex items-end justify-between gap-8 text-white">
            <div>
              <BrandLogo className="mb-5 w-[170px]" />
              <p className="max-w-[280px] text-[13px] leading-relaxed text-white/65">A visual intelligence system for the clothes already in your life.</p>
            </div>
            <p className="font-mono text-[10px] uppercase tracking-[.18em] text-white/55">Editorial study / 01</p>
          </div>
        </section>
      </div>
    </main>
  );
}
