import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { GeneratorForm } from "@/components/GeneratorForm";
import { getCurrentUser } from "@/lib/auth";
import { getProfile, listItems } from "@/lib/repo";

export const metadata: Metadata = { title: "Outfit Generator" };

export default async function GeneratePage({ searchParams }: { searchParams: Promise<{ anchor?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const [{ anchor }, items, profile] = await Promise.all([searchParams, Promise.resolve(listItems(user.id)), Promise.resolve(getProfile(user.id))]);
  return <GeneratorForm items={items} profile={profile} initialAnchor={anchor} />;
}
