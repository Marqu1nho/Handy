#!/usr/bin/env bash
# Update Handful: pull upstream Handy, replay our branches on top, rebuild, reinstall.
# Stops on a rebase conflict and leaves it for you (or Claude) to resolve.
set -euo pipefail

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

make install

echo "Handful updated: upstream $(git rev-parse --short upstream/main), was based on $before."
