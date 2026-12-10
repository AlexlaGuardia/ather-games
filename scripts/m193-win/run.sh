#!/usr/bin/env bash
{
D=/root/ather-games/scripts/m193-win
cd /root/ather-games
exec 8>>.coord/edesk-run.lock
echo "taking edesk lock: $(head -n1 .coord/edesk-run.lock)"
flock -w 1800 8 || { echo "edesk lock wait gave up"; exit 98; }
printf '%s\n' "sprites pid=$$ script=m193-win (Windows Chrome via CDP) started=$(date -u +%FT%TZ)" > .coord/edesk-run.lock
SSH=(ssh -o BatchMode=yes -o ConnectTimeout=10 hp-elitedesk)
"${SSH[@]}" 'mkdir C:\Users\user\serberus\m193 2>nul' >/dev/null 2>&1
scp -q -o BatchMode=yes $D/kill.ps1 $D/start.cmd hp-elitedesk:C:/Users/user/serberus/m193/
"${SSH[@]}" 'schtasks /create /tn M193Chrome /tr C:\Users\user\serberus\m193\start.cmd /sc once /st 00:00 /it /f >nul 2>&1 & schtasks /run /tn M193Chrome'
ssh -o BatchMode=yes -o ExitOnForwardFailure=yes -N -L 9241:127.0.0.1:9241 hp-elitedesk & TUN=$!
echo "tunnel pid $TUN"
ok=0; for i in $(seq 1 30); do sleep 2; if curl -s -m 3 http://127.0.0.1:9241/json/version | grep -q Browser; then ok=1; break; fi; done
curl -s -m 3 http://127.0.0.1:9241/json/version | grep -i browser
if [ $ok = 1 ]; then
  for q in ${QS:-base}; do [ "$q" = base ] && q=""
    echo "=== run q='$q'"
    timeout 1500 npx tsx scripts/m193-win-check.mts --connect=http://127.0.0.1:9241 --out="${OUTBASE:-docs/looks/m193-win-2026-12-10/run}/${q:-base}" ${q:+--q=$q} $EXTRA; echo "check rc=$?"
  done
else echo "CDP never answered"; fi
kill $TUN 2>/dev/null
"${SSH[@]}" 'powershell -NoProfile -ExecutionPolicy Bypass -File C:\Users\user\serberus\m193\kill.ps1' | tr -d '\r'
echo RUN_DONE
exit 0; }
