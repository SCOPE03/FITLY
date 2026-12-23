import type { Metadata } from "next";
import { ForgotForm } from "@/components/AuthForms";

export const metadata: Metadata = { title: "Password recovery" };

export default function ForgotPasswordPage() {
  return <ForgotForm />;
}
