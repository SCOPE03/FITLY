import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { HistoryClient } from "@/components/HistoryClient";
import { PageHeader } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { listHistory } from "@/lib/repo";

export const metadata: Metadata = { title: "Outfit History" };

export default async function HistoryPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const history = listHistory(user.id, 100);
  return (
    <div>
      <PageHeader
        eyebrow="Worn & rated"
        title="Outfit history"
        description="Every look you logged as worn, with your feedback. FiTLY uses this history to avoid repeating the same combinations too soon."
      />
      <HistoryClient initialHistory={history} />
    </div>
  );
}
