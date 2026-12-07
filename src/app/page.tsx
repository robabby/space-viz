'use client';

import { useCallback, useRef, useState } from 'react';
import { ChevronRight, Clock, Disc3, Files, HardDrive, LayoutGrid, Loader2, Search } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { ContentsTable } from '@/components/contents-table';
import { FolderBrowser } from '@/components/folder-browser';
import { SunburstChart } from '@/components/sunburst-chart';
import { TreemapChart } from '@/components/treemap-chart';
import { formatBytes } from '@/lib/format';
import { DEFAULT_SCAN_DEPTH, isRootPath, SCAN_DEPTHS } from '@/lib/scan-options';
import type { FormEventHandler } from 'react';
import type { ScanScope } from '@/lib/scan-options';
import type { FileNode, ScanResult } from '@/lib/types';

type ViewMode = 'sunburst' | 'treemap';

interface ScanFields {
  path: string;
  depth: string;
  scope: ScanScope;
}

const SELECT_CLASSES = 'max-w-full cursor-pointer rounded-lg border border-[var(--color-ridge)] ' +
  'bg-[var(--color-panel)] px-3 py-2.5 font-[var(--font-display)] text-sm ' +
  'text-[var(--color-dim)] focus:border-[var(--color-teal-3)]';

export default function Home() {
  const [result, setResult] = useState<ScanResult | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('sunburst');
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
    defaultValues: { path: '~', depth: String(DEFAULT_SCAN_DEPTH), scope: 'all' },
  });

  const rootSelected = isRootPath(useWatch({ control, name: 'path' }));
  const currentData = breadcrumbs.at(-1) ?? result?.root;
  const error = errors.path?.message ?? errors.root?.scan?.message;

  const submitScan: FormEventHandler<HTMLFormElement> = async (event) => {
    event.preventDefault();
    if (scanPending.current) return;

    scanPending.current = true;
    try {
      await handleSubmit(async (fields) => {
        try {
          const params = new URLSearchParams({ path: fields.path, depth: fields.depth });
          if (fields.scope === 'internal' && isRootPath(fields.path)) {
            params.set('scope', fields.scope);
          }
          const response = await fetch(`/api/scan?${params}`);
          const data: ScanResult | { error: string } = await response.json();
          if ('error' in data) {
            setError('root.scan', { message: data.error });
            return;
          }

          setResult(data);
          setBreadcrumbs([]);
          setValue('path', data.root.path);
        } catch {
          setError('root.scan', { message: 'Could not reach Space Viz. Try scanning again.' });
        }
      })(event);
    } finally {
      scanPending.current = false;
    }
  };

  const handleNavigate = useCallback((node: FileNode) => {
    if (!node.children?.length) return;
    setBreadcrumbs((previous) => [...previous, node]);
  }, []);

  const handleBreadcrumbClick = useCallback((index: number) => {
    setBreadcrumbs((previous) => previous.slice(0, index + 1));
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
          <span className="text-xs text-[var(--color-muted)] font-[var(--font-display)]">
            disk space explorer
          </span>
        </div>
      </header>

      <div className="border-b border-[var(--color-ridge)] bg-[var(--color-hull)]">
        <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6">
          <form noValidate onSubmit={submitScan} className="flex flex-wrap items-center gap-3">
            <div className="relative w-full min-w-0 sm:w-auto sm:flex-1">
              <label htmlFor="scan-path" className="sr-only">Directory path</label>
              <input
                id="scan-path"
                type="text"
                readOnly={loading}
                autoComplete="off"
                spellCheck={false}
                aria-invalid={Boolean(errors.path)}
                aria-describedby={errors.path ? 'scan-error' : undefined}
                placeholder="Enter directory path..."
                {...register('path', { required: 'Enter a directory path.' })}
                className="w-full rounded-lg border border-[var(--color-ridge)] bg-[var(--color-panel)]
                  py-2.5 pl-4 pr-12 font-[var(--font-display)] text-sm text-[var(--color-bright)]
                  placeholder:text-[var(--color-dim)] focus:border-[var(--color-teal-3)]
                  focus:ring-1 focus:ring-[var(--color-teal-3)] focus:outline-none"
              />
              <FolderBrowser
                disabled={loading}
                onSelect={(path) => {
                  setValue('path', path, { shouldDirty: true });
                  clearErrors();
                }}
              />
            </div>
            {rootSelected && (
              <>
                <label htmlFor="scan-scope" className="sr-only">Root scan scope</label>
                <select
                  id="scan-scope"
                  disabled={loading}
                  {...register('scope')}
                  className={SELECT_CLASSES}
                >
                  <option value="all">Include mounted volumes</option>
                  <option value="internal">Internal disk only</option>
                </select>
              </>
            )}
            <label htmlFor="scan-depth" className="sr-only">Chart levels</label>
            <select
              id="scan-depth"
              disabled={loading}
              aria-describedby="scan-depth-note"
              {...register('depth')}
              className={SELECT_CLASSES}
            >
              {SCAN_DEPTHS.map((depth) => (
                <option key={depth} value={depth}>{depth} chart levels</option>
              ))}
            </select>
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 rounded-lg bg-[var(--color-teal-3)] px-5 py-2.5
                font-[var(--font-display)] text-sm font-semibold text-[var(--color-void)]
                transition-colors hover:bg-[var(--color-teal-4)] disabled:cursor-not-allowed
                disabled:opacity-50"
            >
              {loading ? <Loader2 size={16} className="motion-safe:animate-spin" /> : <Search size={16} />}
              Scan
            </button>
          </form>
          <p
            id="scan-depth-note"
            className="mt-2 font-[var(--font-display)] text-xs text-[var(--color-dim)]"
          >
            Totals include files at all depths.
          </p>
          {error && (
            <p id="scan-error" role="alert" className="mt-2 font-[var(--font-display)] text-sm text-[var(--color-rose)]">
              {error}
            </p>
          )}
        </div>
      </div>

      {/* Main content */}
      <main className="flex-1">
        {!result && !loading && (
          <div className="flex flex-col items-center justify-center h-[60vh] text-center">
            <HardDrive
              size={48}
              className="text-[var(--color-ridge)] mb-4"
            />
            <p className="text-[var(--color-dim)] font-[var(--font-display)] text-sm">
              Enter a directory path and hit Scan
            </p>
            <p className="mt-1 text-xs text-[var(--color-dim)]">
              Use ~ for home directory
            </p>
          </div>
        )}

        {loading && (
          <div role="status" className="flex flex-col items-center justify-center h-[60vh]">
            <Loader2
              size={32}
              className="mb-3 motion-safe:animate-spin text-[var(--color-teal-4)]"
            />
            <p className="text-[var(--color-dim)] font-[var(--font-display)] text-sm">
              Scanning filesystem...
            </p>
          </div>
        )}

        {result && !loading && currentData && (
          <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
            {/* Stats bar */}
            <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-3">
              <div className="flex items-center gap-2 text-xs font-[var(--font-display)] text-[var(--color-dim)]">
                <HardDrive size={13} className="text-[var(--color-teal-3)]" />
                {formatBytes(result.totalSize)}
              </div>
              <div className="flex items-center gap-2 text-xs font-[var(--font-display)] text-[var(--color-dim)]">
                <Files size={13} className="text-[var(--color-teal-3)]" />
                {result.fileCount.toLocaleString()} {result.fileCount === 1 ? 'file' : 'files'}
              </div>
              <div className="flex items-center gap-2 text-xs font-[var(--font-display)] text-[var(--color-dim)]">
                <Clock size={13} className="text-[var(--color-teal-3)]" />
                {result.scanDuration}ms
              </div>
              {result.scope === 'internal' && (
                <span className="font-[var(--font-display)] text-xs text-[var(--color-dim)]">
                  Internal disk only
                </span>
              )}

              <div className="flex-1" />

              {/* View toggle */}
              <div className="flex items-center bg-[var(--color-hull)] border border-[var(--color-ridge)] rounded-lg p-0.5">
                <button
                  type="button"
                  aria-pressed={viewMode === 'sunburst'}
                  onClick={() => setViewMode('sunburst')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-[var(--font-display)] transition-colors ${
                    viewMode === "sunburst"
                      ? "bg-[var(--color-teal-1)] text-[var(--color-teal-4)]"
                      : "text-[var(--color-muted)] hover:text-[var(--color-dim)]"
                  }`}
                >
                  <Disc3 size={13} />
                  Sunburst
                </button>
                <button
                  type="button"
                  aria-pressed={viewMode === 'treemap'}
                  onClick={() => setViewMode('treemap')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-[var(--font-display)] transition-colors ${
                    viewMode === "treemap"
                      ? "bg-[var(--color-teal-1)] text-[var(--color-teal-4)]"
                      : "text-[var(--color-muted)] hover:text-[var(--color-dim)]"
                  }`}
                >
                  <LayoutGrid size={13} />
                  Treemap
                </button>
              </div>
            </div>

            {/* Breadcrumbs */}
            {breadcrumbs.length > 0 && (
              <div className="mb-4 flex flex-wrap items-center gap-1 text-xs font-[var(--font-display)]">
                <button
                  onClick={() => handleBreadcrumbClick(-1)}
                  className="max-w-full truncate text-[var(--color-teal-4)] hover:text-[var(--color-teal-5)]"
                >
                  {result.root.name}
                </button>
                {breadcrumbs.map((crumb, i) => (
                  <span key={crumb.path} className="flex max-w-full items-center gap-1">
                    <ChevronRight
                      size={12}
                      className="text-[var(--color-muted)]"
                    />
                    <button
                      onClick={() => handleBreadcrumbClick(i)}
                      className={`truncate transition-colors ${
                        i === breadcrumbs.length - 1
                          ? "text-[var(--color-bright)]"
                          : "text-[var(--color-teal-4)] hover:text-[var(--color-teal-5)]"
                      }`}
                    >
                      {crumb.name}
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* Chart */}
            <div className="bg-[var(--color-hull)] border border-[var(--color-ridge)] rounded-xl p-6">
              {viewMode === "sunburst" ? (
                <SunburstChart
                  data={currentData}
                  onNavigate={handleNavigate}
                />
              ) : (
                <TreemapChart
                  data={currentData}
                  onNavigate={handleNavigate}
                />
              )}
            </div>

            <ContentsTable key={currentData.path} data={currentData} onNavigate={handleNavigate} />
          </div>
        )}
      </main>
    </div>
  );
}
