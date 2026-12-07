#!/usr/bin/env bash
# Continues the staged push after the schannel TLS failure, using git's OpenSSL backend.
set -uo pipefail
cd "$(dirname "$0")/.."

NAME="damon"
EMAIL="damonrosshutchins-boop@users.noreply.github.com"
git config http.sslBackend openssl

push_retry() {
  local msg="$1" attempt
  for attempt in 1 2 3 4 5 6; do
    echo "== push attempt $attempt: $msg"
    if git push origin HEAD:main 2>&1 | tail -4; then echo "OK: $msg"; return 0; fi
    sleep 8
  done
  echo "FAILED: $msg"
  return 1
}

push_retry "Haste web port: game data parts 012-023" || exit 1

stage() {
  local msg="$1"; shift
  git add -- "$@"
  if git diff --cached --quiet; then echo "SKIP: $msg"; return 0; fi
  git -c user.name="$NAME" -c user.email="$EMAIL" commit -q -m "$msg"
  push_retry "$msg"
}

slice() {
  local from="$1" to="$2" label="$3" i files=()
  for ((i = from; i <= to; i++)); do files+=("$(printf 'Build/WebBuild.data.unityweb.part%03d' "$i")"); done
  stage "Haste web port: game data $label" "${files[@]}"
}

slice 24 35 "parts 024-035" || exit 1
slice 36 47 "parts 036-047" || exit 1
slice 48 52 "parts 048-052" || exit 1
stage "Haste web port: cutscene video" StreamingAssets/Video || exit 1

echo "ALL PUSHED"
git log --oneline | head -9
