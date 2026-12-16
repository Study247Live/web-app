import { CircleAlert, Inbox, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <div
      className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500"
      role="status"
    >
      <LoaderCircle className="size-5 animate-spin" /> {label}
    </div>
  );
}

export function ErrorState({
  message,
  retry,
}: {
  message: string;
  retry?: () => void;
}) {
  return (
    <Card className="p-8 text-center" role="alert">
      <CircleAlert className="mx-auto size-9 text-rose-500" />
      <h2 className="mt-4 text-lg font-bold">Something went wrong</h2>
      <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600 dark:text-slate-400">
        {message}
      </p>
      {retry && (
        <Button className="mt-5" variant="secondary" onClick={retry}>
          Try again
        </Button>
      )}
    </Card>
  );
}

export function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <Card className="p-10 text-center">
      <Inbox className="mx-auto size-9 text-slate-400" />
      <h2 className="mt-4 text-lg font-bold">{title}</h2>
      <p className="mx-auto mt-2 max-w-lg text-sm text-slate-500">
        {description}
      </p>
    </Card>
  );
}
