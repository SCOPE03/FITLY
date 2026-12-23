import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CalendarClient } from "@/components/CalendarClient";
import { PageHeader } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Outfit Calendar" };

export default async function CalendarPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return (
    <div>
      <PageHeader
        eyebrow="Plan ahead"
        title="Outfit calendar"
        description="Schedule looks for meetings, dinners and trips, and see the week at a glance before it starts."
      />
      <CalendarClient />
    </div>
  );
}
