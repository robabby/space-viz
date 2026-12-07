"use client";

import { useRef, useState } from "react";
import { Check, ChevronUp, Folder, FolderOpen, FolderSearch, Home, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { BrowseResult } from "@/lib/types";

interface Props {
  disabled: boolean;
  onSelect: (path: string) => void;
}

export function FolderBrowser({ disabled, onSelect }: Props) {
  const folderList = useRef<HTMLDivElement>(null);
  const pending = useRef<AbortController | null>(null);
  const [open, setOpen] = useState(false);
  const [browseData, setBrowseData] = useState<BrowseResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function browse(path: string) {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({ path });
      const response = await fetch(`/api/browse?${params}`, { signal: controller.signal });
      const data: BrowseResult | { error: string } = await response.json();
      if (controller.signal.aborted) return;

      if ("error" in data) {
        setError(data.error);
      } else {
        setBrowseData(data);
      }
    } catch {
      if (!controller.signal.aborted) setError("Could not read this folder. Try again.");
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setLoading(false);
      }
    }
  }

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setBrowseData(null);
      void browse("~");
    } else {
      pending.current?.abort();
      pending.current = null;
      setLoading(false);
    }
  }

  function selectFolder() {
    if (!browseData || loading || error) return;
    onSelect(browseData.current);
    handleOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Browse folders"
          title="Browse folders"
          disabled={disabled}
          className="absolute top-1/2 right-1.5 -translate-y-1/2 hover:text-teal-4"
        >
          <FolderSearch />
        </Button>
      </DialogTrigger>

      <DialogContent className="flex flex-col">
        <DialogHeader className="shrink-0 border-b border-border px-4 py-2.5">
          <FolderOpen className="size-4 shrink-0 text-teal-4" />
          <DialogTitle className="flex-1">Browse Folders</DialogTitle>
          <DialogClose asChild>
            <Button type="button" variant="ghost" size="icon-xs" aria-label="Close folder picker">
              <X className="size-4" />
            </Button>
          </DialogClose>
        </DialogHeader>

        <div className="flex shrink-0 items-center gap-2 border-b border-border bg-muted px-4 py-2">
          <span className="flex-1 truncate font-display text-xs text-muted-foreground">
            {browseData?.current ?? "~"}
          </span>
          {loading && (
            <span role="status">
              <span className="sr-only">Loading folders</span>
              <Loader2 className="size-3 text-teal-4 motion-safe:animate-spin" />
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1 border-b border-border px-4 py-1.5">
          <Button type="button" variant="ghost" size="sm" onClick={() => browse("~")}>
            <Home />
            Home
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => browse("/")}>
            Root
          </Button>
          {browseData && browseData.parent !== browseData.current && (
            <Button type="button" variant="ghost" size="sm" onClick={() => browse(browseData.parent)}>
              <ChevronUp />
              Up
            </Button>
          )}
        </div>

        {error && (
          <p role="alert" className="px-4 py-3 font-display text-xs text-destructive">
            {error}
          </p>
        )}
        <div
          ref={folderList}
          role="group"
          aria-label="Folders"
          aria-busy={loading}
          tabIndex={-1}
          className="max-h-80 min-h-0 overflow-y-auto focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
        >
          {browseData?.entries.length === 0 && !loading && !error && (
            <p className="px-4 py-8 text-center font-display text-xs text-muted-foreground">No subdirectories</p>
          )}
          {browseData?.entries.map(entry => (
            <Button
              type="button"
              key={entry.path}
              variant="ghost"
              size="sm"
              onClick={() => {
                // Keep keyboard focus in the list when the selected row is replaced.
                folderList.current?.focus({ preventScroll: true });
                void browse(entry.path);
              }}
              className="w-full justify-start gap-3 rounded-none border-0 px-4 text-left font-normal text-foreground hover:bg-muted focus-visible:outline-offset-[-2px]"
            >
              <Folder
                className={entry.name.startsWith(".") ? "size-3.5 text-muted-foreground" : "size-3.5 text-teal-3"}
              />
              <span className="truncate">{entry.name}</span>
            </Button>
          ))}
        </div>

        <DialogFooter className="shrink-0 border-t border-border bg-muted px-4 py-3">
          <DialogDescription className="mr-auto hidden truncate sm:block">
            Select current folder or navigate deeper
          </DialogDescription>
          <DialogClose asChild>
            <Button type="button" variant="outline" size="sm">
              Cancel
            </Button>
          </DialogClose>
          <Button type="button" size="sm" onClick={selectFolder} disabled={loading || !browseData || Boolean(error)}>
            <Check />
            Select
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
