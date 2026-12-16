import Link from "next/link";
import { BookOpen } from "lucide-react";

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-2.5"
      aria-label="study247live home"
    >
      <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-500 text-white shadow-sm">
        <BookOpen className="size-5" aria-hidden="true" />
      </span>
      {!compact && (
        <span className="text-lg font-bold tracking-tight text-slate-950 dark:text-white">
          study<span className="text-indigo-600 dark:text-indigo-400">247</span>
          live
        </span>
      )}
    </Link>
  );
}
