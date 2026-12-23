import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ProfileClient } from "@/components/ProfileClient";
import { PageHeader } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { getLearnedPreferences, getProfile } from "@/lib/repo";

export const metadata: Metadata = { title: "Fashion Profile" };

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const profile = getProfile(user.id);
  const learned = getLearnedPreferences(user.id);
  return (
    <div>
      <PageHeader
        eyebrow="Your taste"
        title="Fashion profile"
        description="Teach FiTLY how you like to dress. Outfit scores, daily picks and stylist answers all adapt to this profile and to your feedback."
      />
      <ProfileClient profile={profile} learned={learned} />
    </div>
  );
}
