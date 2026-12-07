import { NextResponse } from 'next/server';
import { execFile } from 'node:child_process';
import { realpath } from 'node:fs/promises';
import { promisify } from 'node:util';
import {
  filesystemError,
  pathError,
  rejectNonLocalRequest,
  resolveLocalPath,
} from '@/lib/local-filesystem';
import type { NextRequest } from 'next/server';

const execFileAsync = promisify(execFile);

export async function POST(request: NextRequest) {
  const rejected = rejectNonLocalRequest(request);
  if (rejected) return rejected;

  const contentType = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (contentType !== 'application/json') {
    return filesystemError('Reveal requires a JSON request.', 415);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return filesystemError('Invalid JSON.', 400);
  }
  if (!body || typeof body !== 'object' || !('path' in body) ||
    typeof body.path !== 'string' || !body.path) {
    return filesystemError('Path required.', 400);
  }
  if (process.platform !== 'darwin') {
    return filesystemError('Reveal in Finder requires macOS.', 501);
  }

  let filePath: string;
  try {
    filePath = await realpath(resolveLocalPath(body.path));
  } catch (error) {
    return pathError(error, 404);
  }

  try {
    await execFileAsync('/usr/bin/open', ['-R', filePath]);
    return NextResponse.json({ ok: true });
  } catch {
    return filesystemError('Failed to reveal this path in Finder.', 500);
  }
}
