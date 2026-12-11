#!/usr/bin/env bash
# M193 s6 (sprites): Windows Chrome on the EliteDesk (real ANGLE D3D11 UHD 630) over CDP; m193-s5-check runs on the box (the dummy
# cluster lives in the accounts db, torn down after). Takes the edesk flock for ONE run. KEYS=<json> OUTBASE=<dir> [QS="base seam"] [EXTRA=...]
{
cd /root/ather-games
exec 8>>.coord/edesk-run.lock
echo "taking edesk lock: $(head -n1 .coord/edesk-run.lock)"
flock -w 2400 8 || { echo "edesk lock wait gave up"; exit 98; }
printf '%s\n' "sprites pid=$$ script=m193-s6 (Windows Chrome cluster seed 1337) started=$(date -u +%FT%TZ)" > .coord/edesk-run.lock
SSH=(ssh -o BatchMode=yes -o ConnectTimeout=10 hp-elitedesk)
"${SSH[@]}" 'mkdir C:\Users\user\serberus\m193 2>nul' >/dev/null 2>&1
scp -q -o BatchMode=yes scripts/m193-win/kill.ps1 hp-elitedesk:C:/Users/user/serberus/m193/
printf '@echo off\r\nstart "" "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" --user-data-dir=%%LOCALAPPDATA%%\\m193-profile --remote-debugging-port=9241 --no-first-run --no-default-browser-check --new-window --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --disable-background-timer-throttling --disable-features=CalculateNativeWinOcclusion --window-position=0,0 --window-size=1936,1032 about:blank\r\n' > /tmp/m193s6-start.cmd
scp -q -o BatchMode=yes /tmp/m193s6-start.cmd hp-elitedesk:C:/Users/user/serberus/m193/start.cmd
"${SSH[@]}" 'schtasks /create /tn M193Chrome /tr C:\Users\user\serberus\m193\start.cmd /sc once /st 00:00 /it /f >nul 2>&1 & schtasks /run /tn M193Chrome >nul'
ssh -o BatchMode=yes -o ExitOnForwardFailure=yes -N -L 9241:127.0.0.1:9241 hp-elitedesk & TUN=$!
ok=0; for i in $(seq 1 30); do sleep 2; if curl -s -m 3 http://127.0.0.1:9241/json/version | grep -q Browser; then ok=1; break; fi; done
if [ $ok = 1 ]; then
  for q in ${QS:-base}; do qq=""; [ "$q" = seam ] && qq="&seamdebug=1"
    echo "=== run $q"
    timeout 1200 npx tsx scripts/m193-s5-check.mts ${URL:-https://ather.games} --connect=http://127.0.0.1:9241 --pair --keys=$KEYS --out="$OUTBASE/$q" ${qq:+--q=$qq} $EXTRA; echo "check rc=$?"
  done
else echo "CDP never answered"; fi
kill $TUN 2>/dev/null
"${SSH[@]}" 'powershell -NoProfile -ExecutionPolicy Bypass -File C:\Users\user\serberus\m193\kill.ps1' | tr -d '\r'
echo RUN_DONE
exit 0; }
