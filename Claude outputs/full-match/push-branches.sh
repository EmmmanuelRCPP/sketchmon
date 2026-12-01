#!/usr/bin/env bash
# Pushes the 6 stacked branches from backend-full-match.bundle to the backend repo.
# Usage (from this folder): bash push-branches.sh [path-to-a-clone-of-SocketGameServerBackend]
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="${1:-$HERE/SocketGameServerBackend}"
[ -d "$REPO/.git" ] || git clone https://github.com/LestathRiveraD/SocketGameServerBackend "$REPO"
cd "$REPO"
git fetch origin master
git fetch "$HERE/backend-full-match.bundle" 'refs/heads/*:refs/heads/*'
for b in fix/lobby-review-findings feat/prompt-phase feat/draw-rounds feat/battle feat/results-play-again feat/match-forfeit; do
  git push -u origin "$b"
done
echo "Pushed. Open the PRs in order (each one's base is the branch before it); bodies are in prs/."
