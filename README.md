# Haste — web port (private)

Local mirror of the Haste web port. The build is a Unity WebGL player whose data file is split
into 20 MiB `.partNNN` pieces (Cloudflare Pages' 25 MiB per-file limit); `sw.js` stitches the
pieces back together and gunzips them in the browser, exactly as it does in production.

## Run locally

```sh
node tools/serve.mjs          # http://127.0.0.1:8788
```

First load takes a minute or two: ~1.3 GB is decompressed by the service worker and then cached
in Cache Storage, so later loads start from disk. Needs a WebGL2-capable browser.

## Layout

- `index.html` — page shell, Unity loader, web port UI
- `sw.js` — file manifest, piece stitching, gzip decompression, Cache Storage
- `Build/` — loader, framework, wasm, and the split data file
- `StreamingAssets/Video/` — cutscene webm files (split, range-request aware)
- `StreamingAssets/aa/` — Addressables catalog, settings and bundles
- `tools/` — `mirror.mjs` (re-download assets), `serve.mjs` (static server), `aa.mjs` / `bundles.mjs`

Not for redistribution. Private, personal use only.
