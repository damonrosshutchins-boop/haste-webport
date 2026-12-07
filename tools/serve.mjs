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

const send = (res, status, headers, body) => {
  res.writeHead(status, headers);
  res.end(body);
};

http
  .createServer((req, res) => {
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
    if (pathname === "/") pathname = "/index.html";

    // Resolve, then confirm the result is genuinely inside ROOT. A plain startsWith() check would
    // also accept a sibling directory that shares the prefix (…/haste-port-evil).
    const file = path.resolve(ROOT, path.normalize(pathname).replace(/^[/\\]+/, ""));
    if (file !== ROOT && !file.startsWith(ROOT + path.sep)) {
      send(res, 403, { "content-type": "text/plain" }, "forbidden");
      return;
    }

    fs.stat(file, (err, stat) => {
      if (err || !stat.isFile()) {
        send(res, 404, { "content-type": "text/plain" }, "not found: " + pathname);
        return;
      }
      const type = TYPES[path.extname(file).toLowerCase()] || "application/octet-stream";
      const headers = {
        "content-type": type,
        "content-length": stat.size,
        "accept-ranges": "bytes",
      };
      if (req.method === "HEAD") {
        send(res, 200, headers);
        return;
      }
      res.writeHead(200, headers);
      fs.createReadStream(file).pipe(res);
    });
  })
  .listen(PORT, HOST, () => {
    console.log(`serving ${ROOT} at http://${HOST}:${PORT}`);
  });
