import { BookOpen, BrainCircuit, Sparkles } from "lucide-react";
import { HomeActions } from "@/components/auth/home-actions";
import { PublicHeader } from "@/components/layout/public-header";
import { Card } from "@/components/ui/card";

const features = [
  {
    icon: BookOpen,
    title: "Focused learning",
    text: "Keep your learning resources and next steps together in one calm workspace.",
  },
  {
    icon: BrainCircuit,
    title: "Built for progress",
    text: "A foundation for guided study plans, practice, and meaningful feedback.",
  },
  {
    icon: Sparkles,
    title: "Your space to grow",
    text: "A simple experience designed to stay out of the way while you learn.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white dark:bg-slate-950">
      <PublicHeader />
      <main>
        <section className="relative overflow-hidden border-b border-slate-200 dark:border-slate-800">
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_top_right,rgba(139,92,246,0.18),transparent_35%),radial-gradient(circle_at_left,rgba(79,70,229,0.13),transparent_35%)]" />
          <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 py-24 sm:px-6 sm:py-32 lg:grid-cols-[1.15fr_.85fr] lg:px-8 lg:py-40">
            <div>
              <span className="inline-flex rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-sm font-medium text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950 dark:text-indigo-300">
                A better place to learn
              </span>
              <h1 className="mt-6 max-w-3xl text-5xl font-bold tracking-tight text-slate-950 sm:text-6xl dark:text-white">
                Your learning journey starts here.
              </h1>
              <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-600 dark:text-slate-300">
                study247live gives you a clear, welcoming space to build
                knowledge, practice new skills, and keep moving forward.
              </p>
              <HomeActions />
            </div>
            <Card className="relative overflow-hidden p-6 sm:p-8">
              <div className="absolute top-0 right-0 size-32 rounded-bl-full bg-gradient-to-bl from-violet-100 to-transparent dark:from-violet-950" />
              <p className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">
                Your learning space
              </p>
              <h2 className="mt-2 text-2xl font-bold">
                Everything starts with one next step.
              </h2>
              <div className="mt-7 space-y-3">
                {[
                  "Set your learning direction",
                  "Build consistent study habits",
                  "See your progress take shape",
                ].map((item, index) => (
                  <div
                    key={item}
                    className="flex items-center gap-4 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/70"
                  >
                    <span className="flex size-8 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700 dark:bg-indigo-900 dark:text-indigo-200">
                      {index + 1}
                    </span>
                    <span className="font-medium">{item}</span>
                  </div>
                ))}
              </div>
              <p className="mt-5 text-xs text-slate-500">
                Preview content — learning features are coming next.
              </p>
            </Card>
          </div>
        </section>
        <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="grid gap-5 md:grid-cols-3">
            {features.map(({ icon: Icon, title, text }) => (
              <Card key={title} className="p-6">
                <span className="flex size-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300">
                  <Icon className="size-5" />
                </span>
                <h2 className="mt-5 text-lg font-bold">{title}</h2>
                <p className="mt-2 leading-7 text-slate-600 dark:text-slate-400">
                  {text}
                </p>
              </Card>
            ))}
          </div>
        </section>
      </main>
      <footer className="border-t border-slate-200 py-8 dark:border-slate-800">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} study247live.</p>
          <p>Learn anytime. Grow every day.</p>
        </div>
      </footer>
    </div>
  );
}
