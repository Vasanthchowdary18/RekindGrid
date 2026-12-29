. "$PSScriptRoot\..\scripts\dev-env.ps1" 6>$null
$credentials = @{}
Get-Content "$RepoRoot\data\local-env.ps1" | ForEach-Object {
    if ($_ -match "^\x24env:(RG_TEST_DATABASE_(?:URL|USERNAME|PASSWORD)) = '([^']+)'$") {
        $credentials[$Matches[1]]=$Matches[2]
    }
}
if ($credentials.RG_TEST_DATABASE_URL -ne 'jdbc:postgresql://127.0.0.1:5432/rg_test' -or $credentials.RG_TEST_DATABASE_USERNAME -ne 'rg_test') {
    throw 'Requires the isolated local rg_test database.'
}
$env:SPRING_DATASOURCE_URL=$credentials.RG_TEST_DATABASE_URL
$env:PGUSER=$env:SPRING_DATASOURCE_USERNAME='rg_test'
$env:PGDATABASE='rg_test'
$env:PGPASSWORD=$env:SPRING_DATASOURCE_PASSWORD=$credentials.RG_TEST_DATABASE_PASSWORD
$env:PLAYWRIGHT_BROWSERS_PATH=Join-Path $RepoRoot '.cache\browsers'
$env:LOCALAPPDATA=Join-Path $RepoRoot '.cache\local'
New-Item -ItemType Directory -Force -Path "$RepoRoot\tests\results",$env:LOCALAPPDATA | Out-Null
Set-Location "$RepoRoot\tests"
