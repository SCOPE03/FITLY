import Image from "next/image";
import { cn } from "@/lib/client";

/** The supplied FITLY wordmark, cropped for use in the interface. */
export function BrandLogo({
  className,
  inverted = false,
}: {
  className?: string;
  inverted?: boolean;
}) {
  return (
    <Image
      src="/fitly-wordmark.webp"
      alt="FITLY"
      width={1005}
      height={275}
      priority
      className={cn(
        "h-auto w-40 object-contain",
        inverted ? "mix-blend-multiply invert" : "mix-blend-screen",
        className,
      )}
    />
  );
}
