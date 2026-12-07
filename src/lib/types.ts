import type { ScanScope } from '@/lib/scan-options';

export interface FileNode {
  name: string;
  size: number;
  path: string;
  hidden?: boolean;
  children?: FileNode[];
}

export interface ScanResult {
  root: FileNode;
  totalSize: number;
  fileCount: number;
  scanDuration: number;
  scope: ScanScope;
}

export interface BrowseResult {
  current: string;
  parent: string;
  entries: Array<{ name: string; path: string; isDirectory: boolean }>;
}
