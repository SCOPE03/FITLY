import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TryOnClient } from "@/components/TryOnClient";
import { PageHeader } from "@/components/ui";
import { getAiStatus } from "@/lib/ai";
import { getCurrentUser } from "@/lib/auth";
import { listOutfits } from "@/lib/repo";

export const metadata: Metadata = { title: "Virtual Try-On" };

export default async function TryOnPage({ searchParams }: { searchParams: Promise<{ outfit?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const [{ outfit }, ai] = await Promise.all([searchParams, getAiStatus()]);
  const outfits = listOutfits(user.id, { limit: 60 }).filter((o) => o.items.some((i) => i.has_image));
  return (
    <div>
      <PageHeader
        eyebrow="Outfit visualisation"
        title="Virtual try-on"
        description="See an outfit two ways: your real clothes composed together (Mode A), or an AI-generated model preview (Mode B)."
      />
      <TryOnClient outfits={outfits} aiStatus={{ configured: ai.configured, serviceReachable: ai.serviceReachable, imageModel: ai.imageModel }} preselectedOutfitId={outfit} />
    </div>
  );
}
