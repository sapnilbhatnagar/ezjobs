#!/usr/bin/env bash
# Agent37 base customer restart hook. Both workers use their own flock.
umask 077
(cd "$HOME/ezjobs" && { nohup bash scripts/backend/run-uk-discovery.sh </dev/null >>worker.log 2>&1 & })
(cd "$HOME/ez-reddit" && { nohup bash run-reddit-agent.sh </dev/null >>launcher.log 2>&1 & })
