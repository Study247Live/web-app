"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  CalendarDays,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  GraduationCap,
  UserRound,
  X,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Brand } from "@/components/ui/brand";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";

const baseNavigation = [
  { href: "/dashboard/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/courses/", label: "Courses", icon: BookOpen },
  { href: "/schedules/", label: "Schedules", icon: CalendarDays },
  { href: "/profile/", label: "Profile", icon: UserRound },
  { href: "/settings/", label: "Settings", icon: Settings },
  { href: "/settings/security/", label: "Security", icon: ShieldCheck },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { user, logout, hasRole } = useAuth();
  const navigation = hasRole("STUDENT")
    ? [
        ...baseNavigation.slice(0, 2),
        { href: "/my-courses/", label: "My courses", icon: GraduationCap },
        ...baseNavigation.slice(2),
      ]
    : baseNavigation;
  const sidebar = (
    <>
      <div className="flex h-16 items-center justify-between px-5">
        <Brand />
        <Button
          className="lg:hidden"
          size="icon"
          variant="ghost"
          onClick={() => setOpen(false)}
          aria-label="Close menu"
        >
          <X />
        </Button>
      </div>
      <nav
        className="flex-1 space-y-1 px-3 py-5"
        aria-label="Application navigation"
      >
        {navigation.map(({ href, label, icon: Icon }) => {
          const active =
            pathname === href ||
            (href !== "/dashboard/" && pathname.startsWith(href));
          return (
            <Link
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
                active
                  ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-200"
                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800",
              )}
            >
              <Icon className="size-5" />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-slate-200 p-3 dark:border-slate-800">
        <button
          onClick={() => void logout()}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-rose-600 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <LogOut className="size-5" />
          Sign out
        </button>
      </div>
    </>
  );
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex dark:border-slate-800 dark:bg-slate-900">
        {sidebar}
      </aside>
      {open && (
        <>
          <button
            className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
            aria-label="Close menu overlay"
            onClick={() => setOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-white shadow-xl lg:hidden dark:bg-slate-900">
            {sidebar}
          </aside>
        </>
      )}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6 dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center gap-2">
            <Button
              className="lg:hidden"
              variant="ghost"
              size="icon"
              onClick={() => setOpen(true)}
              aria-label="Open menu"
            >
              <Menu />
            </Button>
            <div className="hidden items-center gap-2 text-sm text-slate-500 sm:flex">
              <BookOpen className="size-4" /> Learning workspace
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            {user && (
              <Link
                href="/profile/"
                className="flex items-center gap-2 rounded-full p-1 pr-3 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Avatar name={user.fullName} className="size-8 text-xs" />
                <span className="hidden max-w-32 truncate text-sm font-semibold sm:block">
                  {user.firstName || user.username}
                </span>
              </Link>
            )}
          </div>
        </header>
        <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
