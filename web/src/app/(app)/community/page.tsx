import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CommunityClient } from "@/components/CommunityClient";
import { PageHeader, buttonClass } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { getCommunityPosts, listOutfits } from "@/lib/repo";

export const metadata: Metadata = { title: "Style Wall" };

export default async function CommunityPage({ searchParams }: { searchParams: Promise<{ share?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const params = await searchParams;
  const posts = getCommunityPosts(user.id, { limit: 60 });
  const outfits = listOutfits(user.id, { limit: 100 })
    .filter((o) => o.items.length > 0)
    .map((o) => ({ id: o.id, name: o.name, score: o.score, item_count: o.items.length, saved: o.saved }));
  const initialShareId = typeof params.share === "string" ? params.share : "";

  return (
    <div>
      <PageHeader
        eyebrow="Style Wall"
        title="Real looks from real wardrobes."
        description="Share outfits built from your own clothes and see how other members style theirs. Every photo belongs to the person who shared it, and no look shows clothes they do not own."
        actions={
          <Link href="/outfits/generate" className={buttonClass("secondary", "md")}>
            Generate a new look
          </Link>
        }
      />
      <CommunityClient initialPosts={posts} outfits={outfits} initialShareId={initialShareId} />
    </div>
  );
}
