param([switch]$WithDatabase)
$ErrorActionPreference = 'Stop'

$script:RepoRoot = Split-Path -Parent $PSScriptRoot
if ($script:RepoRoot -notlike 'D:\*') { throw 'Use the project on D:' }
$script:NodeHome = Join-Path $script:RepoRoot 'tools\node-v24.24.0\node-v24.24.0-win-x64'
$env:TEMP = $env:TMP = Join-Path $script:RepoRoot '.cache\tmp'
New-Item -ItemType Directory -Force -Path $env:TEMP | Out-Null
$env:NPM_CONFIG_PREFIX = Join-Path $script:RepoRoot '.cache\npm-global'
$env:MAVEN_OPTS = "-Djava.io.tmpdir=$env:TEMP -Duser.home=$script:RepoRoot\.cache"
$script:JavaHome = Join-Path $script:RepoRoot 'tools\corretto-25\jdk25.0.5_1'
$script:PostgresHome = Join-Path $script:RepoRoot 'tools\postgresql-17.12\pgsql'

if (-not (Test-Path -LiteralPath (Join-Path $script:NodeHome 'node.exe'))) {
    throw "Project-local Node.js is missing at $script:NodeHome"
}
if (-not (Test-Path -LiteralPath (Join-Path $script:JavaHome 'bin\javac.exe'))) {
    throw "Project-local JDK is missing at $script:JavaHome"
}
if (-not (Test-Path -LiteralPath (Join-Path $script:PostgresHome 'bin\psql.exe'))) {
    throw "Project-local PostgreSQL client is missing at $script:PostgresHome"
}

$env:JAVA_HOME = $script:JavaHome
$env:PGDATA = Join-Path $script:RepoRoot 'data\postgres'
$env:PGHOST = '127.0.0.1'
$env:PGPORT = '5432'
$env:PATH = "$script:NodeHome;$script:JavaHome\bin;$script:PostgresHome\bin;$env:PATH"
$env:NPM_CONFIG_CACHE = Join-Path $script:RepoRoot '.cache\npm'
$env:MAVEN_USER_HOME = Join-Path $script:RepoRoot '.cache\maven-wrapper'
$env:MAVEN_ARGS = "-Dmaven.repo.local=$(Join-Path $script:RepoRoot '.cache\maven-repo')"

$script:LocalEnvironment = Join-Path $script:RepoRoot 'data\local-env.ps1'
$firebasePath = Join-Path $script:RepoRoot 'data\firebase.json'
if ($WithDatabase -and (Test-Path $firebasePath)) {
    $firebase = Get-Content $firebasePath -Raw | ConvertFrom-Json
    $env:RG_FIREBASE_PROJECT=$firebase.projectId
    $env:RG_FIREBASE_APP=$firebase.appId
    $env:RG_FIREBASE_KEY=$firebase.apiKey
}
if ($WithDatabase -and (Test-Path -LiteralPath $script:LocalEnvironment)) {
    Get-Content -LiteralPath $script:LocalEnvironment | ForEach-Object {
        if ($_ -match "^\x24env:(SPRING_DATASOURCE_(?:URL|USERNAME|PASSWORD)) = '([^']+)'$") {
            [Environment]::SetEnvironmentVariable($Matches[1], $Matches[2], 'Process')
        }
    }
}

Write-Host "RekindGrid environment loaded from $script:RepoRoot"
Write-Host "JAVA_HOME=$env:JAVA_HOME"
Write-Host "Node=$(Get-Command node.exe | Select-Object -ExpandProperty Source)"
Write-Host "PostgreSQL=$(Get-Command psql.exe | Select-Object -ExpandProperty Source)"
Write-Host "npm cache=$env:NPM_CONFIG_CACHE"
Write-Host "Maven wrapper cache=$env:MAVEN_USER_HOME"
