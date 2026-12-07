// Mirrors the Haste web port into a local directory. HASTE_ORIGIN overrides the source deployment.
//
// The site is a Unity WebGL player served through a service worker: the ~1 GB data file is split
// into 20 MiB `.partNNN` pieces, and sw.js stitches + gunzips them in the browser. Mirroring the
// exact production paths means the site's real service worker works unchanged.
//
// Two things make a naive download wrong, and both are handled here:
//   1. Production answers every unknown path with index.html (SPA fallback, HTTP 200). Downloading
//      blindly saves HTML under a .js/.bundle name, and the build only fails later inside Unity.
//      Every file below is therefore validated by content type (and a marker where useful).
//   2. The piece manifest in sw.js does not list everything the game needs. The Unity loader
//      (Build/WebBuild.loader.js) and the Addressables content (StreamingAssets/aa/*) are served
//      as plain files and must be discovered separately, or the game boots to a dead canvas.
//
// Usage: node tools/mirror.mjs [outputDir]     (default: the repo root)
//   HASTE_ORIGIN=https://... node tools/mirror.mjs   to mirror a different deployment
import fs from "node:fs";
import path from "node:path";

const ORIGIN = (process.env.HASTE_ORIGIN || "https://hastewebport.pages.dev").replace(/\/+$/, "");
const OUT = path.resolve(process.argv[2] || path.join(import.meta.dirname, ".."));
const CONCURRENCY = 5;
const AA = "StreamingAssets/aa";

const human = (n) => (n / 1048576).toFixed(1) + " MiB";
const urlFor = (rel) => ORIGIN + "/" + rel.split("/").map(encodeURIComponent).join("/");

let saved = 0;
let skipped = 0;
let bytes = 0;
const failed = [];

async function fetchWithRetry(rel, attempts = 3) {
  let lastErr;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const res = await fetch(urlFor(rel));
      if (!res.ok) throw new Error("HTTP " + res.status);
      const buf = Buffer.from(await res.arrayBuffer());
      return { buf, type: res.headers.get("content-type") || "" };
    } catch (err) {
      lastErr = err;
      if (attempt < attempts) await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
  }
  throw lastErr;
}

// Validates, then writes atomically so an interrupted run never leaves a truncated asset behind.
// Large pieces are skipped when the file already has the exact expected size; the small files
// are always re-checked, since their size alone is not proof of content.
async function grab(rel, { allowHtml = false, marker = null, expectedSize = null, quiet = false } = {}) {
  const dest = path.join(OUT, rel);
  if (expectedSize != null && fs.existsSync(dest) && fs.statSync(dest).size === expectedSize) {
    skipped++;
    return null;
  }

  const { buf, type } = await fetchWithRetry(rel);
  if (!allowHtml && type.includes("text/html")) {
    throw new Error(`missing upstream (served SPA fallback HTML): ${rel}`);
  }
  if (expectedSize != null && buf.length !== expectedSize) {
    throw new Error(`wrong size for ${rel}: got ${buf.length}, expected ${expectedSize}`);
  }
  if (marker && !buf.toString("latin1").includes(marker)) {
    throw new Error(`unexpected content for ${rel} (marker ${JSON.stringify(marker)} not found)`);
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const tmp = dest + ".part";
  fs.writeFileSync(tmp, buf);
  replaceWithRetry(tmp, dest);
  saved++;
  bytes += buf.length;
  if (!quiet && saved % 15 === 0) console.log(`  ${saved} files, ${human(bytes)}`);
  return buf;
}

// For callers that need the bytes back: a skipped file has no buffer, and that must be an error
// rather than a null that gets dereferenced later.
// A dropped HEAD is indistinguishable from "this file is not deployed", so it is retried; if it
// still fails the run reports a failure rather than a quietly smaller mirror.
async function probe(url) {
  let lastErr;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { method: "HEAD" });
      return { ok: res.ok, type: res.headers.get("content-type") || "" };
    } catch (err) {
      lastErr = err;
      if (attempt < 3) await new Promise((r) => setTimeout(r, 500 * attempt));
    }
  }
  throw lastErr;
}

async function grabBody(rel, opts = {}) {
  const buf = await grab(rel, opts);
  if (!buf) throw new Error(`no contents returned for ${rel}`);
  return buf;
}

// Windows can refuse to replace an existing file (EPERM/EBUSY) when something else has it open —
// a browser, the local server, or a scanner. Retry, then fall back to removing the destination
// first, which succeeds in cases where replace-existing is rejected. No temp file is ever left.
function replaceWithRetry(tmp, dest) {
  let lastErr;
  for (let attempt = 1; attempt <= 6; attempt++) {
    try {
      fs.renameSync(tmp, dest);
      return;
    } catch (err) {
      lastErr = err;
      if (err.code === "EPERM" || err.code === "EACCES" || err.code === "EBUSY") {
        try {
          fs.rmSync(dest, { force: true, maxRetries: 3 });
          fs.renameSync(tmp, dest);
          return;
        } catch {
          /* still busy; wait and try again */
        }
      }
      if (attempt < 6) {
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100 * attempt);
      }
    }
  }
  fs.rmSync(tmp, { force: true });
  throw lastErr;
}

