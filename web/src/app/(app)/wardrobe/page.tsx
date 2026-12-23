import type { Metadata } from "next";
import { WardrobeClient } from "@/components/WardrobeClient";
import { getAiStatus } from "@/lib/ai";
import { buildInsights } from "@/lib/insights";
import { listItems } from "@/lib/repo";
import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "My Wardrobe" };

export default async function WardrobePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const items = listItems(user.id);
  const insights = buildInsights(items);
  const ai = await getAiStatus();
  return (
    <div>
      {items.length > 0 && !ai.configured ? (
        <p className="mb-6 text-[12px] text-muted">AI recognition is in local mode (Gemini key not set). Categories, colours and style tags can be edited on any item.</p>
      ) : null}
      <WardrobeClient initialItems={items} initialInsights={insights} />
    </div>
  );
}
