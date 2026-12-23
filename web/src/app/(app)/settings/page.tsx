import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SettingsClient } from "@/components/SettingsClient";
import { PageHeader } from "@/components/ui";
import { getAiStatus, aiDailyLimit } from "@/lib/ai";
import { getCurrentUser } from "@/lib/auth";
import { aiUsageSummary, getProfile } from "@/lib/repo";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const profile = getProfile(user.id);
  const aiStatus = await getAiStatus();
  const usage = aiUsageSummary(user.id);
  return (
    <div>
      <PageHeader
        eyebrow="Account & integrations"
        title="Settings"
        description="Your details, weather location, password, AI connections and usage. Every integration shows its real state — nothing is pretended."
      />
      <SettingsClient
        user={{ name: user.name, email: user.email, created_at: user.created_at }}
        city={profile.city}
        aiStatus={aiStatus}
        usage={usage}
        limits={{ aiDailyLimit: aiDailyLimit() }}
      />
    </div>
  );
}
