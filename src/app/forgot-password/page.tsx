import type { Metadata } from "next";
import { AuthEntry } from "@/components/auth/auth-entry";
export const metadata: Metadata = { title: "Recover account" };
export default function ForgotPasswordPage() {
  return <AuthEntry kind="recovery" />;
}
