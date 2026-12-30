"== App log"; if (Test-Path shots/app.log) { Get-Content shots/app.log | Select-Object -Last 60 }
"== Windows crash events"
Get-WinEvent -FilterHashtable @{LogName='Application'; ProviderName='Application Error','Windows Error Reporting'; StartTime=(Get-Date).AddMinutes(-15)} -ErrorAction SilentlyContinue | Where-Object Message -match 'Ghost' | Format-List TimeCreated, Message
"== Processes"; Get-Process HomeworkGhost -ErrorAction SilentlyContinue | Format-Table Id, WorkingSet64, Responding
Stop-Process -Name HomeworkGhost -Force -ErrorAction SilentlyContinue; Start-Sleep 3
"== Uninstall"
$dir = Split-Path $env:APP
$p = Start-Process "$dir\Uninstall HomeworkGhost.exe" '/S' -PassThru; [void]$p.WaitForExit(60000); Start-Sleep 12
"app removed: $(-not (Test-Path $env:APP))"
exit 0
