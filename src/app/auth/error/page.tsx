import Link from "next/link";
import { CircleAlert } from "lucide-react";
import { Brand } from "@/components/ui/brand";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function AuthErrorPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <Card className="w-full max-w-md p-8 text-center">
        <Brand />
        <CircleAlert className="mx-auto mt-8 size-10 text-rose-600" />
        <h1 className="mt-4 text-2xl font-bold">We couldn’t sign you in</h1>
        <p className="mt-2 text-slate-600 dark:text-slate-400">
          The authentication request was cancelled, expired, or could not be
          completed. No account data was changed.
        </p>
        <Button asChild className="mt-6 w-full">
          <Link href="/login/">Try again</Link>
        </Button>
        <Button asChild className="mt-2 w-full" variant="ghost">
          <Link href="/">Return home</Link>
        </Button>
      </Card>
    </main>
  );
}
