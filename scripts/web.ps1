. "$PSScriptRoot\dev-env.ps1"
Set-Location "$RepoRoot\web"
if (!(Test-Path node_modules\.bin\vite.cmd)) {
    npm.cmd ci
    if ($LASTEXITCODE) { throw 'npm ci failed' }
}
node.exe node_modules\vite\bin\vite.js
