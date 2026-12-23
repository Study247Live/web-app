import { CurrentUserNetwork } from "@/components/follows/current-user-network";
import { FinderCard } from "@/components/matchmaking/finder-card";

export default function FinderPage() {
  return (
    <div>
      <p className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">
        Community
      </p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight">
        Find a study partner
      </h1>
      <p className="mt-2 text-slate-600 dark:text-slate-400">
        Connect with another available learner and start studying together.
      </p>
      <div className="mt-8 grid gap-5">
        <FinderCard />
        <CurrentUserNetwork />
      </div>
    </div>
  );
}
