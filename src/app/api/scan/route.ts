import { NextResponse } from 'next/server';
import path from 'node:path';
import {
  filesystemError,
  pathError,
  rejectNonLocalRequest,
  resolveLocalPath,
} from '@/lib/local-filesystem';
import { mountedVolumePaths } from '@/lib/mounted-volumes';
import { scanDirectory } from '@/lib/scan-directory';
import { DEFAULT_SCAN_DEPTH, SCAN_DEPTHS } from '@/lib/scan-options';
import type { NextRequest } from 'next/server';
import type { ScanResult } from '@/lib/types';

let scanInProgress = false;

export async function GET(request: NextRequest) {
  const rejected = rejectNonLocalRequest(request);
  if (rejected) return rejected;

  const params = request.nextUrl.searchParams;
  const depth = Number(params.get('depth') ?? DEFAULT_SCAN_DEPTH);
  if (!SCAN_DEPTHS.includes(depth)) {
    return filesystemError('Choose a depth from 2 to 6.', 400);
  }
  const requestedScope = params.get('scope') ?? 'all';
  if (requestedScope !== 'all' && requestedScope !== 'internal') {
    return filesystemError('Choose whether to include mounted volumes.', 400);
  }
  if (scanInProgress) {
    return filesystemError('A scan is already running. Wait for it to finish and try again.', 409);
  }

  const resolved = resolveLocalPath(params.get('path') || '~');
  const scope = resolved === '/' && requestedScope === 'internal' ? 'internal' : 'all';
  if (scope === 'internal' && process.platform !== 'darwin') {
    return filesystemError('Internal-disk scans require macOS.', 400);
  }

  const start = performance.now();
  scanInProgress = true;
  try {
    let excludedPaths: Set<string> | undefined;
    if (scope === 'internal') {
      try {
        excludedPaths = await mountedVolumePaths();
      } catch {
        return filesystemError('Could not identify mounted volumes. Try again.', 503);
      }
    }

    const { size, fileCount, children } = await scanDirectory(resolved, depth, excludedPaths);
    const result: ScanResult = {
      root: { name: path.basename(resolved) || resolved, path: resolved, size, children },
      totalSize: size,
      fileCount,
      scanDuration: Math.round(performance.now() - start),
      scope,
    };
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return pathError(error);
  } finally {
    scanInProgress = false;
  }
}
