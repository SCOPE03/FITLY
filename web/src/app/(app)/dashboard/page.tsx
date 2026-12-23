import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DashboardClient } from "@/components/DashboardClient";
import { getAiStatus } from "@/lib/ai";
import { getCurrentUser } from "@/lib/auth";
import { buildInsights } from "@/lib/insights";
import { listItems, listOutfits } from "@/lib/repo";
import { getOrRefreshDaily } from "@/lib/styling/service";

export const metadata: Metadata = { title: "Today" };

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const [daily, items, ai] = await Promise.all([getOrRefreshDaily(user.id), Promise.resolve(listItems(user.id)), getAiStatus()]);
  const insights = buildInsights(items);
  const savedOutfits = listOutfits(user.id, { saved: true, limit: 100 });
  return (
    <DashboardClient
      userName={user.name || user.email.split("@")[0]}
      initialDaily={{ outfit: daily.outfit, weather: daily.weather, season: daily.season, error: daily.error }}
      insights={insights}
      recentSaved={savedOutfits.slice(0, 2)}
      savedCount={savedOutfits.length}
      aiConfigured={ai.configured}
    />
  );
}
