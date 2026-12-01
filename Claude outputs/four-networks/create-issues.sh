#!/usr/bin/env bash
# Opens the "4 devices, 4 networks" issues on GitHub. Needs the gh CLI, logged in with write access.
# Usage: bash create-issues.sh [backend-repo] [web-repo]
set -euo pipefail
BACKEND="${1:-LestathRiveraD/SocketGameServerBackend}"
WEB="${2:-EmmmanuelRCPP/sketchmon}"
HERE="$(cd "$(dirname "$0")" && pwd)"
open_dir() {
  local repo="$1" dir="$2"
  for f in "$dir"/*.md; do
    title="$(head -1 "$f" | sed 's/^# //')"
    tail -n +3 "$f" > "${TMPDIR:-/tmp}/sketchmon-issue.md"
    echo "[$repo] $title"
    gh issue create -R "$repo" --title "$title" --body-file "${TMPDIR:-/tmp}/sketchmon-issue.md"
  done
}
open_dir "$BACKEND" "$HERE/backend"
open_dir "$WEB" "$HERE/web"
