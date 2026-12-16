"use client";

import Link from "next/link";
import { LayoutDashboard, LoaderCircle, LogOut, Menu } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Brand } from "@/components/ui/brand";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { useAuth } from "@/hooks/use-auth";

export function PublicHeader() {
  const { isAuthenticated, isLoading, logout, user } = useAuth();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const signOut = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <header className="border-b border-slate-200/70 bg-white/80 backdrop-blur dark:border-slate-800 dark:bg-slate-950/80">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Brand />
        <nav
          className="hidden items-center gap-2 sm:flex"
          aria-label="Main navigation"
        >
          <ThemeToggle />
          {isLoading ? (
            <div
              className="flex h-10 min-w-48 items-center justify-end gap-2 text-sm text-slate-500"
              role="status"
            >
              <LoaderCircle
                className="size-4 animate-spin"
                aria-hidden="true"
              />
              <span>Restoring session</span>
            </div>
          ) : isAuthenticated && user ? (
            <>
              <Link
                href="/profile/"
                className="flex max-w-44 items-center gap-2 rounded-full p-1 pr-3 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="View your account"
              >
                <Avatar name={user.fullName} className="size-8 text-xs" />
                <span className="truncate text-sm font-semibold">
                  {user.firstName || user.username}
                </span>
              </Link>
              <Button asChild size="sm">
                <Link href="/dashboard/">
                  <LayoutDashboard className="size-4" aria-hidden="true" />
                  Dashboard
                </Link>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={isLoggingOut}
                onClick={() => void signOut()}
              >
                {isLoggingOut ? (
                  <LoaderCircle className="size-4 animate-spin" />
                ) : (
                  <LogOut className="size-4" />
                )}
                Sign out
              </Button>
            </>
          ) : (
            <>
              <Button asChild variant="ghost">
                <Link href="/login/">Sign in</Link>
              </Button>
              <Button asChild>
                <Link href="/register/">Create an account</Link>
              </Button>
            </>
          )}
        </nav>
        <div className="flex items-center sm:hidden">
          <ThemeToggle />
          {isLoading ? (
            <span
              className="flex size-10 items-center justify-center text-slate-500"
              role="status"
              aria-label="Restoring session"
            >
              <LoaderCircle className="size-5 animate-spin" />
            </span>
          ) : isAuthenticated && user ? (
            <>
              <Link
                href="/profile/"
                className="rounded-full p-1"
                aria-label="View your account"
              >
                <Avatar name={user.fullName} className="size-8 text-xs" />
              </Link>
              <Button
                variant="ghost"
                size="icon"
                disabled={isLoggingOut}
                onClick={() => void signOut()}
                aria-label="Sign out"
              >
                {isLoggingOut ? (
                  <LoaderCircle className="size-5 animate-spin" />
                ) : (
                  <LogOut className="size-5" />
                )}
              </Button>
            </>
          ) : (
            <Button asChild variant="ghost" size="icon">
              <Link href="/login/" aria-label="Open sign in">
                <Menu className="size-5" />
              </Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
