import Image from "next/image";
import { cn } from "@/lib/client";

/** Flat FITLY artwork: black ink on light surfaces, matte grey on dark surfaces. */
export function BrandLogo({
  className,
  inverted = false,
}: {
  className?: string;
  inverted?: boolean;
}) {
  return (
    <Image
      src="/fitly-logo-flat-ui.webp"
      alt="FITLY"
      width={2325}
      height={781}
      priority
      className={cn(
        "h-auto w-40 object-contain",
        inverted ? "opacity-90" : "invert opacity-75",
        className,
      )}
    />
  );
}
