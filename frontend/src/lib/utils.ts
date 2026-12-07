import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRelativeDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return isoDate;
  }
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatSearchDict(obj: Record<string, unknown>): string {
  const sections: string[] = [];
  if (typeof obj.answer === "string" && obj.answer.trim()) {
    sections.push(obj.answer.trim());
  }

  if (Array.isArray(obj.results)) {
    for (const item of obj.results) {
      if (!item || typeof item !== "object") {
        const text = String(item ?? "").trim();
        if (text) sections.push(`- ${text}`);
        continue;
      }

      const record = item as Record<string, unknown>;
      const title = String(
        record.title || record.name || "Suggested Option",
      ).trim();
      const snippet = String(record.content || record.snippet || "").trim();
      const url = String(record.url || "").trim();

      const lines = [`### ${title}`];
      if (snippet) lines.push(snippet);
      if (url) lines.push(`Source: ${url}`);
      sections.push(lines.join("\n"));
    }
  }

  if (sections.length > 0) {
    return sections.join("\n\n");
  }

  if (typeof obj.text === "string") {
    return formatAgentOutput(obj.text);
  }

  try {
    return JSON.stringify(obj, null, 2);
  } catch {
    return "";
  }
}

export function formatAgentOutput(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) {
      return "";
    }
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      try {
        const parsed: unknown = JSON.parse(trimmed);
        if (parsed && typeof parsed === "object") {
          return formatAgentOutput(parsed);
        }
      } catch {
        // Keep original plain text if not valid JSON
      }
    }
    return value;
  }

  if (Array.isArray(value)) {
    return value
      .map((item) => formatAgentOutput(item))
      .filter((part) => part.trim().length > 0)
      .join("\n\n");
  }

  if (typeof value === "object") {
    return formatSearchDict(value as Record<string, unknown>);
  }

  return String(value);
}
