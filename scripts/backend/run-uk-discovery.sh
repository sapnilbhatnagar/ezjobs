#!/usr/bin/env bash
# Run detached on the dedicated Agent37 base instance. No credentials required.
set -eu
cd "$(dirname "$0")/../.."
umask 077
mkdir -p test-results/uk
dir=test-results/uk
exec 9>"$dir/lock"
flock -n 9 || exit 0
while true; do
  if [ ! -s "$dir/roots.json" ]; then
    if ! bash scripts/backend/directory-inputs.sh "$dir/tmp.json" >"$dir/inputs.log" 2>&1; then
      sleep 3600
      continue
    fi
    mv "$dir/tmp.json" "$dir/roots.json"
  fi
  mv -f "$dir/latest.log" "$dir/previous.log" 2>/dev/null || true
  if timeout 300 node scripts/backend/uk-discovery.ts "$dir/roots.json" "$dir/state.json" scan >"$dir/latest.log" 2>&1; then
    sleep 360
  else
    sleep 1800
  fi
done
