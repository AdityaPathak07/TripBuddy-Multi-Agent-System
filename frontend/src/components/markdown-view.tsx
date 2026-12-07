import * as React from "react";

function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function MarkdownView({ content }: { content: string }) {
  if (!content.trim()) {
    return (
      <p className="text-sm italic text-slate-500">
        No details available for this section yet.
      </p>
    );
  }

  const lines = content.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let listBuffer: string[] = [];

  const flushList = (keyPrefix: string) => {
    if (listBuffer.length === 0) return;
    blocks.push(
      <ul key={keyPrefix} className="my-2 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
        {listBuffer.map((item, idx) => (
          <li key={idx} className="leading-relaxed">
            {renderInline(item)}
          </li>
        ))}
      </ul>,
    );
    listBuffer = [];
  };

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(`list-${index}`);
      return;
    }

    if (line.startsWith("### ")) {
      flushList(`list-${index}`);
      blocks.push(
        <h4 key={index} className="mt-4 mb-1.5 text-sm font-semibold text-slate-900">
          {renderInline(line.slice(4))}
        </h4>,
      );
      return;
    }

    if (line.startsWith("## ")) {
      flushList(`list-${index}`);
      blocks.push(
        <h3
          key={index}
          className="mt-5 mb-2 border-b border-slate-100 pb-1 text-base font-semibold text-slate-900"
        >
          {renderInline(line.slice(3))}
        </h3>,
      );
      return;
    }

    if (line.startsWith("# ")) {
      flushList(`list-${index}`);
      blocks.push(
        <h2 key={index} className="mt-5 mb-2 text-lg font-bold text-slate-900">
          {renderInline(line.slice(2))}
        </h2>,
      );
      return;
    }

    const bulletMatch = line.match(/^(?:[-*•]|\d+[.)])\s+(.+)$/);
    if (bulletMatch) {
      listBuffer.push(bulletMatch[1]);
      return;
    }

    flushList(`list-${index}`);
    blocks.push(
      <p key={index} className="my-2 text-sm leading-relaxed text-slate-700">
        {renderInline(line)}
      </p>,
    );
  });

  flushList("list-end");

  return <div className="space-y-1">{blocks}</div>;
}
