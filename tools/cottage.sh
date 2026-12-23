#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
vendor=/opt/bytelight/data/elsewhere/runner
export ELSEWHERE_PLAYWRIGHT="$vendor/node_modules/playwright"
export LD_LIBRARY_PATH="$vendor/libs${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
exec timeout 180 node_modules/.bin/tsx tools/cottage.ts "$@"
