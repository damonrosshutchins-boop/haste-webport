#!/usr/bin/env bash
# Pushes the mirror in stages. A single 1.18 GB pack dies on this connection
# ("RPC failed; curl 56 Recv failure"), so each stage commits a slice and pushes it
# on its own, with retries. A failed stage is retried without losing earlier ones.
set -uo pipefail
cd "$(dirname "$0")/.."

REMOTE="https://github.com/damonrosshutchins-boop/haste-webport.git"
NAME="damon"
EMAIL="damonrosshutchins-boop@users.noreply.github.com"

if [ -d .git ]; then mv .git ".git.old.$(date +%s)"; fi
git init -q -b main
git config core.autocrlf false
git config http.postBuffer 524288000
git remote add origin "$REMOTE"

stage() {
  local msg="$1"; shift
  git add -- "$@"
  if git diff --cached --quiet; then echo "SKIP (nothing staged): $msg"; return 0; fi
  git -c user.name="$NAME" -c user.email="$EMAIL" commit -q -m "$msg"
  local attempt
  for attempt in 1 2 3 4; do
    echo "== push attempt $attempt: $msg"
    if git push origin main 2>&1 | tail -4; then
      echo "OK: $msg"
      return 0
    fi
    sleep 5
  done
  echo "FAILED after retries: $msg"
  return 1
}

stage "Haste web port: page shell, loader, service worker and tools" \
  index.html sw.js WebBuild.loader.js .gitignore .gitattributes README.md tools \
  loading-cat.png port-pfp.png StreamingAssets/aa Build/WebBuild.framework.js.unityweb || exit 1

stage "Haste web port: wasm engine" Build/WebBuild.wasm.unityweb || exit 1

for range in "0 0 1" "1 1 1" "2 2 1" "3 3 1" "4 4 1"; do :; done

slice() { # slice <from> <to> <label>
  local from="$1" to="$2" label="$3" i files=()
  for ((i = from; i <= to; i++)); do
    files+=("$(printf 'Build/WebBuild.data.unityweb.part%03d' "$i")")
  done
  stage "Haste web port: game data $label" "${files[@]}"
}

slice 0 11 "parts 000-011" || exit 1
slice 12 23 "parts 012-023" || exit 1
slice 24 35 "parts 024-035" || exit 1
slice 36 47 "parts 036-047" || exit 1
slice 48 52 "parts 048-052" || exit 1

stage "Haste web port: cutscene video" StreamingAssets/Video || exit 1

echo "ALL PUSHED"
git log --oneline | head -8
