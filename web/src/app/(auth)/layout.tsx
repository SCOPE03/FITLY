import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getCurrentUser } from "@/lib/auth";

export default async function AuthLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (user) redirect("/dashboard");
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      {/* Soft decorative blobs, like a studio backdrop */}
      <div className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-white/60 blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none absolute -right-20 bottom-0 h-96 w-96 rounded-full bg-[#d7d5f5]/80 blur-3xl" aria-hidden="true" />
      <main className="relative z-10 w-full max-w-[430px]">
        <Link href="/" className="mx-auto mb-6 flex w-fit items-center" aria-label="FiTLY home">
          <span className="font-display text-[34px] leading-none tracking-[-0.01em]">FiTLY</span>
        </Link>
        <div className="rounded-[34px] border border-white bg-card/95 p-7 shadow-[0_42px_90px_-34px_rgba(39,39,90,0.5)] backdrop-blur sm:p-9">{children}</div>
        <p className="mt-5 text-center text-[12px] text-muted">Your wardrobe · Private by default</p>
      </main>
    </div>
  );
}
