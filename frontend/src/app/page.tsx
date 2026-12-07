"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  Plane,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/components/auth-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const HIGHLIGHTS = [
  {
    icon: Plane,
    title: "Multi-Agent Research",
    description:
      "Supervisor orchestrates flight, hotel, weather, budget, and itinerary specialists via MCP.",
  },
  {
    icon: ShieldCheck,
    title: "Human-in-the-Loop Control",
    description:
      "Review every draft itinerary, request revisions with feedback, and approve when ready.",
  },
  {
    icon: CheckCircle2,
    title: "Interactive Trip Workspace",
    description:
      "Save every trip to your private account, check off activities, and reorder days.",
  },
];

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  React.useEffect(() => {
    if (!loading && user) {
      router.replace("/dashboard");
    }
  }, [loading, user, router]);

  return (
    <div className="space-y-12 py-6">
      <section className="relative overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-blue-600 via-indigo-600 to-slate-900 px-6 py-14 text-white shadow-lg sm:px-12">
        <div className="max-w-2xl space-y-5">
          <Badge className="border-white/20 bg-white/10 text-white">
            <Sparkles className="mr-1.5 h-3.5 w-3.5" />
            LangGraph + MCP Travel SaaS
          </Badge>
          <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
            Plan smarter trips with your personal AI travel team.
          </h1>
          <p className="text-base leading-relaxed text-blue-100 sm:text-lg">
            TripBuddy AI combines real-time flights, hotels, forecasts, and budget checks into an interactive itinerary you own, review, and refine.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/register">
              <Button
                size="lg"
                className="bg-white text-slate-900 hover:bg-blue-50"
              >
                Create Free Account
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/login">
              <Button
                size="lg"
                variant="outline"
                className="border-white/30 bg-white/10 text-white hover:bg-white/20"
              >
                Sign In
              </Button>
            </Link>
          </div>
        </div>
        <Compass className="pointer-events-none absolute -right-10 -bottom-10 h-64 w-64 text-white/10" />
      </section>

      <section className="grid gap-5 md:grid-cols-3">
        {HIGHLIGHTS.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.title}>
              <CardContent className="space-y-3 pt-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="text-base font-semibold text-slate-900">
                  {item.title}
                </h2>
                <p className="text-sm leading-relaxed text-slate-600">
                  {item.description}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </section>
    </div>
  );
}
