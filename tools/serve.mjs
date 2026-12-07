// Serves the local mirror on loopback. The site's own sw.js stitches the split pieces and gunzips
// the Unity build in the browser, exactly as in production, so this only needs to be static.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

// HASTE_ROOT serves a mirror that lives somewhere else (tools/mirror.mjs <dir>).
const ROOT = path.resolve(process.env.HASTE_ROOT || path.join(import.meta.dirname, ".."));
const PORT = Number(process.env.PORT) || 8788;
const HOST = "127.0.0.1";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webm": "video/webm",
  ".unityweb": "application/octet-stream",
  ".bundle": "application/octet-stream",
  ".bin": "application/octet-stream",
  ".hash": "application/octet-stream",
  ".css": "text/css; charset=utf-8",
  ".ico": "image/x-icon",
};

function send(res, status, headers, body) {
  if (res.headersSent) {
    res.destroy();
    return;
  }
  res.writeHead(status, headers);
  res.end(body);
}

// Returns {start,end}, null when the header is absent/unparseable, or false when unsatisfiable.
// Only the single-range form is supported, which is what media elements and Unity's loader use.
function parseRange(header, size) {
  if (!header) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m) return null;
  const [, from, to] = m;
  if (from === "" && to === "") return null;

  let start;
  let end;
  if (from === "") {
    const suffix = Number(to);
    if (!Number.isFinite(suffix) || suffix <= 0) return false;
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(from);
    end = to === "" ? size - 1 : Math.min(Number(to), size - 1);
  }
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= size) return false;
  return { start, end };
}

function handle(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    send(res, 405, { "content-type": "text/plain", allow: "GET, HEAD" }, "method not allowed");
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, "http://" + HOST).pathname);
  } catch {
    send(res, 400, { "content-type": "text/plain" }, "bad request");
    return;
  }
  // A decoded NUL makes fs.stat() throw synchronously, which would otherwise kill the process.
  if (pathname.includes("\0")) {
    send(res, 400, { "content-type": "text/plain" }, "bad request");
    return;
  }
  if (pathname === "/") pathname = "/index.html";

  // Resolve, then confirm the result is genuinely inside ROOT. A plain startsWith() check would
  // also accept a sibling directory that shares the prefix (…/haste-port-evil).
  const file = path.resolve(ROOT, path.normalize(pathname).replace(/^[/\\]+/, ""));
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) {
    send(res, 403, { "content-type": "text/plain" }, "forbidden");
    return;
  }

  let stat;
  try {
    stat = fs.statSync(file);
  } catch {
    send(res, 404, { "content-type": "text/plain" }, "not found: " + pathname);
    return;
  }
  if (!stat.isFile()) {
    send(res, 404, { "content-type": "text/plain" }, "not found: " + pathname);
    return;
  }

  const range = parseRange(req.headers.range, stat.size);
  if (range === false) {
    send(
      res,
      416,
      { "content-type": "text/plain", "content-range": `bytes */${stat.size}` },
      "range not satisfiable"
    );
    return;
  }

  const start = range ? range.start : 0;
  const end = range ? range.end : stat.size - 1;
  const headers = {
    "content-type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream",
    "content-length": end - start + 1,
    "accept-ranges": "bytes",
    "last-modified": stat.mtime.toUTCString(),
  };
  if (range) headers["content-range"] = `bytes ${start}-${end}/${stat.size}`;

  if (req.method === "HEAD") {
    send(res, range ? 206 : 200, headers);
    return;
  }

  const stream = fs.createReadStream(file, range ? { start, end } : {});
  // A file removed or unreadable between stat and open must not crash the process.
  stream.on("error", () => {
    if (!res.headersSent) send(res, 500, { "content-type": "text/plain" }, "read error");
    else res.destroy();
  });
  res.writeHead(range ? 206 : 200, headers);
  stream.pipe(res);
}

http
  .createServer((req, res) => {
    // Nothing a client sends may take the server down.
    try {
      handle(req, res);
    } catch {
      send(res, 500, { "content-type": "text/plain" }, "server error");
    }
  })
  .listen(PORT, HOST, () => {
    console.log(`serving ${ROOT} at http://${HOST}:${PORT}`);
  });
