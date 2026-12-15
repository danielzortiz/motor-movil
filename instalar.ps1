# Motor Movil - instalador para Windows (licencia MIT)
# Uso:   powershell -ExecutionPolicy Bypass -File instalar.ps1            (por cable USB)
#        powershell -ExecutionPolicy Bypass -File instalar.ps1 -Wifi      (cable + Wi-Fi con clave)
# Copia Motor Movil a %USERPROFILE%\.motor-agentico\movil\app, lo deja arrancando
# solo al prender el PC (carpeta Inicio) y lo abre ahora. No toca el Motor ni tus claves.
param([switch]$Wifi, [string]$Motor = "", [int]$Puerto = 8187)
$ErrorActionPreference = "Stop"
$aqui = Split-Path -Parent $MyInvocation.MyCommand.Path
$base = Join-Path $env:USERPROFILE ".motor-agentico\movil"
$app  = Join-Path $base "app"

function Paso($t) { Write-Host ""; Write-Host "==> $t" -ForegroundColor Green }

Paso "Buscando Bun"
$bun = Join-Path $env:USERPROFILE ".bun\bin\bun.exe"
if (-not (Test-Path $bun)) { $c = Get-Command bun -ErrorAction SilentlyContinue; if ($c) { $bun = $c.Source } }
if (-not (Test-Path $bun)) {
  Write-Host "No encuentro Bun. Instala primero el Motor Agentico (trae Bun) o Bun: https://bun.sh" -ForegroundColor Yellow
  exit 1
}
Write-Host "Bun: $bun"

Paso "Copiando Motor Movil"
New-Item -ItemType Directory -Force (Join-Path $app "panel") | Out-Null
Copy-Item (Join-Path $aqui "motor-movil.ts") $app -Force
Copy-Item (Join-Path $aqui "panel\index.html") (Join-Path $app "panel") -Force
New-Item -ItemType Directory -Force (Join-Path $app "panel\fuentes") | Out-Null
Copy-Item (Join-Path $aqui "panel\fuentes\*") (Join-Path $app "panel\fuentes") -Force

$extra = @()
if ($Motor) { $extra += @("--motor", "`"$Motor`"") }
if ($Puerto -ne 8187) { $extra += @("--puerto", "$Puerto") }
if ($Wifi) { $extra += "--wifi" }

Paso "Probando que lee tu Motor"
$prueba = & $bun (Join-Path $app "motor-movil.ts") --probar @extra 2>&1 | Out-String
if ($LASTEXITCODE -ne 0) {
  Write-Host $prueba
  Write-Host "No pude leer tu Motor. Pasa su carpeta:  instalar.ps1 -Motor `"C:\ruta\Motor Agentico`"" -ForegroundColor Yellow
  exit 1
}
Write-Host "OK: lei los datos de tu Motor."

Paso "Deteniendo una copia anterior (si habia)"
$pidf = Join-Path $base "motor-movil.pid"
if (Test-Path $pidf) {
  $old = [int](Get-Content $pidf -Raw)
  $p = Get-Process -Id $old -ErrorAction SilentlyContinue
  if ($p -and $p.ProcessName -match "bun") { Stop-Process -Id $old -Force; Start-Sleep 1 }
  Remove-Item $pidf -Force -ErrorAction SilentlyContinue
}

Paso "Dejandolo listo para arrancar solo al prender el PC"
$log = Join-Path $base "motor-movil.log"
$argsTxt = ($extra -join " ")
$cmd = "cmd /c """"$bun"" ""$app\motor-movil.ts"" $argsTxt > ""$log"" 2>&1"""
$vbs = Join-Path ([Environment]::GetFolderPath("Startup")) "Motor Movil.vbs"
$cmdVbs = $cmd -replace '"', '""'
$contenido = "CreateObject(""WScript.Shell"").Run ""$cmdVbs"", 0, False"
[IO.File]::WriteAllText($vbs, $contenido, [Text.Encoding]::Unicode)
Write-Host "Inicio automatico: $vbs"

Paso "Abriendo Motor Movil"
Start-Process wscript.exe -ArgumentList "`"$vbs`""
$ok = $false
for ($i = 0; $i -lt 20; $i++) {
  Start-Sleep -Milliseconds 700
  try { Invoke-WebRequest "http://127.0.0.1:$Puerto/api/datos" -UseBasicParsing -TimeoutSec 3 | Out-Null; $ok = $true; break } catch {}
}
if (-not $ok) { Write-Host "No arranco. Mira el registro: $log" -ForegroundColor Yellow; exit 1 }

& $bun (Join-Path $app "motor-movil.ts") --clave @extra
Write-Host ""
Write-Host "MOTOR MOVIL INSTALADO Y CORRIENDO" -ForegroundColor Green
Write-Host "En este PC:   http://localhost:$Puerto"
Write-Host "Por cable:    conecta el celular (depuracion USB activa) y abre http://localhost:$Puerto en Chrome"
if ($Wifi) { Write-Host "Por Wi-Fi:    escanea el QR que se abre ahora (http://localhost:$Puerto/conectar)" }
else { Write-Host "Por Wi-Fi:    vuelve a instalar con  -Wifi  si lo quieres sin cable" }
Start-Process "http://localhost:$Puerto/conectar"
