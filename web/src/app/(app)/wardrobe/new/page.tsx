import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Uploader } from "@/components/Uploader";
import { PageHeader } from "@/components/ui";
import { getAiStatus } from "@/lib/ai";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Add Clothing" };

export default async function AddClothingPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const ai = await getAiStatus();
  return (
    <div>
      <PageHeader
        eyebrow="New pieces"
        title="Add clothing"
        description="Upload photos of your clothes. FiTLY validates each file, removes metadata, builds optimised previews, extracts colours and recognises the piece."
      />
      <Uploader aiConfigured={ai.configured} />
      <div className="mt-10 rounded-[26px] border border-white/70 bg-card p-5 shadow-soft text-[12.5px] leading-relaxed text-muted">
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-ink">How recognition works here</p>
        <p className="mt-2">
          <span className="font-medium text-ink">Image pipeline:</span>{" "}
          {ai.rustProcessor ? "Rust processor (validate, resize, strip metadata, palette, dHash duplicate check)." : "sharp (validate, resize, strip metadata, palette, dHash duplicate check)."}
        </p>
        <p className="mt-1">
          <span className="font-medium text-ink">Clothing AI:</span>{" "}
          {ai.configured ? `Gemini Vision (${ai.visionModel}).` : "Not configured — set GEMINI_API_KEY on the Python AI service to enable vision recognition."}
        </p>
        <p className="mt-1">
          <span className="font-medium text-ink">Stylist AI:</span>{" "}
          {ai.configured ? `Gemini (${ai.chatModel}) with wardrobe-ID validation.` : "Rule-based stylist on your real wardrobe."}
        </p>
      </div>
    </div>
  );
}
