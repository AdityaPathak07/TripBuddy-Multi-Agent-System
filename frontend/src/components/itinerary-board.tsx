"use client";

import * as React from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckSquare,
  GripVertical,
  Plus,
  Save,
  Square,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { ItineraryItem } from "@/lib/types";
import { cn } from "@/lib/utils";

interface ItineraryBoardProps {
  items: ItineraryItem[];
  saving: boolean;
  onSave: (updatedItems: ItineraryItem[]) => Promise<void>;
}

const CATEGORY_COLORS: Record<string, string> = {
  flight: "bg-sky-50 text-sky-700 border-sky-200",
  hotel: "bg-violet-50 text-violet-700 border-violet-200",
  food: "bg-orange-50 text-orange-700 border-orange-200",
  transit: "bg-cyan-50 text-cyan-700 border-cyan-200",
  budget: "bg-emerald-50 text-emerald-700 border-emerald-200",
  activity: "bg-blue-50 text-blue-700 border-blue-200",
};

export function ItineraryBoard({ items, saving, onSave }: ItineraryBoardProps) {
  const [localItems, setLocalItems] = React.useState<ItineraryItem[]>(items);
  const [dirty, setDirty] = React.useState(false);
  const [draggedId, setDraggedId] = React.useState<string | null>(null);
  const [newTitle, setNewTitle] = React.useState("");
  const [newDay, setNewDay] = React.useState(1);

  React.useEffect(() => {
    setLocalItems(items);
    setDirty(false);
  }, [items]);

  const completedCount = localItems.filter((item) => item.completed).length;

  const updateItems = (next: ItineraryItem[]) => {
    const reindexed = next.map((item, idx) => ({ ...item, order_index: idx }));
    setLocalItems(reindexed);
    setDirty(true);
  };

  const toggleCompleted = (id: string) => {
    updateItems(
      localItems.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item,
      ),
    );
  };

  const moveItem = (id: string, direction: -1 | 1) => {
    const idx = localItems.findIndex((item) => item.id === id);
    const targetIdx = idx + direction;
    if (idx < 0 || targetIdx < 0 || targetIdx >= localItems.length) {
      return;
    }
    const copy = [...localItems];
    const [moved] = copy.splice(idx, 1);
    const targetItem = copy[targetIdx >= idx ? targetIdx - 1 : targetIdx];
    const updatedMoved = targetItem
      ? {
          ...moved,
          day_number: targetItem.day_number,
          day_title: targetItem.day_title,
        }
      : moved;
    copy.splice(targetIdx, 0, updatedMoved);
    updateItems(copy);
  };

  const handleDropOnItem = (targetId: string) => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      return;
    }
    const sourceIdx = localItems.findIndex((item) => item.id === draggedId);
    const targetIdx = localItems.findIndex((item) => item.id === targetId);
    if (sourceIdx < 0 || targetIdx < 0) {
      setDraggedId(null);
      return;
    }
    const copy = [...localItems];
    const targetItem = copy[targetIdx];
    const [moved] = copy.splice(sourceIdx, 1);
    copy.splice(targetIdx, 0, {
      ...moved,
      day_number: targetItem.day_number,
      day_title: targetItem.day_title,
    });
    setDraggedId(null);
    updateItems(copy);
  };

  const removeItem = (id: string) => {
    updateItems(localItems.filter((item) => item.id !== id));
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newTitle.trim();
    if (!cleaned) return;
    const dayNum = Math.max(1, Number(newDay) || 1);
    const existingDay = localItems.find((item) => item.day_number === dayNum);
    const nextItem: ItineraryItem = {
      id: `item-${Date.now().toString(36)}`,
      day_number: dayNum,
      day_title: existingDay?.day_title || `Day ${dayNum}`,
      title: cleaned,
      description: "",
      category: "activity",
      completed: false,
      order_index: localItems.length,
    };
    updateItems([...localItems, nextItem]);
    setNewTitle("");
  };

  const groupedDays = React.useMemo(() => {
    const map = new Map<number, { title: string; items: ItineraryItem[] }>();
    for (const item of localItems) {
      const existing = map.get(item.day_number);
      if (existing) {
        existing.items.push(item);
      } else {
        map.set(item.day_number, {
          title: item.day_title || `Day ${item.day_number}`,
          items: [item],
        });
      }
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [localItems]);

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Interactive Day-by-Day Itinerary</CardTitle>
            <p className="mt-1 text-sm text-slate-500">
              Check off completed activities, drag cards to reorder, or add your own stops.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant="secondary">
              {completedCount} / {localItems.length} completed
            </Badge>
            <Button
              size="sm"
              disabled={!dirty || saving}
              onClick={() => void onSave(localItems)}
            >
              <Save className="h-4 w-4" />
              {saving ? "Saving..." : dirty ? "Save Changes" : "Saved"}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAddItem} className="flex flex-col gap-2 sm:flex-row">
            <Input
              type="number"
              min={1}
              max={30}
              value={newDay}
              onChange={(e) => setNewDay(Number(e.target.value))}
              className="sm:w-24"
              aria-label="Day number"
            />
            <Input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Add an activity (e.g. Visit Senso-ji Temple at sunrise)..."
              className="flex-1"
            />
            <Button type="submit" variant="outline">
              <Plus className="h-4 w-4" />
              Add Activity
            </Button>
          </form>
        </CardContent>
      </Card>

      {groupedDays.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-slate-500">
            No structured day-by-day items were extracted yet. Add custom activities above or view the Full Plan tab.
          </CardContent>
        </Card>
      ) : (
        groupedDays.map(([dayNumber, group]) => (
          <Card key={dayNumber}>
            <CardHeader className="border-b border-slate-100 py-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">{group.title}</CardTitle>
                <span className="text-xs text-slate-500">
                  {group.items.length} item(s)
                </span>
              </div>
            </CardHeader>
            <CardContent className="divide-y divide-slate-100 p-0">
              {group.items.map((item) => (
                <div
                  key={item.id}
                  draggable
                  onDragStart={() => setDraggedId(item.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropOnItem(item.id)}
                  className={cn(
                    "flex items-start gap-3 px-4 py-3.5 transition-colors hover:bg-slate-50/80",
                    draggedId === item.id && "bg-blue-50/50 opacity-60",
                  )}
                >
                  <span
                    className="mt-1 cursor-grab text-slate-400 hover:text-slate-600"
                    title="Drag to reorder"
                  >
                    <GripVertical className="h-4 w-4" />
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleCompleted(item.id)}
                    className="mt-0.5 text-blue-600 hover:text-blue-700"
                    aria-label={
                      item.completed ? "Mark incomplete" : "Mark completed"
                    }
                  >
                    {item.completed ? (
                      <CheckSquare className="h-5 w-5" />
                    ) : (
                      <Square className="h-5 w-5 text-slate-400" />
                    )}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "text-sm font-medium text-slate-900",
                          item.completed && "text-slate-400 line-through",
                        )}
                      >
                        {item.title}
                      </span>
                      <span
                        className={cn(
                          "rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize",
                          CATEGORY_COLORS[item.category] ||
                            CATEGORY_COLORS.activity,
                        )}
                      >
                        {item.category}
                      </span>
                    </div>
                    {item.description ? (
                      <p
                        className={cn(
                          "mt-1 text-xs leading-relaxed text-slate-600",
                          item.completed && "text-slate-400 line-through",
                        )}
                      >
                        {item.description}
                      </p>
                    ) : null}
                  </div>
                  <div className="no-print flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => moveItem(item.id, -1)}
                      title="Move up"
                      aria-label="Move activity up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => moveItem(item.id, 1)}
                      title="Move down"
                      aria-label="Move activity down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeItem(item.id)}
                      title="Remove activity"
                      aria-label="Remove activity"
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}
