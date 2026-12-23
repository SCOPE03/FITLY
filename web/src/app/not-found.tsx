import Link from "next/link";
import { SectionLabel, buttonClass } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <SectionLabel>Page not found</SectionLabel>
      <h1 className="mt-5 font-display text-[clamp(2.4rem,7vw,4rem)] leading-[1.02]">This look is missing.</h1>
      <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">The page you asked for does not exist or is no longer available.</p>
      <Link href="/" className={buttonClass("primary", "lg", "mt-8")}>
        Back to FiTLY
      </Link>
    </div>
  );
}
