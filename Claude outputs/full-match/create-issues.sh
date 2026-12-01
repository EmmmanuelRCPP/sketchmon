#!/usr/bin/env bash
# Opens the Sketchmon "full 4-player match" issues on GitHub. Needs the gh CLI, logged in.
# Usage: bash create-issues.sh [owner/repo]   (default LestathRiveraD/SocketGameServerBackend)
set -euo pipefail
REPO="${1:-LestathRiveraD/SocketGameServerBackend}"
cd "$(dirname "$0")/issues"
for f in *.md; do
  title="$(head -1 "$f" | sed 's/^# //')"
  tail -n +3 "$f" > /tmp/sketchmon-issue-body.md
  echo "Creating: $title"
  gh issue create -R "$REPO" --title "$title" --body-file /tmp/sketchmon-issue-body.md
done
