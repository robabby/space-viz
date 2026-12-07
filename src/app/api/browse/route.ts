import { NextResponse } from 'next/server';
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { pathError, rejectNonLocalRequest, resolveLocalPath } from '@/lib/local-filesystem';
import type { NextRequest } from 'next/server';
import type { BrowseResult } from '@/lib/types';

export async function GET(request: NextRequest) {
  const rejected = rejectNonLocalRequest(request);
  if (rejected) return rejected;

  const resolved = resolveLocalPath(request.nextUrl.searchParams.get('path') || '~');
  try {
    const entries = (await readdir(resolved, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory())
      .map((entry) => ({
        name: entry.name,
        path: path.join(resolved, entry.name),
        isDirectory: true,
      }));

    entries.sort((a, b) => {
      const aHidden = a.name.startsWith('.');
      const bHidden = b.name.startsWith('.');
      if (aHidden !== bHidden) return aHidden ? 1 : -1;
      return a.name.localeCompare(b.name);
    });

    const result: BrowseResult = { current: resolved, parent: path.dirname(resolved), entries };
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return pathError(error);
  }
}
