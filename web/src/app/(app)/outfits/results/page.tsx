import type { Metadata } from "next";
import { Suspense } from "react";
import { ResultsClient } from "@/components/ResultsClient";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Outfit Results" };

export default function ResultsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-12 w-72" />
          <div className="grid gap-6 lg:grid-cols-2">
            <Skeleton className="h-96 w-full" />
            <Skeleton className="h-96 w-full" />
          </div>
        </div>
      }
    >
      <ResultsClient />
    </Suspense>
  );
}
