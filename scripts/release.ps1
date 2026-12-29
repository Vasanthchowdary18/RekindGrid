param([switch]$UseInstalledPackages)
. "$PSScriptRoot\dev-env.ps1"
$destination = Join-Path $RepoRoot 'release'
New-Item -ItemType Directory -Force -Path $destination | Out-Null
Push-Location "$RepoRoot\web"
try {
    if (!$UseInstalledPackages) {
        npm.cmd ci --no-fund --no-audit
        if ($LASTEXITCODE) {throw 'npm ci failed'}
    }
    npm.cmd run build
    if ($LASTEXITCODE) {throw 'Web build failed'}
    Set-Location "$RepoRoot\server"
    .\mvnw.cmd -B -ntp clean package '-Dmaven.test.skip=true'
    if ($LASTEXITCODE) {throw 'Packaging failed'}
    Copy-Item -LiteralPath 'target\rg-1.0\rekindgrid-1.0.0.jar' -Destination "$destination\RekindGrid.jar"
    (Get-FileHash "$destination\RekindGrid.jar" -Algorithm SHA256).Hash | Set-Content "$destination\RekindGrid.sha256" -Encoding ASCII
} finally {
    Pop-Location
}
