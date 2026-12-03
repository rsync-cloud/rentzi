"use client";

import { useState } from "react";

export function ServiceNotesCell({ notes }: { notes: string | null }) {
  const [expanded, setExpanded] = useState(false);

  if (!notes || !notes.trim()) {
    return <span className="text-xs text-stone">&mdash;</span>;
  }

  const lines = notes.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const hasManyChars = notes.length > 120;
  const isCollapsible = lines.length > 2 || hasManyChars;

  const urlMatches = Array.from(
    new Set(notes.match(/(?:https?:\/\/[^\s,]+|\/uploads\/damage\/[^\s,]+)/g) ?? []),
  );

  return (
    <div className="max-w-md space-y-1 text-xs text-stone">
      <p className={`whitespace-pre-line break-words ${!expanded && isCollapsible ? "line-clamp-2" : ""}`}>
        {notes}
      </p>
      {expanded && urlMatches.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {urlMatches.map((u, i) => (
            <a
              key={`${u}-${i}`}
              href={u}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-fog bg-bone px-2.5 py-0.5 text-[11px] font-medium text-rust hover:border-rust hover:underline"
            >
              Photo {i + 1} &#8599;
            </a>
          ))}
        </div>
      )}
      {isCollapsible && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="text-[11px] font-semibold text-rust hover:underline"
        >
          {expanded ? "Show less" : "Show more"}
        </button>
      )}
    </div>
  );
}
