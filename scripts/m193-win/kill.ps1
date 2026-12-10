$p = Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" | Where-Object { $_.CommandLine -like '*m193-profile*' -and $_.CommandLine -notlike '*--type=*' }
$p | ForEach-Object { "killing $($_.ProcessId)"; Stop-Process -Id $_.ProcessId -ErrorAction SilentlyContinue }
schtasks /delete /tn M193Chrome /f 2>$null | Out-Null
