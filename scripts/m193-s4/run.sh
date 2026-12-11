#!/usr/bin/env bash
# M193 s4 runner: Windows Chrome on the EliteDesk (interactive session, Alex's monitor) per launch VARIANT, the desk check over
# CDP, then Chrome closed. Takes the edesk flock.  VARIANTS="default angle-gl no-gpu-comp" OUTBASE=... KEYS=<json> scripts/m193-s4/run.sh
{
D=/root/ather-games/scripts/m193-s4
cd /root/ather-games
exec 8>>.coord/edesk-run.lock
echo "taking edesk lock: $(head -n1 .coord/edesk-run.lock)"
flock -w 1800 8 || { echo "edesk lock wait gave up"; exit 98; }
printf '%s\n' "sprites pid=$$ script=m193-s4 (Windows Chrome desktop capture) started=$(date -u +%FT%TZ)" > .coord/edesk-run.lock
SSH=(ssh -o BatchMode=yes -o ConnectTimeout=10 hp-elitedesk)
scp -q -o BatchMode=yes $D/shot.ps1 $D/shot.cmd /root/ather-games/scripts/m193-win/kill.ps1 hp-elitedesk:C:/Users/user/serberus/m193/
"${SSH[@]}" 'schtasks /create /tn M193Shot /tr C:\Users\user\serberus\m193\shot.cmd /sc once /st 00:00 /it /f >nul 2>&1' 
for v in ${VARIANTS:-default}; do
  case $v in
    default) F="";;
    angle-gl) F="--use-angle=gl";;
    no-gpu-comp) F="--disable-gpu-compositing";;
    no-dcomp) F="--disable-direct-composition";;
    *) F="$v";;
  esac
  echo "=== variant $v flags '$F' q='${QS:-}'"
  printf '@echo off\r\nstart "" "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" --user-data-dir=%%LOCALAPPDATA%%\\m193-profile --remote-debugging-port=9241 --no-first-run --no-default-browser-check --new-window --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --disable-background-timer-throttling --disable-features=CalculateNativeWinOcclusion --window-position=0,0 --window-size=1936,960 %s about:blank\r\n' "$F" > /tmp/m193s4-start.cmd
  scp -q -o BatchMode=yes /tmp/m193s4-start.cmd hp-elitedesk:C:/Users/user/serberus/m193/start.cmd
  "${SSH[@]}" 'schtasks /create /tn M193Chrome /tr C:\Users\user\serberus\m193\start.cmd /sc once /st 00:00 /it /f >nul 2>&1 & schtasks /run /tn M193Chrome >nul'
  ssh -o BatchMode=yes -o ExitOnForwardFailure=yes -N -L 9241:127.0.0.1:9241 hp-elitedesk & TUN=$!
  ok=0; for i in $(seq 1 30); do sleep 2; if curl -s -m 3 http://127.0.0.1:9241/json/version | grep -q Browser; then ok=1; break; fi; done
  if [ $ok = 1 ]; then
    timeout 900 npx tsx scripts/m193-s4-desk-check.mts --connect=http://127.0.0.1:9241 --out="${OUTBASE:-docs/looks/m193-s4-2026-12-11}/$v${TAG:+-$TAG}" --priv=/tmp/m193s4-priv --keys="$KEYS" ${INNER:+--inner=$INNER} ${QS:+--q=$QS}; echo "check rc=$?"
  else echo "CDP never answered"; fi
  kill $TUN 2>/dev/null
  "${SSH[@]}" 'powershell -NoProfile -ExecutionPolicy Bypass -File C:\Users\user\serberus\m193\kill.ps1' | tr -d '\r'
  sleep 3
done
"${SSH[@]}" 'schtasks /delete /tn M193Shot /f >nul 2>&1'
rm -rf /tmp/m193s4-priv
echo RUN_DONE
exit 0; }
