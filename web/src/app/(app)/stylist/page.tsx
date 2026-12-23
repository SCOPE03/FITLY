import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { StylistChat } from "@/components/StylistChat";
import { PageHeader } from "@/components/ui";
import { getAiStatus } from "@/lib/ai";
import { getCurrentUser } from "@/lib/auth";
import { listItems, listStylistMessages } from "@/lib/repo";

export const metadata: Metadata = { title: "AI Stylist" };

export default async function StylistPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const [messages, items, ai] = await Promise.all([Promise.resolve(listStylistMessages(user.id)), Promise.resolve(listItems(user.id)), getAiStatus()]);
  return (
    <div>
      <PageHeader
        eyebrow="AI stylist"
        title="Ask FiTLY"
        description="Talk like you would to a good stylist: “What should I wear today?”, “Build around my black jacket”, “Something unlike my usual style”."
      />
      <StylistChat initialMessages={messages} itemCount={items.length} aiConfigured={ai.configured} chatModel={ai.chatModel} />
    </div>
  );
}
