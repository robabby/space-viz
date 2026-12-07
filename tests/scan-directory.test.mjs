import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import ts from 'typescript';

async function loadModule(name) {
  const source = await readFile(new URL(`../src/lib/${name}.ts`, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  return import('data:text/javascript,' + encodeURIComponent(outputText));
}

test('macOS mount output keeps volume paths with spaces and parentheses', async () => {
  const { parseMountedVolumePaths } = await loadModule('mounted-volumes');
  const output = [
    '/dev/disk1s1 on / (apfs, local, read-only)',
    '/dev/disk1s2 on /System/Volumes/Data (apfs, local)',
    '/dev/disk2s1 on /Volumes/Archive (2026) (apfs, local)',
    '//guest@fixture.example/folder on /Volumes/Shared Files (smbfs, nodev)',
  ].join('\n');

  assert.deepEqual([...parseMountedVolumePaths(output)], [
    '/Volumes/Archive (2026)',
    '/Volumes/Shared Files',
  ]);
});

test('Skipping mounted paths keeps other directories and their allocated bytes', async () => {
  const { scanDirectory } = await loadModule('scan-directory');
  const scratch = await mkdtemp(join(tmpdir(), 'space-viz-exclusions-'));
  const fixture = join(scratch, 'node_modules');
  try {
    const mounted = join(fixture, 'Volumes', 'Mounted disk');
    const ordinary = join(fixture, 'Volumes', 'Ordinary folder');
    const home = join(fixture, 'Users', 'example');
    for (const directory of [mounted, ordinary, home]) {
      await mkdir(directory, { recursive: true });
      await writeFile(join(directory, 'sample.txt'), 'fixture data');
    }

    const all = await scanDirectory(fixture, 4);
    const internal = await scanDirectory(fixture, 4, new Set([mounted]));
    const direct = await scanDirectory(mounted, 4);

    assert.equal(all.fileCount, 3);
    assert.equal(internal.fileCount, 2);
    assert.equal(direct.fileCount, 1);
    assert.equal(internal.size + direct.size, all.size);
    const volumes = internal.children.find((child) => child.name === 'Volumes');
    assert.deepEqual(volumes.children.map((child) => child.name), ['Ordinary folder']);
    assert(internal.children.some((child) => child.name === 'Users'));
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
});
