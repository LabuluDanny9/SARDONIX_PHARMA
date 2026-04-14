# Démarre l’API (Hypercorn, port 8002) et le front (esbuild, port 5173) dans deux fenêtres PowerShell.
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

$apiDir = Join-Path $root "python-api"
$feDir = Join-Path $root "frontend"

if (-not (Test-Path $apiDir)) { throw "Dossier python-api introuvable : $apiDir" }
if (-not (Test-Path $feDir)) { throw "Dossier frontend introuvable : $feDir" }

$env:API_BIND = "127.0.0.1:8002"
$env:PUBLIC_API_URL = "http://127.0.0.1:8002"

Write-Host "Ouverture : API sur $env:API_BIND, front avec PUBLIC_API_URL=$env:PUBLIC_API_URL" -ForegroundColor Cyan

Start-Process powershell -ArgumentList @(
  "-NoExit", "-Command",
  "Set-Location '$apiDir'; `$env:API_BIND='127.0.0.1:8002'; Write-Host 'API SARDONIX (Ctrl+C pour arrêter)' -ForegroundColor Green; python run_api.py"
)

Start-Sleep -Seconds 2

Start-Process powershell -ArgumentList @(
  "-NoExit", "-Command",
  "Set-Location '$feDir'; `$env:PUBLIC_API_URL='http://127.0.0.1:8002'; Write-Host 'Front (Ctrl+C pour arrêter)' -ForegroundColor Green; npm run dev"
)

Write-Host "Deux fenêtres ont été ouvertes. Ouvrez dans le navigateur l’URL affichée par esbuild (souvent http://127.0.0.1:5173)." -ForegroundColor Yellow
Write-Host "Vérifiez l’API : http://127.0.0.1:8002/docs" -ForegroundColor Yellow
