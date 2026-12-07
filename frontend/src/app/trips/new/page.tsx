"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { ArrowLeft, Loader2, Sparkles } from "lucide-react";
import { useAuth } from "@/components/auth-context";
import { useToast } from "@/components/toast";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, tripsApi } from "@/lib/api";
import { validateTripForm } from "@/lib/validation";

const PRESETS = [
  {
    label: "Japan 7 Days",
    title: "7-Day Japan Adventure",
    destination: "Tokyo & Kyoto, Japan",
    origin: "Mumbai, India",
    budget: "200000 INR",
    travelers: 2,
    preferences:
      "Include flights, boutique hotels, cultural temples, food spots, and JR Pass tips.",
  },
  {
    label: "Dubai 5 Days",
    title: "5-Day Dubai Getaway",
    destination: "Dubai, UAE",
    origin: "Dhaka, Bangladesh",
    budget: "1800 USD",
    travelers: 2,
    preferences:
      "Flights, central hotels, desert safari, Burj Khalifa, and family sightseeing.",
  },
  {
    label: "Thailand 7 Days",
    title: "Thailand Island & City Escape",
    destination: "Bangkok & Phuket, Thailand",
    origin: "New Delhi, India",
    budget: "1200 USD",
    travelers: 1,
    preferences:
      "Budget-friendly hotels, street food, island hopping, and local transit tips.",
  },
];

export default function NewTripPage() {
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();

  const [title, setTitle] = React.useState("");
  const [destination, setDestination] = React.useState("");
  const [origin, setOrigin] = React.useState("");
  const [startDate, setStartDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");
  const [travelers, setTravelers] = React.useState(1);
  const [budget, setBudget] = React.useState("");
  const [preferences, setPreferences] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login");
    }
  }, [authLoading, user, router]);

  const applyPreset = (preset: (typeof PRESETS)[number]) => {
    setTitle(preset.title);
    setDestination(preset.destination);
    setOrigin(preset.origin);
    setBudget(preset.budget);
    setTravelers(preset.travelers);
    setPreferences(preset.preferences);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const validationError = validateTripForm({
      destination,
      start_date: startDate,
      end_date: endDate,
      travelers,
      budget,
    });
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      const created = await tripsApi.create({
        title: title.trim() || undefined,
        destination: destination.trim(),
        origin: origin.trim(),
        start_date: startDate,
        end_date: endDate,
        travelers,
        budget: budget.trim(),
        preferences: preferences.trim(),
      });
      showToast("Draft itinerary generated and saved!", "success");
      router.push(`/trip/${created.id}`);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Failed to generate travel plan. Please try again.";
      setError(msg);
      showToast(msg, "error");
      setSubmitting(false);
    }
  };

  if (authLoading || !user) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/dashboard">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Plan a New Trip</CardTitle>
          <CardDescription>
            Enter your destination, dates, travelers, and budget. Our supervisor, flight, hotel, weather, budget, and itinerary agents will research and build a draft for your review.
          </CardDescription>
          <div className="flex flex-wrap gap-2 pt-2">
            {PRESETS.map((preset) => (
              <Button
                key={preset.label}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => applyPreset(preset)}
                disabled={submitting}
              >
                {preset.label}
              </Button>
            ))}
          </div>
        </CardHeader>

        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            {error ? (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="destination">Destination *</Label>
                <Input
                  id="destination"
                  placeholder="e.g. Tokyo, Japan"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  disabled={submitting}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="origin">Departure City (Origin)</Label>
                <Input
                  id="origin"
                  placeholder="e.g. Mumbai, India"
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value)}
                  disabled={submitting}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="startDate">Start Date</Label>
                <Input
                  id="startDate"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  disabled={submitting}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="endDate">End Date</Label>
                <Input
                  id="endDate"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  disabled={submitting}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="travelers">Travelers *</Label>
                <Input
                  id="travelers"
                  type="number"
                  min={1}
                  max={50}
                  value={travelers}
                  onChange={(e) => setTravelers(Number(e.target.value))}
                  disabled={submitting}
                  required
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="budget">Estimated Budget</Label>
                <Input
                  id="budget"
                  placeholder="e.g. $2500 or 2 lakhs INR"
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  disabled={submitting}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="title">Trip Title (Optional)</Label>
                <Input
                  id="title"
                  placeholder="Defaults to '<Destination> Trip'"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={submitting}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="preferences">Preferences & Notes</Label>
              <Textarea
                id="preferences"
                placeholder="Mention preferred travel pace, accommodation style, food interests, or sightseeing priorities..."
                value={preferences}
                onChange={(e) => setPreferences(e.target.value)}
                disabled={submitting}
              />
            </div>

            {submitting ? (
              <div className="flex items-center gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
                <Loader2 className="h-5 w-5 shrink-0 animate-spin text-blue-600" />
                <div>
                  <p className="font-medium">Planning your trip...</p>
                  <p className="text-xs text-blue-700">
                    The supervisor and specialist agents are checking flights, hotels, weather, and budget. This can take 15–45 seconds.
                  </p>
                </div>
              </div>
            ) : null}
          </CardContent>
          <CardFooter className="justify-end gap-3 border-t border-slate-100 pt-5">
            <Link href="/dashboard">
              <Button type="button" variant="outline" disabled={submitting}>
                Cancel
              </Button>
            </Link>
            <Button type="submit" size="lg" disabled={submitting}>
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {submitting ? "Planning your trip..." : "Generate Trip Plan"}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
