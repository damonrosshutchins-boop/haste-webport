// Mirrors https://hastewebport.pages.dev using the manifest the site's own service worker ships.
// Writes the exact production paths (Build/*.partNNN, StreamingAssets/...), so the site's real
// sw.js can stitch and decompress them locally with no changes.
import fs from "node:fs";
import path from "node:path";

const ORIGIN = "https://hastewebport.pages.dev";
const ROOT = path.resolve(import.meta.dirname, "..");
const CONCURRENCY = 5;

const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
const marker = "const FILES = ";
const start = sw.indexOf(marker) + marker.length;
const end = sw.indexOf("};\n", start) + 1;
if (start < marker.length) throw new Error("FILES manifest not found in sw.js");
const FILES = JSON.parse(sw.slice(start, end));

const jobs = [];
for (const [rel, info] of Object.entries(FILES)) {
  const parts = info.parts
    ? Array.from({ length: info.parts }, (_, i) => rel + ".part" + String(i).padStart(3, "0"))
    : [rel];
  parts.forEach((relPath, i) => {
    const expected = info.parts
      ? (i < info.parts - 1 ? info.chunk : info.size - info.chunk * (info.parts - 1))
      : info.size;
    jobs.push({ relPath, expected });
  });
}

const SIMPLE = ["index.html", "sw.js", "loading-cat.png", "port-pfp.png"];

let done = 0;
let failed = 0;
const totalBytes = jobs.reduce((a, j) => a + j.expected, 0);

function human(n) {
  return (n / 1024 / 1024).toFixed(1) + " MiB";
}

async function fetchTo(relPath, expected) {
  const dest = path.join(ROOT, relPath);
  if (fs.existsSync(dest) && fs.statSync(dest).size === expected) {
    done++;
    return;
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(ORIGIN + "/" + relPath.split("/").map(encodeURIComponent).join("/"));
      if (!res.ok) throw new Error("HTTP " + res.status);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length !== expected) throw new Error(`size ${buf.length} != ${expected}`);
      fs.writeFileSync(dest, buf);
      done++;
      if (done % 10 === 0) console.log(`[${done}/${jobs.length}] ${relPath} ${human(expected)}`);
      return;
    } catch (err) {
      if (attempt === 3) {
        failed++;
        console.error(`FAIL ${relPath}: ${err.message}`);
        return;
      }
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
  }
}

async function pool(items, n, fn) {
  let i = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < items.length) {
        const item = items[i++];
        await fn(item);
      }
    })
  );
}

const t0 = Date.now();
console.log(`mirroring ${jobs.length} files, ${human(totalBytes)} total`);

await pool(jobs, CONCURRENCY, (j) => fetchTo(j.relPath, j.expected));

for (const relPath of SIMPLE) {
  if (fs.existsSync(path.join(ROOT, relPath))) continue;
  const res = await fetch(ORIGIN + "/" + relPath);
  fs.writeFileSync(path.join(ROOT, relPath), Buffer.from(await res.arrayBuffer()));
}

console.log(`finished in ${((Date.now() - t0) / 1000).toFixed(1)}s — ok:${done} failed:${failed}`);
if (failed) process.exitCode = 1;
