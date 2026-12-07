export const DEFAULT_SCAN_DEPTH = 4;
export const SCAN_DEPTHS = [2, 3, 4, 5, 6];
export type ScanScope = 'all' | 'internal';

export function isRootPath(path: string): boolean {
  return /^\/+(?:\.\/+)*\.?$/.test(path);
}
