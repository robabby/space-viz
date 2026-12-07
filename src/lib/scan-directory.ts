import { lstat, readdir } from "node:fs/promises";
import path from "node:path";
import type { FileNode } from "@/lib/types";

const SCAN_CONCURRENCY = 4;

const IGNORED = new Set([
  "node_modules",
  ".git",
  ".next",
  ".DS_Store",
  "__pycache__",
  ".Trash",
  ".Spotlight-V100",
  ".fseventsd",
  ".DocumentRevisions-V100",
  ".TemporaryItems",
  ".vol",
]);

// These special volumes duplicate paths already visible elsewhere on macOS.
const APFS_SKIP_VOLUMES = new Set([
  "Data",
  "BaseSystem",
  "Recovery",
  "Preboot",
  "VM",
  "Update",
  "FieldService",
  "FieldServiceDiagnostic",
  "FieldServiceRepair",
  "Hardware",
  "iSCPreboot",
  "xarts",
]);

interface DirectoryScan {
  size: number;
  fileCount: number;
  children?: FileNode[];
}

function isHidden(name: string, parentPath: string) {
  if (name.startsWith(".")) return true;

  return (
    name === "Library" && (path.basename(parentPath) === "Users" || path.basename(path.dirname(parentPath)) === "Users")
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

async function readDirectory(
  dirPath: string,
  remainingDepth: number,
  excludedPaths: ReadonlySet<string> | undefined,
  workers: { available: number }
): Promise<DirectoryScan> {
  const entries = await readdir(dirPath, { withFileTypes: true });
  const children = remainingDepth >= 0 ? new Array<FileNode | undefined>(entries.length) : undefined;
  let nextEntry = 0;
  let size = 0;
  let fileCount = 0;

  async function readEntries() {
    while (nextEntry < entries.length) {
      const index = nextEntry++;
      const entry = entries[index];
      if (IGNORED.has(entry.name) || entry.isSymbolicLink()) continue;
      if (dirPath === "/System/Volumes" && APFS_SKIP_VOLUMES.has(entry.name)) continue;

      const fullPath = path.join(dirPath, entry.name);
      if (excludedPaths?.has(fullPath)) continue;
      try {
        if (entry.isDirectory()) {
          const result = await readDirectory(fullPath, remainingDepth - 1, excludedPaths, workers);
          size += result.size;
          fileCount += result.fileCount;

          if (children && result.size > 0) {
            children[index] = {
              name: entry.name,
              path: fullPath,
              size: result.size,
              hidden: isHidden(entry.name, dirPath),
              children: result.children,
            };
          }
        } else if (entry.isFile()) {
          const stat = await lstat(fullPath);
          if (!stat.isFile()) continue;

          const allocatedBytes = stat.blocks * 512;
          size += allocatedBytes;
          fileCount += 1;
          if (children) {
            children[index] = {
              name: entry.name,
              path: fullPath,
              size: allocatedBytes,
              hidden: isHidden(entry.name, dirPath),
            };
          }
        }
      } catch {
        continue;
      }
    }
  }

  // Use available workers at any depth without waiting for a worker from inside a directory.
  const helpers = Math.max(0, Math.min(workers.available, entries.length - 1));
  workers.available -= helpers;
  if (helpers === 0) {
    await readEntries();
  } else {
    await Promise.all([
      readEntries(),
      ...Array.from({ length: helpers }, async () => {
        try {
          await readEntries();
        } finally {
          workers.available++;
        }
      }),
    ]);
  }

  const visibleChildren = children?.filter(child => child !== undefined);
  return { size, fileCount, children: visibleChildren && groupChildren(dirPath, visibleChildren) };
}

export function scanDirectory(
  dirPath: string,
  remainingDepth: number,
  excludedPaths?: ReadonlySet<string>
): Promise<DirectoryScan> {
  // The caller is the first worker. Additional workers share the remaining slots.
  return readDirectory(dirPath, remainingDepth, excludedPaths, {
    available: SCAN_CONCURRENCY - 1,
  });
}
