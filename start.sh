#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"
export PORT="${PORT:-80}"
node server.js
