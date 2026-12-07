# Haste — web port (private)

Local mirror of the Haste web port. Not for redistribution; private, personal use only.

The build is a Unity WebGL player served through a service worker. The ~1 GB data file is split
into 20 MiB `.partNNN` pieces (the host caps files at 25 MiB) and `sw.js` stitches the pieces back
together and gunzips them in the browser — the same code path as production, unchanged.

## Run locally

```sh
node tools/serve.mjs              # http://127.0.0.1:8788
PORT=9000 node tools/serve.mjs    # different port
HASTE_ROOT=/path/to/copy node tools/serve.mjs   # serve a mirror that lives elsewhere
```

The page only works through the service worker: requests for the unsplit names
(`Build/WebBuild.data.unityweb`, `StreamingAssets/Video/*.webm`) are answered by `sw.js`, which
assembles them from the `.partNNN` files. So `127.0.0.1` is required (a `file://` page cannot
register one), and the first load is slow: ~1.3 GB is decompressed and then cached in Cache
Storage, so later loads start from disk. A WebGL2 browser is required.

The server supports `Range` requests (206 with `Content-Range`), so media can be scrubbed directly
as well as through the service worker.

## Re-downloading the build

```sh
node tools/mirror.mjs                    # refresh this directory
node tools/mirror.mjs /path/to/copy      # or mirror into a clean directory
HASTE_ORIGIN=https://other.example node tools/mirror.mjs   # different source deployment
```

Two things make a naive download wrong, and `mirror.mjs` handles both:

- **The host answers every unknown path with `index.html`** (SPA fallback, HTTP 200). A blind
  download happily saves HTML under a `.js` or `.bundle` name, and the build only breaks later
  inside Unity. Every file is validated by content type before it is written.
- **The piece manifest in `sw.js` is not the whole build.** `Build/WebBuild.loader.js` and the
  Addressables content (`StreamingAssets/aa/`) are served as plain files and are not listed there.
  The tool fetches the loader explicitly and resolves the bundles by walking the Addressables
  catalog, so a fresh mirror is complete rather than booting to a dead canvas.

The split pieces are skipped when the file on disk already has the exact expected size. The small
files (page shell, loader, images, Addressables content) are re-fetched every run, because their
size alone does not prove their content. Writes are atomic, and a non-zero exit status lists
whatever failed.

## Layout

- `index.html` — page shell, Unity loader, web-port UI
- `sw.js` — file manifest, piece stitching, gzip decompression, Cache Storage
- `Build/` — Unity loader, framework, wasm, and the split data file
- `StreamingAssets/Video/` — cutscene webm files (split, range-request aware)
- `StreamingAssets/aa/` — Addressables catalog, settings and bundles
- `tools/serve.mjs` — loopback static server (Range, HEAD, no traversal)
- `tools/mirror.mjs` — re-download the build
- `tools/push-staged.sh` — staged push for a slow/unstable connection; safe to re-run and only
  reports success after confirming the remote head matches

## Pushing

A single ~1.2 GB push dies part-way on some connections (`schannel: SEC_E_MESSAGE_ALTERED`, or
`bad record mac` under OpenSSL — TLS interception corrupting a large stream). `push-staged.sh`
works around it with git's OpenSSL backend, ~240 MB commits pushed one at a time, and retries per
stage; re-running it finishes an interrupted push.
