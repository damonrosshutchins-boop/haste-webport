import fs from "node:fs";
import path from "node:path";
const ORIGIN = "https://hastewebport.pages.dev";
const found = JSON.parse(fs.readFileSync("tools/bundles.json", "utf8"));
const extra = ["StreamingAssets/aa/settings.json", "StreamingAssets/aa/catalog.bin", "StreamingAssets/aa/catalog.hash"];
let total = 0, n = 0;
async function grab(rel) {
  const dest = path.join(".", rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const r = await fetch(`${ORIGIN}/${rel.split("/").map(encodeURIComponent).join("/")}`);
  const buf = Buffer.from(await r.arrayBuffer());
  if (!r.ok || (r.headers.get("content-type") || "").includes("text/html")) throw new Error(`bad response for ${rel}`);
  fs.writeFileSync(dest, buf);
  total += buf.length; n++;
  console.log(`ok ${rel} (${buf.length} bytes)`);
}
for (const e of extra) await grab(e);
for (const f of found) await grab(f.url);
console.log(`\n${n} files, ${(total / 1048576).toFixed(2)} MiB`);
