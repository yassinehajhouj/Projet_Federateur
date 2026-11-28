<#
.SYNOPSIS  Lance LearnTEA (toute la stack Docker) en une commande.
.EXAMPLE   .\run.ps1                                   # démarre et ouvre http://localhost:8080
.EXAMPLE   .\run.ps1 -AdminEmail admin@learntea.local  # crée aussi un administrateur (mot de passe demandé)
.EXAMPLE   .\run.ps1 -Stop                             # arrête les conteneurs
.EXAMPLE   .\run.ps1 -Reset                            # arrête ET efface toutes les données
.EXAMPLE   .\run.ps1 -Logs ai                          # suit les logs d'un service
#>
param(
    [string]$AdminEmail,
    [switch]$Stop,
    [switch]$Reset,
    [string]$Logs,
    [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$Url = 'http://localhost:8080'

function Step($msg) { Write-Host "`n==> $msg" -ForegroundColor Cyan }
function Ok($msg)   { Write-Host "    OK  $msg" -ForegroundColor Green }
function Warn($msg) { Write-Host "    !   $msg" -ForegroundColor Yellow }
function Fail($msg) { Write-Host "    X   $msg" -ForegroundColor Red; exit 1 }

# Les sorties d'erreur natives (stderr) ne doivent pas interrompre le script.
function Run-Native([scriptblock]$cmd) { $p = $ErrorActionPreference; $ErrorActionPreference = 'Continue'; & $cmd; $ErrorActionPreference = $p }

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { Fail "Docker n'est pas installé : https://www.docker.com/products/docker-desktop" }

# ---------- Commandes simples ----------
if ($Logs)  { Run-Native { docker compose logs -f --tail 100 $Logs }; exit 0 }
if ($Stop)  { Step 'Arrêt de LearnTEA'; Run-Native { docker compose down }; Ok 'Arrêté (données conservées)'; exit 0 }
if ($Reset) {
    $a = Read-Host 'Cela EFFACE toutes les bases (utilisateurs, cours, documents). Taper OUI pour confirmer'
    if ($a -ne 'OUI') { Warn 'Annulé.'; exit 0 }
    Run-Native { docker compose down -v }; Ok 'Données effacées'; exit 0
}

# ---------- 1. Docker Desktop ----------
Step 'Vérification de Docker'
Run-Native { docker info *> $null }
if ($LASTEXITCODE -ne 0) {
    $exe = "$env:ProgramFiles\Docker\Docker\Docker Desktop.exe"
    if (-not (Test-Path $exe)) { Fail 'Docker Desktop est introuvable. Démarrez-le manuellement.' }
    Warn 'Démarrage de Docker Desktop…'
    Start-Process $exe
    $ready = $false
    for ($i = 0; $i -lt 60; $i++) {
        Start-Sleep -Seconds 5
        Run-Native { docker info *> $null }
        if ($LASTEXITCODE -eq 0) { $ready = $true; break }
    }
    if (-not $ready) { Fail "Docker n'a pas démarré après 5 minutes." }
}
Ok 'Docker prêt'

# ---------- 2. Fichier .env (secrets aléatoires générés au premier lancement) ----------
Step 'Configuration (.env)'
if (-not (Test-Path .env)) {
    function New-Secret([int]$n) { -join ((48..57) + (65..90) + (97..122) | Get-Random -Count $n | ForEach-Object { [char]$_ }) }
    $env_ = Get-Content .env.example -Raw
    $env_ = $env_ -replace 'JWT_SECRET=.*',        "JWT_SECRET=$(New-Secret 64)"
    $env_ = $env_ -replace 'INTERNAL_TOKEN=.*',    "INTERNAL_TOKEN=$(New-Secret 40)"
    $env_ = $env_ -replace 'DJANGO_SECRET_KEY=.*', "DJANGO_SECRET_KEY=$(New-Secret 60)"
    $env_ = $env_ -replace 'POSTGRES_PASSWORD=.*', "POSTGRES_PASSWORD=$(New-Secret 20)"
    [IO.File]::WriteAllText("$PWD\.env", $env_)
    Ok '.env créé avec des secrets aléatoires'
} else { Ok '.env existant conservé' }

# ---------- 3. Ollama (LLM + embeddings) ----------
Step 'Vérification du modèle de langage (Ollama)'
$llm = ((Get-Content .env | Where-Object { $_ -match '^LLM_MODEL=' }) -replace 'LLM_MODEL=', '').Trim()
$emb = ((Get-Content .env | Where-Object { $_ -match '^EMBEDDING_MODEL=' }) -replace 'EMBEDDING_MODEL=', '').Trim()
$provider = ((Get-Content .env | Where-Object { $_ -match '^LLM_PROVIDER=' }) -replace 'LLM_PROVIDER=', '').Trim()
if ($provider -eq 'ollama') {
    if (-not (Get-Command ollama -ErrorAction SilentlyContinue)) {
        Warn "Ollama n'est pas installé (https://ollama.com). L'application démarre, mais les quiz et l'assistant IA seront indisponibles."
    } else {
        try { $tags = (Invoke-RestMethod http://localhost:11434/api/tags -TimeoutSec 5).models.name }
        catch { Warn 'Démarrage du serveur Ollama…'; Start-Process ollama -ArgumentList 'serve' -WindowStyle Hidden; Start-Sleep 6; $tags = (Invoke-RestMethod http://localhost:11434/api/tags -TimeoutSec 10).models.name }
        foreach ($m in @($llm, $emb)) {
            if ($tags -notcontains $m -and $tags -notcontains "${m}:latest") { Warn "Téléchargement du modèle $m…"; Run-Native { ollama pull $m } } else { Ok "modèle $m présent" }
        }
    }
} else { Ok "Fournisseur LLM : $provider" }

# ---------- 4. Démarrage de la stack ----------
Step 'Construction et démarrage des services (le premier lancement est long)'
Run-Native { docker compose up --build -d }
if ($LASTEXITCODE -ne 0) { Fail 'docker compose a échoué. Voir : .\run.ps1 -Logs <service>' }

# ---------- 5. Attente de disponibilité ----------
Step 'Attente de disponibilité des services'
$checks = [ordered]@{
    'Passerelle + frontend' = "$Url/"
    'auth'      = 'http://localhost:8001/health/'
    'learning'  = 'http://localhost:8002/health/'
    'ai'        = 'http://localhost:8003/health'
    'quiz'      = 'http://localhost:8004/health'
    'reco'      = 'http://localhost:8005/health'
    'analytics' = 'http://localhost:8006/health'
}
$deadline = (Get-Date).AddMinutes(4)
foreach ($name in $checks.Keys) {
    $up = $false
    while ((Get-Date) -lt $deadline) {
        try { if ((Invoke-WebRequest $checks[$name] -UseBasicParsing -TimeoutSec 4).StatusCode -eq 200) { $up = $true; break } } catch { Start-Sleep 3 }
    }
    if ($up) { Ok $name } else { Warn "$name ne répond pas — voir : .\run.ps1 -Logs $($name -replace ' .*','')" }
}

# ---------- 6. Administrateur (optionnel) ----------
if ($AdminEmail) {
    Step "Création de l'administrateur $AdminEmail"
    $sec = Read-Host 'Mot de passe (8+ car., majuscule, minuscule, chiffre, spécial)' -AsSecureString
    $pwd_ = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
    Run-Native { docker compose exec -T -e DJANGO_SUPERUSER_EMAIL=$AdminEmail -e DJANGO_SUPERUSER_PASSWORD=$pwd_ `
        -e DJANGO_SUPERUSER_FIRST_NAME=Admin -e DJANGO_SUPERUSER_LAST_NAME=LearnTEA auth python manage.py createsuperuser --noinput }
    if ($LASTEXITCODE -eq 0) { Ok 'Administrateur créé' } else { Warn "Échec (le compte existe peut-être déjà)." }
}

Write-Host "`n  LearnTEA est prêt :  $Url" -ForegroundColor Green
Write-Host '  Arrêter : .\run.ps1 -Stop     Logs : .\run.ps1 -Logs ai     Admin : .\run.ps1 -AdminEmail vous@mail.com' -ForegroundColor DarkGray
if (-not $NoBrowser) { Start-Process $Url }
