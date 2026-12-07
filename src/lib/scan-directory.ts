import { lstat, readdir } from 'node:fs/promises';
import path from 'node:path';
import type { FileNode } from '@/lib/types';

const IGNORED = new Set([
  'node_modules',
  '.git',
  '.next',
  '.DS_Store',
  '__pycache__',
  '.Trash',
  '.Spotlight-V100',
  '.fseventsd',
  '.DocumentRevisions-V100',
  '.TemporaryItems',
  '.vol',
]);

// These special volumes duplicate paths already visible elsewhere on macOS.
const APFS_SKIP_VOLUMES = new Set([
  'Data',
  'BaseSystem',
  'Recovery',
  'Preboot',
  'VM',
  'Update',
  'FieldService',
  'FieldServiceDiagnostic',
  'FieldServiceRepair',
  'Hardware',
  'iSCPreboot',
  'xarts',
]);

interface DirectoryScan {
  size: number;
  fileCount: number;
  children?: FileNode[];
}

function isHidden(name: string, parentPath: string) {
  if (name.startsWith('.')) return true;

  return name === 'Library' && (
    path.basename(parentPath) === 'Users' || path.basename(path.dirname(parentPath)) === 'Users'
  );
}

function groupChildren(dirPath: string, children: FileNode[]) {
  children.sort((a, b) => b.size - a.size);
  if (children.length <= 20) return children;

  const top = children.slice(0, 15);
  const rest = children.slice(15);
  const size = rest.reduce((sum, child) => sum + child.size, 0);
  if (size > 0) {
    top.push({ name: `(${rest.length} other items)`, size, path: dirPath });
  }

  return top;
}

export async function scanDirectory(
  dirPath: string,
  remainingDepth: number
): Promise<DirectoryScan> {
  const entries = await readdir(dirPath, { withFileTypes: true });
  const children: FileNode[] | undefined = remainingDepth >= 0 ? [] : undefined;
  let size = 0;
  let fileCount = 0;

  for (const entry of entries) {
    if (IGNORED.has(entry.name) || entry.isSymbolicLink()) continue;
    if (dirPath === '/System/Volumes' && APFS_SKIP_VOLUMES.has(entry.name)) continue;

    const fullPath = path.join(dirPath, entry.name);
    try {
      if (entry.isDirectory()) {
        const result = await scanDirectory(fullPath, remainingDepth - 1);
        size += result.size;
        fileCount += result.fileCount;

        if (children && result.size > 0) {
          children.push({
            name: entry.name,
            path: fullPath,
            size: result.size,
            hidden: isHidden(entry.name, dirPath),
            children: result.children,
          });
        }
      } else if (entry.isFile()) {
        const stat = await lstat(fullPath);
        if (!stat.isFile()) continue;

        const allocatedBytes = stat.blocks * 512;
        size += allocatedBytes;
        fileCount += 1;
        children?.push({
          name: entry.name,
          path: fullPath,
          size: allocatedBytes,
          hidden: isHidden(entry.name, dirPath),
        });
      }
    } catch {
      continue;
    }
  }

  return { size, fileCount, children: children && groupChildren(dirPath, children) };
}
