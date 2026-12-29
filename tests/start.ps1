. "$PSScriptRoot\env.ps1"
java.exe "-Djava.io.tmpdir=$env:TEMP" -jar "$RepoRoot\release\RekindGrid.jar" --server.port=8091 --fixture-only --spring.profiles.active=demo --spring.datasource.hikari.maximum-pool-size=24
