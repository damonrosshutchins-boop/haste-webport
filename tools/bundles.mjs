import fs from "node:fs";
const ORIGIN = "https://hastewebport.pages.dev";
const b = fs.readFileSync("StreamingAssets/aa/catalog.bin");
const runs = b.toString("latin1").match(/[\x20-\x7e]{4,}/g) || [];
const names = [...new Set(runs.map(s => (s.match(/[A-Za-z0-9_().\-]+\.bundle/) || [])[0]).filter(Boolean))];
console.log(`catalog lists ${names.length} distinct bundle names`);
const bases = ["StreamingAssets/aa/", "StreamingAssets/aa/StandaloneWindows64/", "StreamingAssets/aa/WebGL/"];
const found = [];
for (const n of names) {
  let hit = null;
  for (const base of bases) {
    const r = await fetch(`${ORIGIN}/${base}${encodeURIComponent(n)}`, { method: "HEAD" });
    const ct = r.headers.get("content-type") || "";
    if (r.ok && !ct.includes("text/html")) { hit = { url: `${base}${n}`, len: Number(r.headers.get("content-length") || 0) }; break; }
  }
  console.log(`${hit ? "OK  " : "MISS"} ${n}${hit ? ` -> ${hit.url} (${(hit.len/1048576).toFixed(1)} MiB)` : ""}`);
  if (hit) found.push(hit);
}
fs.writeFileSync("tools/bundles.json", JSON.stringify(found, null, 2));
console.log(`found ${found.length}/${names.length}, total ${(found.reduce((a,f)=>a+f.len,0)/1048576).toFixed(1)} MiB`);
