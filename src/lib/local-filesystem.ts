import { NextResponse } from 'next/server';
import os from 'node:os';
import path from 'node:path';
import type { NextRequest } from 'next/server';

export function filesystemError(error: string, status: number) {
  return NextResponse.json({ error, status }, { status });
}

export function rejectNonLocalRequest(request: NextRequest) {
  const host = request.headers.get('host')?.toLowerCase();
  const port = request.nextUrl.port ? `:${request.nextUrl.port}` : '';
  const origin = request.headers.get('origin');
  const fetchSite = request.headers.get('sec-fetch-site');

  if (
    (host !== `127.0.0.1${port}` && host !== `localhost${port}`) ||
    (origin !== null && origin !== `http://${host}`) ||
    fetchSite === 'cross-site' ||
    fetchSite === 'same-site'
  ) {
    return filesystemError('This operation requires a local Space Viz request.', 403);
  }

  return null;
}

export function resolveLocalPath(value: string) {
  if (value === '~') return os.homedir();
  if (value.startsWith('~/')) return path.join(os.homedir(), value.slice(2));

  return path.resolve(value);
}

export function pathError(error: unknown, notFoundStatus = 400) {
  const code = (error as NodeJS.ErrnoException | null)?.code;

  switch (code) {
    case 'ENOENT':
      return filesystemError('Path not found.', notFoundStatus);
    case 'ENOTDIR':
      return filesystemError('Select a directory.', 400);
    case 'ERR_INVALID_ARG_VALUE':
    case 'ENAMETOOLONG':
    case 'ELOOP':
      return filesystemError('Invalid path.', 400);
    case 'EACCES':
    case 'EPERM':
      return filesystemError('Space Viz cannot access this path.', 403);
    default:
      return filesystemError('Failed to access this path.', 500);
  }
}
