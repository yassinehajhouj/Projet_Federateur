<#
.SYNOPSIS  Lance LearnTEA directement sur votre PC (sans Docker), avec un modèle d'IA dans le cloud.
.DESCRIPTION
  Bases SQLite (dossier .\data), stockage vectoriel local, LLM et embeddings via API cloud (clés dans .env.local).
  Démarre : auth :8001, learning :8002, ai :8003, quiz :8004, reco :8005, analytics :8006, frontend :5173.
.EXAMPLE   .\start-local.ps1
.EXAMPLE   .\start-local.ps1 -AdminEmail admin@learntea.local -AdminPassword 'Admin!2026'
.EXAMPLE   .\start-local.ps1 -Stop
.EXAMPLE   .\start-local.ps1 -Reset       # arrête et efface les données locales
#>
param(
    [string]$AdminEmail,
    [string]$AdminPassword,
    [switch]$Stop,
    [switch]$Reset,
    [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'
$Root = $PSScriptRoot
Set-Location $Root
$Py = Join-Path $Root '.venv\Scripts\python.exe'
$Data = Join-Path $Root 'data'
$Logs = Join-Path $Root 'logs'
$PidFile = Join-Path $Root '.pids'
$Url = 'http://localhost:5173'

function Step($m) { Write-Host "`n==> $m" -ForegroundColor Cyan }
function Ok($m)   { Write-Host "    OK  $m" -ForegroundColor Green }
function Warn($m) { Write-Host "    !   $m" -ForegroundColor Yellow }
function Fail($m) { Write-Host "    X   $m" -ForegroundColor Red; exit 1 }
function Run-Native([scriptblock]$c) { $p = $ErrorActionPreference; $ErrorActionPreference = 'Continue'; & $c; $ErrorActionPreference = $p }

function Stop-All {
    if (Test-Path $PidFile) {
        foreach ($id in (Get-Content $PidFile)) { if ($id) { Run-Native { taskkill /PID $id /T /F *> $null } } }
        Remove-Item $PidFile -Force
    }
}

if ($Stop)  { Step 'Arrêt de LearnTEA'; Stop-All; Ok 'Arrêté (données conservées dans .\data)'; exit 0 }
if ($Reset) {
    if ((Read-Host 'Efface TOUTES les données locales (comptes, cours, documents). Taper OUI') -ne 'OUI') { Warn 'Annulé.'; exit 0 }
    Stop-All; Remove-Item $Data, $Logs -Recurse -Force -ErrorAction SilentlyContinue; Ok 'Données effacées'; exit 0
}
Stop-All   # évite les doublons si déjà lancé

# ---------- 1. Python (environnement virtuel) ----------
Step 'Environnement Python'
if (-not (Test-Path $Py)) {
    if (-not (Get-Command python -ErrorAction SilentlyContinue)) { Fail 'Python 3.10+ est requis : https://www.python.org/downloads/' }
    Warn 'Création de .venv et installation des dépendances (première fois seulement)…'
    Run-Native { python -m venv .venv }
    Run-Native { & $Py -m pip install -q -r backend\requirements-local.txt }
    if ($LASTEXITCODE -ne 0) { Fail "Installation des dépendances échouée." }
}
Ok 'Python prêt'

# ---------- 2. Node / frontend ----------
Step 'Frontend (Node)'
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) { Fail 'Node.js est requis : https://nodejs.org' }
if (-not (Test-Path frontend\node_modules)) { Warn 'npm install…'; Push-Location frontend; Run-Native { npm install --no-audit --no-fund }; Pop-Location }
Ok 'Frontend prêt'

# ---------- 3. Secrets (générés une fois, fichier ignoré par git) ----------
Step 'Configuration'
New-Item -ItemType Directory -Force $Data, $Logs | Out-Null
$secretsFile = Join-Path $Root '.env.local'
function New-Secret([int]$n) { -join ((48..57) + (65..90) + (97..122) | Get-Random -Count ([Math]::Min($n, 62)) | ForEach-Object { [char]$_ }) }
if (-not (Test-Path $secretsFile)) {
    @("JWT_SECRET=$(New-Secret 60)", "INTERNAL_TOKEN=$(New-Secret 40)", "DJANGO_SECRET_KEY=$(New-Secret 60)", "LLM_PROVIDER=openai", "LLM_BASE_URL=https://api.openai.com/v1", "LLM_API_KEY=", "LLM_MODEL=gpt-4o-mini", "EMBEDDING_MODEL=text-embedding-3-small") | Set-Content $secretsFile -Encoding ascii
    Ok '.env.local créé (secrets aléatoires)'
}
Get-Content $secretsFile | ForEach-Object { if ($_ -match '^([A-Z_]+)=(.+)$') { Set-Item "env:$($Matches[1])" $Matches[2] } }

$env:USE_SQLITE = '1'; $env:SQLITE_DIR = $Data; $env:DEBUG = '1'; $env:ALLOWED_HOSTS = '*'
$env:CORS_ORIGINS = 'http://localhost:5173'; $env:FRONTEND_URL = $Url
$env:LEARNING_URL = 'http://localhost:8002'; $env:AI_URL = 'http://localhost:8003'
$env:DATA_DIR = $Data
$env:PYTHONUNBUFFERED = '1'; $env:PYTHONUTF8 = '1'
Ok "Données dans $Data"

# ---------- 4. Modèle cloud ----------
Step 'Modèle de langage (cloud)'
$prov = if ($env:LLM_PROVIDER) { $env:LLM_PROVIDER } else { 'openai' }
$key = if ($prov -eq 'anthropic') { $env:ANTHROPIC_API_KEY } else { $env:LLM_API_KEY }
if ($key) { Ok "fournisseur $prov, modèle $(if ($env:LLM_MODEL) { $env:LLM_MODEL } else { 'par défaut' })" }
else { Warn "Aucune clé API dans .env.local (voir .env.example) : l'application démarre mais quiz et assistant IA seront indisponibles." }

# ---------- 5. Migrations ----------
Step 'Bases de données (SQLite)'
foreach ($svc in 'auth_service', 'learning_service') {
    Push-Location (Join-Path $Root "backend\$svc")
    Run-Native { & $Py manage.py migrate --noinput *> (Join-Path $Logs "migrate-$svc.log") }
    $code = $LASTEXITCODE
    Pop-Location
    if ($code -ne 0) { Fail "Migration de $svc échouée — voir logs\migrate-$svc.log" }
    Ok "$svc migré"
}

# ---------- 6. Démarrage des services ----------
Step 'Démarrage des services'
$pids = @()
function Start-Svc($name, $dir, $argList) {
    $p = Start-Process -FilePath $script:Py -ArgumentList $argList -WorkingDirectory (Join-Path $Root $dir) -WindowStyle Hidden -PassThru `
        -RedirectStandardOutput (Join-Path $Logs "$name.log") -RedirectStandardError (Join-Path $Logs "$name.err.log")
    $script:pids += $p.Id
}
Start-Svc 'auth'      'backend\auth_service'      'manage.py runserver 127.0.0.1:8001 --noreload'
Start-Svc 'learning'  'backend\learning_service'  'manage.py runserver 127.0.0.1:8002 --noreload'
Start-Svc 'ai'        'backend\ai_service'        '-m uvicorn app.main:app --host 127.0.0.1 --port 8003'
Start-Svc 'quiz'      'backend\quiz_service'      '-m uvicorn app.main:app --host 127.0.0.1 --port 8004'
Start-Svc 'reco'      'backend\reco_service'      '-m uvicorn app.main:app --host 127.0.0.1 --port 8005'
Start-Svc 'analytics' 'backend\analytics_service' '-m uvicorn app.main:app --host 127.0.0.1 --port 8006'
$npm = (Get-Command npm.cmd).Source
$fe = Start-Process -FilePath $npm -ArgumentList 'run dev -- --host 127.0.0.1' -WorkingDirectory (Join-Path $Root 'frontend') -WindowStyle Hidden -PassThru `
    -RedirectStandardOutput (Join-Path $Logs 'frontend.log') -RedirectStandardError (Join-Path $Logs 'frontend.err.log')
$pids += $fe.Id
$pids | Set-Content $PidFile

# ---------- 7. Attente de disponibilité ----------
Step 'Attente de disponibilité'
$checks = [ordered]@{
    'auth' = 'http://127.0.0.1:8001/health/'; 'learning' = 'http://127.0.0.1:8002/health/'; 'ai' = 'http://127.0.0.1:8003/health'
    'quiz' = 'http://127.0.0.1:8004/health';  'reco' = 'http://127.0.0.1:8005/health';    'analytics' = 'http://127.0.0.1:8006/health'
    'frontend' = 'http://127.0.0.1:5173/'
}
$deadline = (Get-Date).AddMinutes(2); $bad = @()
foreach ($n in $checks.Keys) {
    $up = $false
    while ((Get-Date) -lt $deadline) {
        try { if ((Invoke-WebRequest $checks[$n] -UseBasicParsing -TimeoutSec 3).StatusCode -eq 200) { $up = $true; break } } catch { Start-Sleep 2 }
    }
    if ($up) { Ok $n } else { Warn "$n ne répond pas — voir logs\$n.err.log"; $bad += $n }
}

# ---------- 8. Administrateur (optionnel) ----------
if ($AdminEmail) {
    Step "Administrateur $AdminEmail"
    if (-not $AdminPassword) {
        $sec = Read-Host 'Mot de passe' -AsSecureString
        $AdminPassword = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
    }
    $env:DJANGO_SUPERUSER_EMAIL = $AdminEmail; $env:DJANGO_SUPERUSER_PASSWORD = $AdminPassword
    $env:DJANGO_SUPERUSER_FIRST_NAME = 'Admin'; $env:DJANGO_SUPERUSER_LAST_NAME = 'LearnTEA'
    Push-Location (Join-Path $Root 'backend\auth_service')
    Run-Native { & $Py manage.py createsuperuser --noinput *> $null }
    $code = $LASTEXITCODE
    Pop-Location
    Remove-Item env:DJANGO_SUPERUSER_PASSWORD
    if ($code -eq 0) { Ok 'Administrateur créé' } else { Warn 'Échec (le compte existe peut-être déjà).' }
}

if ($bad.Count) { Write-Host "`n  Démarrage partiel : $($bad -join ', ') en échec. Logs : .\logs" -ForegroundColor Yellow }
Write-Host "`n  LearnTEA est prêt :  $Url" -ForegroundColor Green
Write-Host '  Arrêter : .\start-local.ps1 -Stop      Logs : dossier .\logs' -ForegroundColor DarkGray
if (-not $NoBrowser) { Start-Process $Url }
