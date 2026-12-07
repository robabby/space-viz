import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export function parseMountedVolumePaths(output: string): Set<string> {
  const paths = new Set<string>();
  for (const line of output.split('\n')) {
    // macOS mount prints the source, then " on <path> (<filesystem>, <flags>)".
    const mountedPath = line.match(/^.+? on (\/Volumes\/.+) \([^)]+\)$/)?.[1];
    if (mountedPath) paths.add(mountedPath);
  }
  return paths;
}

export async function mountedVolumePaths(): Promise<Set<string>> {
  const { stdout } = await execFileAsync('/sbin/mount', [], { timeout: 3000 });
  return parseMountedVolumePaths(stdout);
}
