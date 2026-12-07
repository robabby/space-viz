"use client";

import { useRef, useState } from "react";
import { Check, ChevronUp, Folder, FolderOpen, FolderSearch, Home, Loader2, X } from "lucide-react";
import type { BrowseResult } from "@/lib/types";

interface Props {
  disabled: boolean;
  onSelect: (path: string) => void;
}

export function FolderBrowser({ disabled, onSelect }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pending = useRef<AbortController | null>(null);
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

  function open() {
    if (!dialog.current || dialog.current.open) return;
    setBrowseData(null);
    dialog.current.showModal();
    void browse("~");
  }

  function handleClose() {
    if (dialog.current?.open) return;
    pending.current?.abort();
    pending.current = null;
    setLoading(false);
  }

  function selectFolder() {
    if (!browseData || loading || error) return;
    onSelect(browseData.current);
    dialog.current?.close();
  }

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label="Browse folders"
        title="Browse folders"
        disabled={disabled}
        onClick={open}
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5
          text-[var(--color-dim)] transition-colors hover:bg-[var(--color-ridge)]
          hover:text-[var(--color-teal-4)] disabled:opacity-50"
      >
        <FolderSearch size={16} />
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="folder-browser-title"
        onClose={handleClose}
        onPointerDown={event => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        className="fixed inset-0 m-auto max-h-[90dvh] w-11/12 max-w-lg overflow-y-auto
          rounded-xl border border-[var(--color-ridge)] bg-[var(--color-hull)]
          text-[var(--color-bright)] backdrop:bg-black/60"
      >
        <div className="flex items-center gap-3 border-b border-[var(--color-ridge)] px-4 py-3">
          <FolderOpen size={16} className="text-[var(--color-teal-4)]" />
          <h2
            id="folder-browser-title"
            className="flex-1 font-[var(--font-display)] text-sm font-semibold text-[var(--color-white)]"
          >
            Browse Folders
          </h2>
          <button
            type="button"
            aria-label="Close folder picker"
            onClick={() => dialog.current?.close()}
            className="rounded p-1 text-[var(--color-dim)] transition-colors
              hover:bg-[var(--color-ridge)] hover:text-[var(--color-bright)]"
          >
            <X size={16} />
          </button>
        </div>

        <div
          className="flex items-center gap-2 border-b border-[var(--color-ridge)]
            bg-[var(--color-panel)] px-4 py-2"
        >
          <span className="flex-1 truncate font-[var(--font-display)] text-xs text-[var(--color-dim)]">
            {browseData?.current ?? "~"}
          </span>
          {loading && (
            <span role="status">
              <span className="sr-only">Loading folders</span>
              <Loader2 size={12} className="motion-safe:animate-spin text-[var(--color-teal-4)]" />
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 border-b border-[var(--color-ridge)] px-4 py-2">
          <button
            type="button"
            onClick={() => browse("~")}
            className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-[var(--font-display)]
              text-xs text-[var(--color-dim)] transition-colors hover:bg-[var(--color-ridge)]"
          >
            <Home size={12} />
            Home
          </button>
          <button
            type="button"
            onClick={() => browse("/")}
            className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-[var(--font-display)]
              text-xs text-[var(--color-dim)] transition-colors hover:bg-[var(--color-ridge)]"
          >
            Root
          </button>
          {browseData && browseData.parent !== browseData.current && (
            <button
              type="button"
              onClick={() => browse(browseData.parent)}
              className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-[var(--font-display)]
                text-xs text-[var(--color-dim)] transition-colors hover:bg-[var(--color-ridge)]"
            >
              <ChevronUp size={12} />
              Up
            </button>
          )}
        </div>

        {error && (
          <p role="alert" className="px-4 py-3 font-[var(--font-display)] text-xs text-[var(--color-rose)]">
            {error}
          </p>
        )}
        <div className="max-h-80 overflow-y-auto" aria-busy={loading}>
          {browseData?.entries.length === 0 && !loading && !error && (
            <p className="px-4 py-8 text-center font-[var(--font-display)] text-xs text-[var(--color-dim)]">
              No subdirectories
            </p>
          )}
          {browseData?.entries.map(entry => (
            <button
              type="button"
              key={entry.path}
              onClick={() => browse(entry.path)}
              className="flex w-full items-center gap-3 px-4 py-2 text-left transition-colors
                hover:bg-[var(--color-panel)] focus-visible:outline-offset-[-2px]"
            >
              <Folder
                size={14}
                className={
                  entry.name.startsWith(".")
                    ? "shrink-0 text-[var(--color-dim)]"
                    : "shrink-0 text-[var(--color-teal-3)]"
                }
              />
              <span className="truncate font-[var(--font-display)] text-xs">{entry.name}</span>
            </button>
          ))}
        </div>

        <div
          className="flex items-center justify-end gap-3 border-t border-[var(--color-ridge)]
            bg-[var(--color-panel)] px-4 py-3"
        >
          <span className="mr-auto hidden truncate font-[var(--font-display)] text-xs text-[var(--color-dim)] sm:block">
            Select current folder or navigate deeper
          </span>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            className="rounded-md border border-[var(--color-ridge)] px-3 py-1.5
              font-[var(--font-display)] text-xs font-medium text-[var(--color-dim)]
              transition-colors hover:bg-[var(--color-ridge)] hover:text-[var(--color-bright)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={selectFolder}
            disabled={loading || !browseData || Boolean(error)}
            className="flex items-center gap-1.5 rounded-md bg-[var(--color-teal-3)] px-3 py-1.5
              font-[var(--font-display)] text-xs font-semibold text-[var(--color-void)]
              transition-colors hover:bg-[var(--color-teal-4)] disabled:opacity-50"
          >
            <Check size={12} />
            Select
          </button>
        </div>
      </dialog>
    </>
  );
}
