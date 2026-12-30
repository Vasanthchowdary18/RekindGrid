$ErrorActionPreference='Stop'
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
    if ($PWD.Drive.Name -ne 'D') { throw 'Package the project on D.' }
    $zip=Join-Path $PWD 'release\RekindGrid-1.0.0.zip'
    $files=@('.gitignore','.gitattributes','.dockerignore','Dockerfile','compose.yaml','deploy/init.sh','.github/workflows/verify.yml','Open RekindGrid.cmd','README.md','server/.gitattributes',
        'server/.mvn/wrapper/maven-wrapper.properties','server/mvnw','server/mvnw.cmd',
        'server/pom.xml','web/index.html','web/tsconfig.json','web/vite.config.ts',
        'web/package.json','web/package-lock.json','tests/package.json','tests/package-lock.json',
        'release/RekindGrid.jar','release/RekindGrid.sha256','release/Review.html','release/Walkthrough.webm')
    $patterns=@('docs/*.md','scripts/*.ps1','tests/*.mjs','tests/*.ps1','tests/load.js',
        'tests/seed-load.sql','spec/*.csv','spec/*.txt','spec/RekindGrid-Blueprint.pdf',
        'release/evidence/S??-*.png','release/evidence/Acceptance.csv','release/evidence/build*.log',
        'release/evidence/checks.log','release/evidence/dependencies.txt','release/evidence/layout.json',
        'release/evidence/load.*','release/evidence/metrics.json','release/evidence/restore.txt',
        'release/evidence/seed-load.sql','release/evidence/warmup.txt')
    $selected=@(Get-ChildItem -Path $patterns -File)
    $selected+=Get-ChildItem server/src,web/src -Recurse -File -Include *.java,*.json,*.properties,*.sql,*.tsx,*.ts,*.css
    foreach ($item in $selected) {
        $files+=$item.FullName.Substring($PWD.Path.Length+1).Replace('\','/')
    }
    tar.exe -a -cf $zip @files
    if ($LASTEXITCODE) { throw 'Archive creation failed.' }
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $archive=[IO.Compression.ZipFile]::OpenRead($zip)
    try {
        if (Compare-Object $files $archive.Entries.FullName) { throw 'Archive contents differ.' }
        foreach ($name in $files) {
            $stream=$archive.GetEntry($name).Open()
            try { $hash=(Get-FileHash -InputStream $stream -Algorithm SHA256).Hash }
            finally { $stream.Dispose() }
            if ($hash -ne (Get-FileHash -LiteralPath $name).Hash) { throw "Archive mismatch for $name" }
            if ($name -eq 'release/RekindGrid.jar' -and $hash -ne (Get-Content release/RekindGrid.sha256)) {throw 'Unverified JAR'}
        }
    } finally { $archive.Dispose() }
    (Get-FileHash $zip).Hash | Set-Content "$zip.sha256" -Encoding Ascii
    Write-Host "Verified $($files.Count) files in $zip"
} finally { Pop-Location }
