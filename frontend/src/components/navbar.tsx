"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Compass, LayoutDashboard, LogOut, Plus, User as UserIcon } from "lucide-react";
import { useAuth } from "@/components/auth-context";
import { Button } from "@/components/ui/button";

export function Navbar() {
  const { user, logout, loading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  return (
    <header className="no-print sticky top-0 z-40 border-b border-slate-200 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href={user ? "/dashboard" : "/"} className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
            <Compass className="h-5 w-5" />
          </div>
          <div>
            <span className="text-base font-bold tracking-tight text-slate-900">
              TripBuddy AI
            </span>
            <span className="ml-2 hidden rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700 sm:inline-block">
              SaaS Planner
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-3">
          {!loading && user ? (
            <>
              <Link href="/dashboard">
                <Button
                  variant={pathname === "/dashboard" ? "secondary" : "ghost"}
                  size="sm"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  <span className="hidden sm:inline">Dashboard</span>
                </Button>
              </Link>
              <Link href="/trips/new">
                <Button size="sm">
                  <Plus className="h-4 w-4" />
                  <span>New Trip</span>
                </Button>
              </Link>
              <div className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 md:flex">
                <UserIcon className="h-3.5 w-3.5 text-slate-500" />
                <span className="max-w-[140px] truncate font-medium">
                  {user.name}
                </span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Sign out</span>
              </Button>
            </>
          ) : !loading ? (
            <>
              <Link href="/login">
                <Button
                  variant={pathname === "/login" ? "secondary" : "ghost"}
                  size="sm"
                >
                  Sign in
                </Button>
              </Link>
              <Link href="/register">
                <Button size="sm">Get started</Button>
              </Link>
            </>
          ) : null}
        </nav>
      </div>
    </header>
  );
}
