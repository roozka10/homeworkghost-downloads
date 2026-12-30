$ErrorActionPreference = 'Continue'
"== Website"
foreach ($u in 'https://www.homeworkghost.com/', 'https://www.homeworkghost.com/install?for=windows', 'https://homeworkghost.com/downloads/latest.yml') {
  $r = Invoke-WebRequest $u -SkipHttpErrorCheck; "$($r.StatusCode) $u"
  if ($u -match 'install') { [regex]::Matches($r.Content, 'https?://[^"''\\ <>]+\.exe|/[^"''\\ <>]+\.exe|/(?:api/)?download[^"''\\ <>]*').Value | Sort-Object -Unique | ForEach-Object { "  link: $_" } }
}
"== Download"
$exe = "$env:RUNNER_TEMP\HomeworkGhost-Windows-x64.exe"
Invoke-WebRequest 'https://github.com/roozka10/homeworkghost-downloads/releases/latest/download/HomeworkGhost-Windows-x64.exe' -OutFile $exe
"size $((Get-Item $exe).Length)  sha256 $((Get-FileHash $exe).Hash)"
"signature: $((Get-AuthenticodeSignature $exe).Status)"
"== Defender"
$mp = "$env:ProgramFiles\Windows Defender\MpCmdRun.exe"
if (Test-Path $mp) { & $mp -Scan -ScanType 3 -File $exe -DisableRemediation; "defender exit $LASTEXITCODE" }
"== Install (normal, not silent)"
$t = Get-Date
$p = Start-Process $exe -PassThru
Start-Sleep 4; ./test/screen.ps1 01-installing
$done = $p.WaitForExit(180000)
"finished=$done exit=$($p.ExitCode) seconds=$([int]((Get-Date)-$t).TotalSeconds)"
Start-Sleep 12; ./test/screen.ps1 02-opened-by-installer
Get-Process HomeworkGhost -ErrorAction SilentlyContinue | Format-Table Id, MainWindowTitle, Responding
$app = Get-ChildItem "$env:LOCALAPPDATA\Programs", $env:ProgramFiles -Recurse -Filter HomeworkGhost.exe -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $app) { "APP NOT FOUND"; exit 1 }
"installed at $($app.FullName)"
"APP=$($app.FullName)" >> $env:GITHUB_ENV
"shortcuts:"; Get-ChildItem "$env:USERPROFILE\Desktop", "$env:PUBLIC\Desktop", "$env:APPDATA\Microsoft\Windows\Start Menu" -Recurse -Filter *Ghost*.lnk -ErrorAction SilentlyContinue | ForEach-Object FullName
"login link: $((Get-ItemProperty 'HKCU:\Software\Classes\homeworkghost\shell\open\command' -ErrorAction SilentlyContinue).'(default)')"
Stop-Process -Name HomeworkGhost -Force -ErrorAction SilentlyContinue
exit 0
