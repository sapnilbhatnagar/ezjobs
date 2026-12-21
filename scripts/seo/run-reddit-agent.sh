#!/usr/bin/env bash
# Run once immediately and then every eight hours. No overlapping attempts.
set -eu
umask 077
cd "$HOME/ez-reddit"
exec 9>agent.lock
flock -n 9 || exit 0
while true; do
  start=$(date +%s)
  mv -f latest.log previous.log 2>/dev/null || true
  for pause in 0 60 240; do
    sleep "$pause"
    if timeout 180 node --max-old-space-size=96 reddit-agent.ts >>latest.log 2>&1; then break; fi
  done
  left=$((start+28800-$(date +%s)))
  sleep "$((left>0 ? left : 60))"
done
