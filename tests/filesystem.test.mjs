import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { lstat, mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { request as httpRequest } from "node:http";
import { homedir, tmpdir } from "node:os";
import { join, relative } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

let fixture;
let origin;
let server;
let serverClosed;

before(async () => {
  fixture = await mkdtemp(join(tmpdir(), "space-viz-test-"));
  const next = fileURLToPath(import.meta.resolve("next/dist/bin/next"));
  server = spawn(process.execPath, [next, "start", "--hostname", "127.0.0.1", "--port", "0"], {
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  serverClosed = new Promise(resolve => server.once("close", resolve));

  await new Promise((resolve, reject) => {
    let output = "";
    const timeout = setTimeout(() => {
      reject(new Error(`Next.js failed to start:\n${output}`));
    }, 10000);
    function receive(chunk) {
      output += chunk;
      const address = output.match(/Local:\s+(http:\/\/127\.0\.0\.1:\d+)/)?.[1];
      if (address && output.includes("Ready in")) {
        origin = address;
        clearTimeout(timeout);
        resolve();
      }
    }
    server.stdout.on("data", receive);
    server.stderr.on("data", receive);
    server.once("error", error => {
      clearTimeout(timeout);
      reject(error);
    });
    void serverClosed.then(() => {
      clearTimeout(timeout);
      reject(new Error(`Next.js exited during startup:\n${output}`));
    });
  });
});

after(async () => {
  try {
    if (server && server.exitCode === null && server.signalCode === null) server.kill("SIGTERM");
    if (serverClosed) await serverClosed;
  } finally {
    if (fixture) await rm(fixture, { recursive: true, force: true });
  }
});

function request(route, params = {}, { body, ...options } = {}) {
  const url = new URL(`/api/${route}`, origin);
  url.search = new URLSearchParams(params);
  return new Promise((resolve, reject) => {
    const client = httpRequest(url, { signal: AbortSignal.timeout(5000), ...options }, response => {
      let responseBody = "";
      response.setEncoding("utf8");
      response.on("data", chunk => {
        responseBody += chunk;
      });
      response.on("error", reject);
      response.on("end", () => {
        try {
          resolve({ status: response.statusCode, data: JSON.parse(responseBody) });
        } catch (error) {
          reject(error);
        }
      });
    });
    client.on("error", reject);
    client.end(body);
  });
}

test("Browse and Scan resolve a home-relative folder and report an empty directory", async () => {
  const folder = join(fixture, "empty");
  await mkdir(folder);
  const path = `~/${relative(homedir(), folder)}`;

  const browse = await request("browse", { path });
  assert.equal(browse.status, 200);
  assert.equal(browse.data.current, folder);
  assert.deepEqual(browse.data.entries, []);

  const scan = await request("scan", { path });
  assert.equal(scan.status, 200);
  assert.equal(scan.data.root.path, folder);
  assert.equal(scan.data.totalSize, 0);
  assert.equal(scan.data.fileCount, 0);
});

test("Scan rejects regular files, missing directories, and invalid depths", async () => {
  const file = join(fixture, "not-a-directory.txt");
  await writeFile(file, "fixture");

  const regularFile = await request("scan", { path: file });
  assert.equal(regularFile.status, 400);
  assert.equal(regularFile.data.error, "Select a directory.");
  assert.equal((await request("scan", { path: join(fixture, "missing") })).status, 400);

  for (const depth of ["", "NaN", "2.5", "4extra", "1", "7"]) {
    assert.equal((await request("scan", { path: fixture, depth })).status, 400);
  }
});

test("Grouping keeps the allocated bytes and full file count", async () => {
  const folder = join(fixture, "grouped");
  await mkdir(folder);
  let allocatedBytes = 0;
  for (let index = 0; index < 25; index++) {
    const file = join(folder, `sample-${index}.txt`);
    await writeFile(file, "fixture file");
    allocatedBytes += (await lstat(file)).blocks * 512;
  }
  await symlink(join(folder, "sample-0.txt"), join(folder, "linked-file"));
  await mkdir(join(folder, "node_modules"));
  await writeFile(join(folder, "node_modules", "ignored.txt"), "ignored");

  const scan = await request("scan", { path: folder });
  assert.equal(scan.status, 200);
  assert.equal(scan.data.fileCount, 25);
  assert.equal(scan.data.totalSize, allocatedBytes);
  assert.equal(scan.data.root.children.length, 16);
  assert.equal(scan.data.root.children.at(-1).name, "(10 other items)");
});

test("Depth limits the displayed levels while keeping deeper files in the totals", async () => {
  const folder = join(fixture, "levels");
  const deepest = join(folder, "a", "b", "c", "d");
  await mkdir(deepest, { recursive: true });
  const file = join(deepest, ".hidden-file");
  await writeFile(file, "deep fixture");

  const shallow = await request("scan", { path: folder, depth: "2" });
  const deep = await request("scan", { path: folder, depth: "6" });
  const defaultDepth = await request("scan", { path: folder });
  const fourLevels = await request("scan", { path: folder, depth: "4" });
  assert.equal(defaultDepth.status, 200);
  assert.deepEqual(defaultDepth.data.root, fourLevels.data.root);
  for (const result of [shallow, deep]) {
    assert.equal(result.status, 200);
    assert.equal(result.data.fileCount, 1);
    assert.equal(result.data.totalSize, (await lstat(file)).blocks * 512);
  }
  const summary = shallow.data.root.children[0].children[0].children[0];
  assert.equal(summary.name, "c");
  assert.equal(summary.children, undefined);
  const nestedFile = deep.data.root.children[0].children[0].children[0].children[0].children[0];
  assert.equal(nestedFile.name, ".hidden-file");
  assert.equal(nestedFile.hidden, true);
});

test("Root scope is validated and a selected folder is scanned directly", async () => {
  const invalid = await request("scan", { path: fixture, scope: "invalid" });
  assert.equal(invalid.status, 400);

  const folder = join(fixture, "selected");
  await mkdir(folder);
  await writeFile(join(folder, "file.txt"), "fixture");
  const scan = await request("scan", { path: folder, scope: "internal" });
  assert.equal(scan.status, 200);
  assert.equal(scan.data.scope, "all");
  assert.equal(scan.data.fileCount, 1);
});

test("A second scan receives a conflict while Browse remains available", async () => {
  const folder = join(fixture, "parallel");
  await mkdir(folder);
  for (let index = 0; index < 320; index++) {
    await writeFile(join(folder, `${index}.txt`), "fixture");
  }

  const [first, second, browse] = await Promise.all([
    request("scan", { path: folder }),
    request("scan", { path: folder }),
    request("browse", { path: folder }),
  ]);
  assert.deepEqual([first.status, second.status].sort(), [200, 409]);
  assert.equal(browse.status, 200);
  assert.equal((await request("scan", { path: folder })).status, 200);
});

test("File routes accept local hosts and refuse unsupported hosts or browser origins", async () => {
  const local = await request("browse", { path: fixture }, { headers: { origin } });
  assert.equal(local.status, 200);

  for (const route of ["browse", "scan", "reveal"]) {
    const options = route === "reveal" ? { method: "POST" } : {};
    const invalidHost = await request(
      route,
      { path: fixture },
      {
        ...options,
        headers: { host: "fixture.example" },
      }
    );
    assert.equal(invalidHost.status, 403);

    const foreignOrigin = await request(
      route,
      { path: fixture },
      {
        ...options,
        headers: { origin: "http://fixture.example" },
      }
    );
    assert.equal(foreignOrigin.status, 403);
  }
});

test("Reveal validates its JSON request before calling Finder", async () => {
  const unsupported = await request("reveal", {}, { method: "POST", body: "file" });
  assert.equal(unsupported.status, 415);

  for (const invalidBody of ["{", "null", '{"path":42}']) {
    const invalid = await request(
      "reveal",
      {},
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: invalidBody,
      }
    );
    assert.equal(invalid.status, 400);
  }
});
