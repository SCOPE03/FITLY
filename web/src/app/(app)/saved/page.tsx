import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SavedClient } from "@/components/SavedClient";
import { PageHeader, buttonClass } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { listCollections, listOutfits } from "@/lib/repo";

export const metadata: Metadata = { title: "Saved Outfits" };

export default async function SavedPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const outfits = listOutfits(user.id, { saved: true, limit: 200 });
  const collections = listCollections(user.id);
  return (
    <div>
      <PageHeader
        eyebrow="Your looks"
        title="Saved outfits"
        description="Looks you kept. Organise them into collections for work, weekends, trips — then schedule them on the calendar."
        actions={
          <>
            <Link href="/outfits/generate" className={buttonClass("secondary", "md")}>
              Generate more
            </Link>
            <Link href="/calendar" className={buttonClass("primary", "md")}>
              Plan the week
            </Link>
          </>
        }
      />
      <SavedClient initialOutfits={outfits} initialCollections={collections} />
    </div>
  );
}
