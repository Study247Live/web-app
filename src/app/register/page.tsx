import type { Metadata } from "next";
import { AuthEntry } from "@/components/auth/auth-entry";
export const metadata: Metadata = { title: "Create account" };
export default function RegisterPage() {
  return <AuthEntry kind="register" />;
}
