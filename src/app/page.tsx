"use client";

import { useCallback, useRef, useState } from "react";
import { ChevronRight, Clock, Disc3, Files, HardDrive, LayoutGrid, Loader2, Search } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { ContentsTable } from "@/components/contents-table";
import { FolderBrowser } from "@/components/folder-browser";
import { SunburstChart } from "@/components/sunburst-chart";
import { TreemapChart } from "@/components/treemap-chart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { formatBytes } from "@/lib/format";
import { DEFAULT_SCAN_DEPTH, isRootPath, SCAN_DEPTHS } from "@/lib/scan-options";
import type { FormEventHandler } from "react";
import type { ScanScope } from "@/lib/scan-options";
import type { FileNode, ScanResult } from "@/lib/types";

type ViewMode = "sunburst" | "treemap";

interface ScanFields {
  path: string;
  depth: string;
  scope: ScanScope;
}

export default function Home() {
  const [result, setResult] = useState<ScanResult | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("sunburst");
  const [breadcrumbs, setBreadcrumbs] = useState<FileNode[]>([]);
  const scanPending = useRef(false);
  const {
    control,
    register,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    formState: { errors, isSubmitting: loading },
  } = useForm<ScanFields>({
    defaultValues: { path: "~", depth: String(DEFAULT_SCAN_DEPTH), scope: "all" },
  });

  const rootSelected = isRootPath(useWatch({ control, name: "path" }));
  const currentData = breadcrumbs.at(-1) ?? result?.root;
  const error = errors.path?.message ?? errors.root?.scan?.message;

  const submitScan: FormEventHandler<HTMLFormElement> = async event => {
    event.preventDefault();
    if (scanPending.current) return;

    scanPending.current = true;
    try {
      await handleSubmit(async fields => {
        try {
          const params = new URLSearchParams({ path: fields.path, depth: fields.depth });
          if (fields.scope === "internal" && isRootPath(fields.path)) {
            params.set("scope", fields.scope);
          }
          const response = await fetch(`/api/scan?${params}`);
          const data: ScanResult | { error: string } = await response.json();
          if ("error" in data) {
            setError("root.scan", { message: data.error });
            return;
          }

          setResult(data);
          setBreadcrumbs([]);
          setValue("path", data.root.path);
        } catch {
          setError("root.scan", { message: "Could not reach Space Viz. Try scanning again." });
        }
      })(event);
    } finally {
      scanPending.current = false;
    }
  };

  const handleNavigate = useCallback((node: FileNode) => {
    if (!node.children?.length) return;
    setBreadcrumbs(previous => [...previous, node]);
  }, []);

  const handleBreadcrumbClick = useCallback((index: number) => {
    setBreadcrumbs(previous => previous.slice(0, index + 1));
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="border-b border-[var(--color-ridge)] bg-[var(--color-hull)]">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center gap-4">
          <div className="flex items-center gap-2.5">
            <HardDrive size={20} className="text-[var(--color-teal-4)]" />
            <h1 className="font-[var(--font-display)] text-base font-bold tracking-tight text-[var(--color-white)]">
              SPACE VIZ
            </h1>
          </div>
          <div className="flex-1" />
          <span className="text-xs text-[var(--color-faint)] font-[var(--font-display)]">disk space explorer</span>
        </div>
      </header>

      <div className="border-b border-[var(--color-ridge)] bg-[var(--color-hull)]">
        <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6">
          <form noValidate onSubmit={submitScan} className="flex flex-wrap items-center gap-3">
            <div className="relative w-full min-w-0 sm:w-auto sm:flex-1">
              <label htmlFor="scan-path" className="sr-only">
                Directory path
              </label>
              <Input
                id="scan-path"
                type="text"
                readOnly={loading}
                autoComplete="off"
                spellCheck={false}
                aria-invalid={Boolean(errors.path)}
                aria-describedby={errors.path ? "scan-error" : undefined}
                placeholder="Enter directory path..."
                {...register("path", { required: "Enter a directory path." })}
                className="pr-12"
              />
              <FolderBrowser
                disabled={loading}
                onSelect={path => {
                  setValue("path", path, { shouldDirty: true });
                  clearErrors();
                }}
              />
            </div>
            {rootSelected && (
              <>
                <label htmlFor="scan-scope" className="sr-only">
                  Root scan scope
                </label>
                <NativeSelect id="scan-scope" disabled={loading} {...register("scope")}>
                  <NativeSelectOption value="all">Include mounted volumes</NativeSelectOption>
                  <NativeSelectOption value="internal">Internal disk only</NativeSelectOption>
                </NativeSelect>
              </>
            )}
            <label htmlFor="scan-depth" className="sr-only">
              Chart levels
            </label>
            <NativeSelect id="scan-depth" disabled={loading} aria-describedby="scan-depth-note" {...register("depth")}>
              {SCAN_DEPTHS.map(depth => (
                <NativeSelectOption key={depth} value={depth}>
                  {depth} chart levels
                </NativeSelectOption>
              ))}
            </NativeSelect>
            <Button type="submit" disabled={loading}>
              {loading ? <Loader2 className="motion-safe:animate-spin" /> : <Search />}
              Scan
            </Button>
          </form>
          <p id="scan-depth-note" className="mt-2 font-[var(--font-display)] text-xs text-[var(--color-dim)]">
            Totals include files at all depths.
          </p>
          {error && (
            <p
              id="scan-error"
              role="alert"
              className="mt-2 font-[var(--font-display)] text-sm text-[var(--color-rose)]"
            >
              {error}
            </p>
          )}
        </div>
      </div>

      {/* Main content */}
      <main className="flex-1">
        {!result && !loading && (
          <div className="flex flex-col items-center justify-center h-[60vh] text-center">
            <HardDrive size={48} className="text-[var(--color-ridge)] mb-4" />
            <p className="text-[var(--color-dim)] font-[var(--font-display)] text-sm">
              Enter a directory path and hit Scan
            </p>
            <p className="mt-1 text-xs text-[var(--color-dim)]">Use ~ for home directory</p>
          </div>
        )}

        {loading && (
          <div role="status" className="flex flex-col items-center justify-center h-[60vh]">
            <Loader2 size={32} className="mb-3 motion-safe:animate-spin text-[var(--color-teal-4)]" />
            <p className="text-[var(--color-dim)] font-[var(--font-display)] text-sm">Scanning filesystem...</p>
          </div>
        )}

        {result && !loading && currentData && (
          <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
            <div className="mb-4 flex flex-wrap items-end gap-x-6 gap-y-3">
              <div className="w-full min-w-0 space-y-2 font-display text-xs text-muted-foreground sm:w-auto sm:flex-1">
                <p className="wrap-anywhere">
                  {error ? "Last successful scan" : "Scanned folder"}{" "}
                  <span className="text-foreground">{result.root.path}</span>
                </p>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                  <span className="flex items-center gap-2">
                    <HardDrive size={13} className="text-teal-3" aria-hidden="true" />
                    Scan total <strong className="font-medium text-foreground">{formatBytes(result.totalSize)}</strong>
                  </span>
                  <span className="flex items-center gap-2">
                    <Files size={13} className="text-teal-3" aria-hidden="true" />
                    {result.fileCount.toLocaleString()} {result.fileCount === 1 ? "file" : "files"}
                  </span>
                  <span className="flex items-center gap-2">
                    <Clock size={13} className="text-teal-3" aria-hidden="true" />
                    {result.scanDuration} ms
                  </span>
                  {result.scope === "internal" && <span>Internal disk only</span>}
                </div>
              </div>

              {/* View toggle */}
              <div className="flex items-center bg-[var(--color-hull)] border border-[var(--color-ridge)] rounded-lg p-0.5">
                <Button
                  type="button"
                  variant={viewMode === "sunburst" ? "secondary" : "ghost"}
                  size="sm"
                  aria-pressed={viewMode === "sunburst"}
                  onClick={() => setViewMode("sunburst")}
                >
                  <Disc3 className="size-3.5" />
                  Sunburst
                </Button>
                <Button
                  type="button"
                  variant={viewMode === "treemap" ? "secondary" : "ghost"}
                  size="sm"
                  aria-pressed={viewMode === "treemap"}
                  onClick={() => setViewMode("treemap")}
                >
                  <LayoutGrid className="size-3.5" />
                  Treemap
                </Button>
              </div>
            </div>

            {/* Breadcrumbs */}
            {breadcrumbs.length > 0 && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 font-display text-xs">
                <nav aria-label="Current folder" className="flex min-w-0 flex-wrap items-center gap-1">
                  <span className="mr-1 text-muted-foreground">Viewing</span>
                  <Button
                    type="button"
                    variant="link"
                    size="xs"
                    onClick={() => handleBreadcrumbClick(-1)}
                    className="max-w-full border-0 px-0 font-normal"
                  >
                    <span className="truncate">{result.root.name}</span>
                  </Button>
                  {breadcrumbs.map((crumb, i) => (
                    <span key={crumb.path} className="flex max-w-full items-center gap-1">
                      <ChevronRight size={12} className="shrink-0 text-faint" />
                      <Button
                        type="button"
                        variant="link"
                        size="xs"
                        aria-current={i === breadcrumbs.length - 1 ? "location" : undefined}
                        onClick={() => handleBreadcrumbClick(i)}
                        className="min-w-0 shrink border-0 px-0 font-normal aria-[current=location]:text-foreground"
                      >
                        <span className="truncate">{crumb.name}</span>
                      </Button>
                    </span>
                  ))}
                </nav>
                <p className="text-muted-foreground">
                  Folder total <strong className="font-medium text-foreground">{formatBytes(currentData.size)}</strong>
                </p>
              </div>
            )}

            {/* Chart */}
            <div className="bg-[var(--color-hull)] border border-[var(--color-ridge)] rounded-xl p-6">
              {viewMode === "sunburst" ? (
                <SunburstChart data={currentData} onNavigate={handleNavigate} />
              ) : (
                <TreemapChart data={currentData} onNavigate={handleNavigate} />
              )}
            </div>

            <ContentsTable key={currentData.path} data={currentData} onNavigate={handleNavigate} />
          </div>
        )}
      </main>
    </div>
  );
}
