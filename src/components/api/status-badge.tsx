import { cn } from "@/lib/utils";

export function StatusBadge({ status }: { status: string }) {
  const positive = ["ACTIVE", "APPROVED", "PUBLISHED", "COMPLETED"].includes(
    status,
  );
  const warning = ["PENDING", "DRAFT", "SCHEDULED"].includes(status);
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-1 text-xs font-semibold",
        positive &&
          "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
        warning &&
          "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-200",
        !positive &&
          !warning &&
          "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
      )}
    >
      {status.toLowerCase().replaceAll("_", " ")}
    </span>
  );
}
