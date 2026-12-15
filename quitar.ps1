# Motor Movil - desinstalar (deja tu Motor Agentico intacto)
$base = Join-Path $env:USERPROFILE ".motor-agentico\movil"
$pidf = Join-Path $base "motor-movil.pid"
if (Test-Path $pidf) {
  $p = Get-Process -Id ([int](Get-Content $pidf -Raw)) -ErrorAction SilentlyContinue
  if ($p -and $p.ProcessName -match "bun") { Stop-Process -Id $p.Id -Force }
}
$bun = Join-Path $env:USERPROFILE ".bun\bin\bun.exe"
$ts = Join-Path $base "app\motor-movil.ts"
if ((Test-Path $bun) -and (Test-Path $ts)) { & $bun $ts --limpiar 2>$null | Out-Null }
Remove-Item (Join-Path ([Environment]::GetFolderPath("Startup")) "Motor Movil.vbs") -Force -ErrorAction SilentlyContinue
Remove-Item $base -Recurse -Force -ErrorAction SilentlyContinue
Write-Host "Motor Movil quitado. Tu Motor Agentico sigue igual." -ForegroundColor Green
