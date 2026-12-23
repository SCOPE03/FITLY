import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getCurrentUser } from "@/lib/auth";

export default async function AuthLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await getCurrentUser();
  if (user) redirect("/dashboard");
  return (
    <main className="auth-space flex min-h-dvh items-center bg-[#080808] p-4 text-ink sm:p-8 lg:p-12">
      <div className="mx-auto grid w-full max-w-[1200px] border border-[#303030] bg-[#101010] lg:min-h-[740px] lg:grid-cols-[.95fr_1.05fr]">
        <section className="flex min-w-0 flex-col px-6 py-8 sm:px-12 sm:py-10 lg:px-16">
          <Link
            href="/"
            className="w-fit text-[13px] text-[#a8a8a4] underline-offset-4 hover:text-white hover:underline"
          >
            Back to FITLY
          </Link>
          <div className="mx-auto flex w-full max-w-[360px] flex-1 items-center py-12 lg:py-16">
            <div className="w-full">{children}</div>
          </div>
          <p className="text-[12px] text-[#92928e]">
            Your wardrobe. Private to your account.
          </p>
        </section>
        <section
          className="relative hidden min-h-[740px] overflow-hidden border-l border-[#303030] bg-[#101010] lg:block"
          aria-label="Scanline column artwork"
        >
          <Image
            src="/fitly-columns.webp"
            alt="Three classical columns rendered in monochrome scanlines"
            fill
            sizes="(min-width: 1024px) 50vw, 1px"
            className="object-cover opacity-75"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#101010] via-transparent to-transparent" />
          <p className="absolute bottom-10 left-10 text-[11px] tracking-[.14em] text-[#a8a8a4]">
            FITLY / A PERSONAL WARDROBE
          </p>
        </section>
      </div>
    </main>
  );
}
