#!/usr/bin/env bash
# Pushes this mirror to GitHub in stages.
#
# A single ~1.2 GB push does not survive some connections: it dies part-way with
# "schannel: SEC_E_MESSAGE_ALTERED" or "bad record mac", which is the Windows TLS backend (often
# with antivirus/proxy interception) corrupting large streams. Two things fix it:
#   - git's OpenSSL backend instead of schannel
#   - several smaller commits, each pushed on its own, with retries
#
# Safe to re-run: slices that are already committed still get pushed, so a run interrupted by a
# dead connection is finished by running it again.
set -uo pipefail
cd "$(dirname "$0")/.."

REMOTE="${REMOTE:-origin}"
NAME="$(git config user.name || echo damon)"
EMAIL="$(git config user.email || echo damon@users.noreply.github.com)"

git config http.sslBackend openssl
git config http.postBuffer 524288000

push_retry() {
  local msg="$1" attempt
  for attempt in 1 2 3 4 5 6; do
    echo "== push attempt $attempt: $msg"
    if git push "$REMOTE" HEAD:main 2>&1 | tail -3; then
      echo "OK: $msg"
      return 0
    fi
    sleep 8
  done
  echo "FAILED: $msg"
  return 1
}

# Commits the slice if there is anything new, then always pushes — including when the commit
# already exists from an earlier run whose push did not complete.
stage() {
  local msg="$1"; shift
  # Start from a clean index so a change the user staged by hand is never folded into a slice.
  git reset -q
  if ! git add -- "$@" 2>&1; then
    echo "FAILED to stage (bad pathspec?): $msg"
    return 1
  fi
  if git diff --cached --quiet; then
    echo "-- nothing new to commit: $msg"
  elif ! git -c user.name="$NAME" -c user.email="$EMAIL" commit -q -m "$msg"; then
    echo "FAILED to commit: $msg"
    return 1
  fi
  push_retry "$msg"
}

# Parts are 0-padded three digits, so ranges can be sliced cheaply.
data_slice() {
  local from="$1" to="$2" i files=()
  for ((i = from; i <= to; i++)); do
    files+=("$(printf 'Build/WebBuild.data.unityweb.part%03d' "$i")")
  done
  stage "Haste web port: game data parts $from-$to" "${files[@]}"
}

stage "Haste web port: page shell, loader, service worker and tools" \
  index.html sw.js .gitignore .gitattributes README.md tools \
  loading-cat.png port-pfp.png StreamingAssets/aa Build/WebBuild.loader.js \
  Build/WebBuild.framework.js.unityweb || exit 1
stage "Haste web port: wasm engine" Build/WebBuild.wasm.unityweb || exit 1

data_slice 0 11 || exit 1
data_slice 12 23 || exit 1
data_slice 24 35 || exit 1
data_slice 36 47 || exit 1
data_slice 48 52 || exit 1

stage "Haste web port: cutscene video" StreamingAssets/Video || exit 1

# Only claim success if the remote really has this commit.
local_head="$(git rev-parse HEAD)"
remote_head="$(git ls-remote "$REMOTE" main 2>/dev/null | cut -f1)"
if [ "$local_head" != "$remote_head" ]; then
  echo "NOT PUSHED: local $local_head, remote ${remote_head:-<none>}"
  exit 1
fi
if [ -n "$(git status --porcelain)" ]; then
  echo "UNCOMMITTED OR UNTRACKED WORK REMAINS — not everything is pushed:"
  git status --porcelain | head -10
  exit 1
fi

echo "ALL PUSHED: $remote_head"