async function attempt(label, fn) {
  try {
    await fn();
  } catch (err) {
    failed.push(`${label}: ${err.message}`);
    console.error(`FAIL ${label}: ${err.message}`);
  }
}

async function pool(items, n, fn) {
  let i = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < items.length) await fn(items[i++]);
    })
  );
}

// The service worker carries the authoritative list of split files and their exact byte sizes.
function parseManifest(swText) {
  const markerText = "const FILES = ";
  const start = swText.indexOf(markerText) + markerText.length;
  if (start < markerText.length) throw new Error("no FILES manifest in sw.js");
  const end = swText.indexOf("};\n", start) + 1;
  return JSON.parse(swText.slice(start, end));
}

async function mirrorSplitFiles() {
  const swBuf = await grabBody("sw.js", { marker: "const FILES =" });
  const FILES = parseManifest(swBuf.toString("utf8"));

  const jobs = [];
  for (const [rel, info] of Object.entries(FILES)) {
    const pieces = info.parts
      ? Array.from({ length: info.parts }, (_, i) => rel + ".part" + String(i).padStart(3, "0"))
      : [rel];
    pieces.forEach((relPath, i) => {
      const expected = info.parts
        ? i < info.parts - 1
          ? info.chunk
          : info.size - info.chunk * (info.parts - 1)
        : info.size;
      jobs.push({ relPath, expected });
    });
  }

  console.log(`split files: ${jobs.length} pieces, ${human(jobs.reduce((a, j) => a + j.expected, 0))}`);
  await pool(jobs, CONCURRENCY, (job) =>
    attempt(job.relPath, () => grab(job.relPath, { expectedSize: job.expected, quiet: true }))
  );
}

async function mirrorAddressables() {
  await grab(`${AA}/settings.json`, { marker: "m_CatalogLocations" });
  const catalog = await grabBody(`${AA}/catalog.bin`);
  await grab(`${AA}/catalog.hash`);

  const printable = catalog.toString("latin1").match(/[\x20-\x7e]{4,}/g) || [];
  const names = [
    ...new Set(
      printable.map((s) => (s.match(/[A-Za-z0-9_().\-]+\.bundle/) || [])[0]).filter(Boolean)
    ),
  ];

  // The catalog carries a RuntimePath placeholder plus the platform folder it was built for,
  // and lists both hashed and plain names; only some of those exist upstream.
  const bases = [`${AA}/`, `${AA}/StandaloneWindows64/`, `${AA}/WebGL/`];
  let found = 0;

  for (const name of names) {
    let located = null;
    let probeError = null;
    for (const base of bases) {
      try {
        const head = await probe(urlFor(base + name));
        if (head.ok && !head.type.includes("text/html")) {
          located = base + name;
          break;
        }
      } catch (err) {
        probeError = err;
      }
    }
    if (!located) {
      // The catalog lists both hashed and plain variants, so "not deployed" is normal; being
      // unable to check at all is not, and must not pass as a clean run.
      if (probeError) {
        failed.push(`${name}: could not be probed (${probeError.message})`);
        console.error(`FAIL probe ${name}: ${probeError.message}`);
      }
      continue;
    }
    // Count only what actually landed: a failed write must not be reported as resolved.
    try {
      await grab(located, { quiet: true });
      found++;
    } catch (err) {
      failed.push(`${located}: ${err.message}`);
      console.error(`FAIL ${located}: ${err.message}`);
    }
  }

  if (!found) throw new Error("catalog listed no bundles that exist upstream");
  console.log(`addressables: ${found} of ${names.length} catalog names resolved`);
}

console.log(`mirroring ${ORIGIN} -> ${OUT}`);
const t0 = Date.now();

await attempt("page shell", () =>
  grab("index.html", { allowHtml: true, marker: "WebBuild.loader.js" })
);
// Separate attempts: one missing image must not skip the other.
await attempt("loading image", () => grab("loading-cat.png"));
await attempt("avatar image", () => grab("port-pfp.png"));
// Served as a plain file by production; without it the page 404s and never starts Unity.
await attempt("unity loader", () => grab("Build/WebBuild.loader.js", { marker: "createUnityInstance" }));

await attempt("split files", mirrorSplitFiles);
await attempt("addressables", mirrorAddressables);

const seconds = ((Date.now() - t0) / 1000).toFixed(1);
console.log(`\nwrote ${saved} files (${human(bytes)}), skipped ${skipped} already present, in ${seconds}s`);
if (failed.length) {
  console.error(`\n${failed.length} failure(s):`);
  for (const f of failed) console.error("  " + f);
  process.exitCode = 1;
}
