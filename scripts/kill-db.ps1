# Kill any lingering postgres process on port 5433
$pids = (netstat -ano | Select-String ":5433\s+.*LISTENING") -replace '.*\s+(\d+)$','$1' | Sort-Object -Unique
foreach ($p in $pids) {
    $proc = Get-Process -Id $p -ErrorAction SilentlyContinue
    if ($proc) {
        Write-Host "[db-clean] Killing $($proc.ProcessName) PID $p on port 5433"
        taskkill /PID $p /F /T 2>&1 | Out-Null
    }
}
# Also kill any loose postgres.exe
Get-Process -Name "postgres" -ErrorAction SilentlyContinue | ForEach-Object {
    Write-Host "[db-clean] Killing orphaned postgres PID $($_.Id)"
    Stop-Process -Id $_.Id -Force -ErrorAction SilentlyContinue
}
Start-Sleep -Seconds 2
Write-Host "[db-clean] done"
