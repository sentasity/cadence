#!/usr/bin/env bash
# Package only the committed runtime. Write the gzip stream to stdout.
set -euo pipefail
cd "$(dirname "$0")/.."
git archive --format=tar.gz --prefix=cadence/ HEAD -- \
  LICENSE README.md .claude-plugin plugin.json agents defaults hooks skills templates \
  scripts/{audit-checks,codex-start,migrate-config,notion-read,notion-rest,notion-write,resolve-config}.js \
  scripts/merge-lock.sh scripts/vendor
