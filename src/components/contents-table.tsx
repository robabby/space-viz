"use client";

import { useState } from "react";
import { ExternalLink, EyeOff, FolderOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatBytes, formatPercent } from "@/lib/format";
import type { FileNode } from "@/lib/types";

interface Props {
  data: FileNode;
  onNavigate: (node: FileNode) => void;
}

export function ContentsTable({ data, onNavigate }: Props) {
  const [error, setError] = useState<string | null>(null);
  if (!data.children?.length) return null;

  async function reveal(path: string) {
    setError(null);
    try {
      const response = await fetch("/api/reveal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path }),
      });
      if (!response.ok) {
        const result: { error?: string } = await response.json();
        setError(result.error ?? "Could not reveal this item in Finder.");
      }
    } catch {
      setError("Could not reach Space Viz to reveal this item.");
    }
  }

  return (
    <section
      className="mt-6 overflow-hidden rounded-xl border border-[var(--color-ridge)]
      bg-[var(--color-hull)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-border px-4 py-3 font-display text-xs text-muted-foreground">
        <h2 className="font-semibold uppercase tracking-wider">Contents</h2>
        <p>Percent of this folder</p>
      </div>
      {error && (
        <p role="alert" className="px-4 py-2 font-[var(--font-display)] text-xs text-[var(--color-rose)]">
          {error}
        </p>
      )}
      <ul className="divide-y divide-[var(--color-ridge)]">
        {data.children.map(child => {
          const canNavigate = Boolean(child.children?.length);
          const percent = data.size > 0 ? (child.size / data.size) * 100 : 0;
          const name = (
            <>
              {canNavigate ? (
                <FolderOpen size={14} className="shrink-0 text-[var(--color-teal-3)]" />
              ) : (
                <span className="mx-1 size-2 shrink-0 rounded-full bg-[var(--color-ridge)]" />
              )}
              <span className="min-w-0 truncate">{child.name}</span>
              {child.hidden && (
                <span
                  className="inline-flex shrink-0 items-center gap-1 rounded bg-[var(--color-ridge)]
                    px-1.5 py-0.5 text-[10px] text-[var(--color-dim)]"
                  title="Hidden in Finder"
                >
                  <EyeOff size={9} />
                  <span className="sr-only sm:not-sr-only">hidden</span>
                </span>
              )}
            </>
          );
          return (
            <li key={child.path} className="flex items-center gap-2 px-4 py-2.5 sm:gap-3">
              <div
                className="min-w-0 flex-1 font-[var(--font-display)] text-xs
                text-[var(--color-bright)]"
              >
                {canNavigate ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    title={child.name}
                    onClick={() => onNavigate(child)}
                    className="w-full justify-start gap-2 border-0 px-0 text-left font-normal text-foreground hover:bg-transparent hover:text-teal-4"
                  >
                    {name}
                  </Button>
                ) : (
                  <span className="flex items-center gap-2" title={child.name}>
                    {name}
                  </span>
                )}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={`Reveal ${child.name} in Finder`}
                title="Reveal in Finder"
                onClick={() => reveal(child.path)}
                className="hover:text-teal-4"
              >
                <ExternalLink />
              </Button>
              <div
                className="hidden h-1.5 w-32 overflow-hidden rounded-full
                bg-[var(--color-panel)] sm:block"
              >
                <div
                  className="h-full rounded-full bg-[var(--color-teal-3)]
                    motion-safe:transition-all"
                  style={{ width: `${Math.max(percent, 0.5)}%` }}
                />
              </div>
              <span
                className="shrink-0 text-right font-[var(--font-display)] text-xs tabular-nums
                text-[var(--color-dim)] sm:w-20"
              >
                {formatBytes(child.size)}
              </span>
              <span
                className="w-12 shrink-0 text-right font-[var(--font-display)] text-xs
                tabular-nums text-[var(--color-dim)] sm:w-14"
              >
                {formatPercent(child.size, data.size)}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
