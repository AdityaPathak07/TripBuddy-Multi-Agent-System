"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import * as React from "react";
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  CloudSun,
  Edit3,
  Hotel,
  Loader2,
  MapPin,
  Plane,
  Printer,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Users,
  Wallet,
} from "lucide-react";
import { useAuth } from "@/components/auth-context";
import { ItineraryBoard } from "@/components/itinerary-board";
import { MarkdownView } from "@/components/markdown-view";
import { useToast } from "@/components/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, tripsApi } from "@/lib/api";
import type { ItineraryItem, TripDetail } from "@/lib/types";
import { cn, formatAgentOutput, formatRelativeDate } from "@/lib/utils";

type TabKey = "interactive" | "full" | "flights" | "hotels" | "weather" | "budget";

const AGENT_LABELS: Record<string, string> = {
  flight_agent: "Flight Agent",
  hotel_agent: "Hotel Agent",
  weather_agent: "Weather Agent",
  budget_agent: "Budget Agent",
  itinerary_agent: "Itinerary Agent",
};

export default function TripDetailPage() {
  const params = useParams<{ id: string }>();
  const tripId = params?.id;
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();

  const [trip, setTrip] = React.useState<TripDetail | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [activeTab, setActiveTab] = React.useState<TabKey>("interactive");
  const [editingTitle, setEditingTitle] = React.useState(false);
  const [titleInput, setTitleInput] = React.useState("");
  const [savingItems, setSavingItems] = React.useState(false);
  const [approvalFeedback, setApprovalFeedback] = React.useState("");
  const [submittingApproval, setSubmittingApproval] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);

  React.useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login");
    }
  }, [authLoading, user, router]);

  React.useEffect(() => {
    if (!user || !tripId) return;
    let active = true;
    async function fetchTrip() {
      try {
        const data = await tripsApi.get(tripId);
        if (active) {
          setTrip(data);
          setTitleInput(data.title);
        }
      } catch (err) {
        const msg =
          err instanceof ApiError ? err.message : "Failed to load trip.";
        showToast(msg, "error");
        if (active && err instanceof ApiError && err.status === 404) {
          router.replace("/dashboard");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void fetchTrip();
    return () => {
      active = false;
    };
  }, [user, tripId, showToast, router]);

  const handleRename = async () => {
    if (!trip || !titleInput.trim()) return;
    try {
      const updated = await tripsApi.update(trip.id, {
        title: titleInput.trim(),
      });
      setTrip(updated);
      setEditingTitle(false);
      showToast("Trip renamed.", "success");
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : "Failed to rename trip.";
      showToast(msg, "error");
    }
  };

  const handleSaveItems = async (updatedItems: ItineraryItem[]) => {
    if (!trip) return;
    setSavingItems(true);
    try {
      const updated = await tripsApi.update(trip.id, {
        itinerary_items: updatedItems,
      });
      setTrip(updated);
      showToast("Itinerary changes saved.", "success");
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : "Failed to save changes.";
      showToast(msg, "error");
    } finally {
      setSavingItems(false);
    }
  };

  const handleApproval = async (approved: boolean) => {
    if (!trip) return;
    if (!approved && !approvalFeedback.trim()) {
      showToast(
        "Please enter revision feedback before requesting changes.",
        "error",
      );
      return;
    }

    setSubmittingApproval(true);
    try {
      const updated = await tripsApi.approve(trip.id, {
        approved,
        feedback: approvalFeedback.trim(),
      });
      setTrip(updated);
      setApprovalFeedback("");
      showToast(
        approved
          ? "Draft approved and finalized!"
          : "Revisions applied to your final plan!",
        "success",
      );
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : "Failed to submit review.";
      showToast(msg, "error");
    } finally {
      setSubmittingApproval(false);
    }
  };

  const handleDelete = async () => {
    if (!trip) return;
    const confirmed = window.confirm(
      `Delete "${trip.title}"? This action cannot be undone.`,
    );
    if (!confirmed) return;

    setDeleting(true);
    try {
      await tripsApi.remove(trip.id);
      showToast("Trip deleted.", "success");
      router.push("/dashboard");
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : "Failed to delete trip.";
      showToast(msg, "error");
      setDeleting(false);
    }
  };

  if (authLoading || loading || !user) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!trip) {
    return null;
  }

  const result = trip.result_json || {};
  const fullMarkdown = formatAgentOutput(result.answer || result.itinerary);

  const tabs: Array<{ key: TabKey; label: string; icon: React.ReactNode }> = [
    {
      key: "interactive",
      label: "Day-by-Day Editor",
      icon: <CheckCircle2 className="h-4 w-4" />,
    },
    {
      key: "full",
      label: "Full AI Plan",
      icon: <MapPin className="h-4 w-4" />,
    },
    {
      key: "flights",
      label: "Flights",
      icon: <Plane className="h-4 w-4" />,
    },
    {
      key: "hotels",
      label: "Hotels",
      icon: <Hotel className="h-4 w-4" />,
    },
    {
      key: "weather",
      label: "Weather",
      icon: <CloudSun className="h-4 w-4" />,
    },
    {
      key: "budget",
      label: "Budget",
      icon: <Wallet className="h-4 w-4" />,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link href="/dashboard">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </Button>
        </Link>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
          >
            <Printer className="h-4 w-4" />
            Print / PDF
          </Button>
          <Button
            variant="destructive"
            size="sm"
            disabled={deleting}
            onClick={() => void handleDelete()}
          >
            {deleting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}
            Delete Trip
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex-1">
              {editingTitle ? (
                <div className="flex max-w-md items-center gap-2">
                  <Input
                    value={titleInput}
                    onChange={(e) => setTitleInput(e.target.value)}
                  />
                  <Button size="sm" onClick={() => void handleRename()}>
                    <Check className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <h1 className="text-2xl font-bold text-slate-900">
                    {trip.title}
                  </h1>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="no-print h-7 w-7"
                    onClick={() => setEditingTitle(true)}
                    aria-label="Rename trip"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              )}
              <p className="mt-1 text-sm text-slate-500">
                Last updated {formatRelativeDate(trip.updated_at)}
              </p>
            </div>
            <Badge variant={trip.requires_approval ? "warning" : "success"}>
              {trip.requires_approval ? "Draft awaiting HITL approval" : trip.status}
            </Badge>
          </div>

          <div className="flex flex-wrap gap-4 pt-1 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-blue-600" />
              {trip.origin ? `${trip.origin} → ` : ""}
              {trip.destination}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              {trip.start_date || trip.end_date
                ? `${trip.start_date || "Flexible"} → ${
                    trip.end_date || "Flexible"
                  }`
                : "Flexible dates"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-slate-400" />
              {trip.travelers} traveler(s)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Wallet className="h-3.5 w-3.5 text-slate-400" />
              {trip.budget || "Moderate budget"}
            </span>
          </div>
        </CardHeader>

        {result.selected_agents && result.selected_agents.length > 0 ? (
          <CardContent className="border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" />
                Guardrail passed
              </span>
              {result.selected_agents.map((agent) => (
                <Badge key={agent} variant="secondary">
                  {AGENT_LABELS[agent] || agent}
                </Badge>
              ))}
            </div>
            {result.supervisor_reasoning ? (
              <p className="mt-2 text-xs text-slate-500">
                {result.supervisor_reasoning}
              </p>
            ) : null}
          </CardContent>
        ) : null}
      </Card>

      {trip.requires_approval ? (
        <Card className="no-print border-amber-300 bg-amber-50/70">
          <CardHeader>
            <CardTitle className="text-base text-amber-950">
              Human-in-the-Loop Draft Review
            </CardTitle>
            <CardDescription className="text-amber-900/80">
              {result.approval_request ||
                "Review the draft itinerary below. Approve it to generate your polished final plan, or request revisions with feedback."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Textarea
              value={approvalFeedback}
              onChange={(e) => setApprovalFeedback(e.target.value)}
              placeholder="Optional feedback for revision (e.g. Swap Day 2 for a relaxed museum morning and lower hotel costs)..."
              className="bg-white"
              disabled={submittingApproval}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={submittingApproval}
                onClick={() => void handleApproval(true)}
              >
                {submittingApproval ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                Approve & Finalize Plan
              </Button>
              <Button
                variant="outline"
                disabled={submittingApproval}
                onClick={() => void handleApproval(false)}
              >
                <RefreshCw className="h-4 w-4" />
                Revise With Feedback
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <div className="no-print flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors cursor-pointer",
              activeTab === tab.key
                ? "bg-blue-600 text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
            )}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {activeTab === "interactive" ? (
        <ItineraryBoard
          items={trip.itinerary_items}
          saving={savingItems}
          onSave={handleSaveItems}
        />
      ) : null}

      {activeTab === "full" ? (
        <Card>
          <CardHeader>
            <CardTitle>Complete Travel Plan</CardTitle>
          </CardHeader>
          <CardContent>
            <MarkdownView content={fullMarkdown} />
          </CardContent>
        </Card>
      ) : null}

      {activeTab === "flights" ? (
        <Card>
          <CardHeader>
            <CardTitle>Flight Research</CardTitle>
          </CardHeader>
          <CardContent>
            <MarkdownView content={formatAgentOutput(result.flight_results)} />
          </CardContent>
        </Card>
      ) : null}

      {activeTab === "hotels" ? (
        <Card>
          <CardHeader>
            <CardTitle>Hotel Suggestions</CardTitle>
          </CardHeader>
          <CardContent>
            <MarkdownView content={formatAgentOutput(result.hotel_results)} />
          </CardContent>
        </Card>
      ) : null}

      {activeTab === "weather" ? (
        <Card>
          <CardHeader>
            <CardTitle>Weather & Seasonal Guidance</CardTitle>
          </CardHeader>
          <CardContent>
            <MarkdownView content={formatAgentOutput(result.weather_results)} />
          </CardContent>
        </Card>
      ) : null}

      {activeTab === "budget" ? (
        <Card>
          <CardHeader>
            <CardTitle>Budget Feasibility Analysis</CardTitle>
          </CardHeader>
          <CardContent>
            <MarkdownView content={formatAgentOutput(result.budget_results)} />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
