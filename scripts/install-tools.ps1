param([switch]$IncludeLoadTool)
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
if ($root -notlike 'D:\*') {throw 'Extract the project on D first.'}
$cache=Join-Path $root '.cache\downloads'
$tools=Join-Path $root 'tools'
$env:TEMP=$env:TMP=Join-Path $root '.cache\tmp'
New-Item -Path $cache,$tools,$env:TEMP -ItemType Directory -Force | Out-Null

function Install-ProjectZip($Url,$Name,$Hash,$Folder,$Probe,$Members) {
    $destination=Join-Path $tools $Folder
    if (Test-Path -LiteralPath (Join-Path $destination $Probe)) {
        Write-Host "Already installed $Folder"
        return
    }
    if (Test-Path -LiteralPath $destination) {throw "Check incomplete tool directory $destination"}
    $file=Join-Path $cache $Name
    if (!(Test-Path -LiteralPath $file)) {
        curl.exe -fsSL --retry 3 --output $file $Url
        if ($LASTEXITCODE) {throw "Download failed for $Name"}
    }
    if ((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -ne $Hash) {throw "Checksum mismatch for $file"}
    New-Item -Path $destination -ItemType Directory | Out-Null
    tar.exe -xf $file -C $destination @Members
    if ($LASTEXITCODE -or !(Test-Path -LiteralPath (Join-Path $destination $Probe))) {throw "Extraction failed for $Name"}
}

Install-ProjectZip 'https://nodejs.org/dist/v24.24.0/node-v24.24.0-win-x64.zip' 'node-v24.24.0-win-x64.zip' '97CDE0E6F2BFC44422CDB37EA507CA06F257B8BD70852EE532D44684E46561FC' 'node-v24.24.0' 'node-v24.24.0-win-x64\npm.cmd' @()
Install-ProjectZip 'https://corretto.aws/downloads/resources/25.0.5.1.2/amazon-corretto-25.0.5.1.2-windows-x64-jdk.zip' 'amazon-corretto-25-x64-windows-jdk.zip' '7536e55e8cd5f43ad2f91ece72255afb55cd1d467406c3019c49f518675ce24f' 'corretto-25' 'jdk25.0.5_1\bin\javac.exe' @()
Install-ProjectZip 'https://get.enterprisedb.com/postgresql/postgresql-17.12-1-windows-x64-binaries.zip' 'postgresql-17.12-1-windows-x64-binaries.zip' 'a2cd8a774389347b70be7748ac4a37ef43cb6ee539c5fc3e85ae264b15e4a04c' 'postgresql-17.12' 'pgsql\bin\postgres.exe' @('pgsql/bin','pgsql/lib','pgsql/share','pgsql/server_license.txt','pgsql/commandlinetools_3rd_party_licenses.txt')
if ($IncludeLoadTool) {
    Install-ProjectZip 'https://github.com/grafana/k6/releases/download/v2.4.0/k6-v2.4.0-windows-amd64.zip' 'k6.zip' 'AAA90B3AFC336FAF90172C7ADDF45C4F41305F6F188E3D564F79466E80AC68E3' 'k6-v2.4.0-windows-amd64' 'k6.exe' @('--strip-components=1')
}
