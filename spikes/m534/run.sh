#!/bin/bash
# M534 (a) spike runner: one variant = server + 90 bots, both foreground-capped. Usage: run.sh A [secs] [netns]
{
V=${1:-A}; S=${2:-90}; NS=${3:-}; PORT=${PORT:-47534}
D=$(cd "$(dirname "$0")" && pwd)
EX=""; [ -n "$NS" ] && EX="ip netns exec $NS"
$EX timeout $((S+40)) node "$D/server.mjs" --variant $V --port $PORT --secs $S & SP=$!
sleep 1
$EX timeout $((S+40)) node "$D/bot.mjs" --variant $V --port $PORT --n 90 --secs $((S+20)) & BP=$!
wait $SP; wait $BP
exit 0
}
