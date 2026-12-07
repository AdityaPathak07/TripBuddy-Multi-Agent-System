"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import {
  Calendar,
  ExternalLink,
  Loader2,
  MapPin,
  Plus,
  Search,
  Trash2,
  Users,
  Wallet,
} from "lucide-react";
import { useAuth } from "@/components/auth-context";
import { useToast } from "@/components/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ApiError, tripsApi } from "@/lib/api";
import type { TripSummary } from "@/lib/types";
import { formatRelativeDate } from "@/lib/utils";

function statusBadgeVariant(status: string, requiresApproval: boolean) {
  if (requiresApproval || status === "draft") return "warning";
  if (status === "approved" || status === "revised") return "success";
  return "secondary";
}

export default function DashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();

  const [trips, setTrips] = React.useState<TripSummary[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login");
    }
  }, [authLoading, user, router]);

  React.useEffect(() => {
    if (!user) return;
    let active = true;
    async function loadTrips() {
      try {
        const data = await tripsApi.list();
        if (active) setTrips(data);
      } catch (err) {
        const msg =
          err instanceof ApiError ? err.message : "Failed to load saved trips.";
        showToast(msg, "error");
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadTrips();
    return () => {
      active = false;
    };
  }, [user, showToast]);

  const handleDelete = async (trip: TripSummary) => {
    const confirmed = window.confirm(
      `Delete "${trip.title}"? This action cannot be undone.`,
    );
    if (!confirmed) return;

    setDeletingId(trip.id);
    try {
      await tripsApi.remove(trip.id);
      setTrips((prev) => prev.filter((t) => t.id !== trip.id));
      showToast(`Deleted "${trip.title}".`, "success");
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : "Failed to delete trip.";
      showToast(msg, "error");
    } finally {
      setDeletingId(null);
    }
  };

  const filteredTrips = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return trips;
    return trips.filter(
      (trip) =>
        trip.title.toLowerCase().includes(q) ||
        trip.destination.toLowerCase().includes(q) ||
        trip.budget.toLowerCase().includes(q),
    );
  }, [trips, search]);

  const draftCount = trips.filter((t) => t.requires_approval).length;
  const approvedCount = trips.length - draftCount;

  if (authLoading || !user) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Welcome back, {user.name}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage your saved AI itineraries, review drafts, and launch new trips.
          </p>
        </div>
        <Link href="/trips/new">
          <Button size="lg">
            <Plus className="h-4 w-4" />
            New Trip
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Saved Trips
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {trips.length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Awaiting HITL Review
            </p>
            <p className="mt-1 text-2xl font-bold text-amber-600">
              {draftCount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Finalized Plans
            </p>
            <p className="mt-1 text-2xl font-bold text-emerald-600">
              {approvedCount}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search trips by title, destination, or budget..."
          className="pl-9"
        />
      </div>

      {loading ? (
        <div className="flex min-h-[220px] items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white">
          <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
        </div>
      ) : filteredTrips.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <MapPin className="h-10 w-10 text-slate-300" />
            <h2 className="mt-4 text-lg font-semibold text-slate-900">
              {trips.length === 0
                ? "No trips planned yet"
                : "No trips match your search"}
            </h2>
            <p className="mt-1 max-w-sm text-sm text-slate-500">
              {trips.length === 0
                ? "Start a new multi-agent planning session to generate flights, hotels, weather, budget, and a day-by-day schedule."
                : "Try clearing your search filter to see all saved trips."}
            </p>
            {trips.length === 0 ? (
              <Link href="/trips/new" className="mt-5">
                <Button>
                  <Plus className="h-4 w-4" />
                  Plan Your First Trip
                </Button>
              </Link>
            ) : null}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredTrips.map((trip) => (
            <Card key={trip.id} className="flex flex-col justify-between">
              <CardHeader className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="line-clamp-1 text-base">
                    {trip.title}
                  </CardTitle>
                  <Badge
                    variant={statusBadgeVariant(
                      trip.status,
                      trip.requires_approval,
                    )}
                  >
                    {trip.requires_approval ? "Draft Review" : trip.status}
                  </Badge>
                </div>
                <CardDescription className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-blue-600" />
                  <span className="truncate">{trip.destination}</span>
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-2 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  <span>
                    {trip.start_date || trip.end_date
                      ? `${trip.start_date || "Flexible"} → ${
                          trip.end_date || "Flexible"
                        }`
                      : "Flexible dates"}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Wallet className="h-3.5 w-3.5 text-slate-400" />
                  <span>{trip.budget || "Moderate budget"}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Users className="h-3.5 w-3.5 text-slate-400" />
                  <span>{trip.travelers} traveler(s)</span>
                </div>
                {trip.item_count > 0 ? (
                  <p className="pt-1 text-[11px] font-medium text-slate-500">
                    Checklist: {trip.completed_count}/{trip.item_count} items done
                  </p>
                ) : null}
                <p className="text-[11px] text-slate-400">
                  Updated {formatRelativeDate(trip.updated_at)}
                </p>
              </CardContent>

              <CardFooter className="gap-2 border-t border-slate-100 pt-4">
                <Link href={`/trip/${trip.id}`} className="flex-1">
                  <Button variant="outline" size="sm" className="w-full">
                    <ExternalLink className="h-3.5 w-3.5" />
                    View / Edit
                  </Button>
                </Link>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={deletingId === trip.id}
                  onClick={() => void handleDelete(trip)}
                  className="text-red-600 hover:bg-red-50 hover:text-red-700"
                  aria-label={`Delete ${trip.title}`}
                >
                  {deletingId === trip.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
