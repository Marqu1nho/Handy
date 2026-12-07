#!/usr/bin/env bash
# Update Handful: pull upstream Handy, replay our branches on top, rebuild, reinstall.
# Stops on a rebase conflict and leaves it for you (or Claude) to resolve.
set -euo pipefail

export PATH="/opt/homebrew/opt/rustup/bin:$PATH"
export CMAKE_POLICY_VERSION_MINIMUM=3.5
cd "$(dirname "$0")/.."

if [ -n "$(git status --porcelain)" ]; then
  echo "Uncommitted changes; commit or stash them first." >&2
  exit 1
fi

before=$(git merge-base feat/word-count-wpm upstream/main | cut -c1-8)
git fetch upstream

git checkout -q feat/word-count-wpm
git rebase upstream/main
git checkout -q personal/stats-extras
git rebase feat/word-count-wpm

# Our own fork: rewriting these branches after a rebase is expected.
git push -q --force-with-lease origin feat/word-count-wpm personal/stats-extras

bun install --silent
bun run tauri build --bundles app --config '{"bundle":{"createUpdaterArtifacts":false}}'

osascript -e 'quit app "Handful"' || true
sleep 2
ditto src-tauri/target/release/bundle/macos/Handful.app /Applications/Handful.app
open /Applications/Handful.app

echo "Handful updated: upstream $(git rev-parse --short upstream/main), was based on $before."
