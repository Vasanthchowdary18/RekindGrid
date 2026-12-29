. "$PSScriptRoot\env.ps1"
$target=Join-Path $RepoRoot ('.cache\restore-'+[Guid]::NewGuid().ToString('N'))
New-Item -Path $target -ItemType Directory | Out-Null
$port=55439
if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) {throw 'Restore port is occupied.'}
$summary = @'
SELECT current_database(),current_user;
SELECT status,count(*),sum(total_paise) FROM orders GROUP BY status ORDER BY status;
SELECT count(*),count(active_order_id) FROM device;
SELECT count(*) FROM account;
SELECT count(*) FROM cart_item;
SELECT count(*) FROM order_line;
SELECT count(*) FROM attempt;
SELECT count(*) FROM order_event;
SELECT count(*),count(sent_at) FROM outbox;
SELECT count(*) FROM report_projection;
SELECT version,success FROM flyway_schema_history ORDER BY installed_rank;
'@
function Read-RestoreSummary([int]$DbPort) {
    $summary | psql.exe -X -w -qAt -h 127.0.0.1 -p $DbPort -U rg_test -d rg_test -v ON_ERROR_STOP=1
    if ($LASTEXITCODE) { throw 'Summary failed.' }
}
if ((psql.exe -X -Atc "select current_database()||':'||count(*) from device") -ne 'rg_test:24') {throw 'Requires rg_test after load cleanup'}
$before=Read-RestoreSummary 5432
pg_dump.exe -w -Fc -f "$target\backup.dump" -U rg_test -d rg_test
if ($LASTEXITCODE) {throw 'Dump failed'}
$env:PGPASSWORD=[Guid]::NewGuid().ToString('N')
$passfile=Join-Path $target 'init.secret'
try {
    Set-Content -LiteralPath $passfile -Value $env:PGPASSWORD -Encoding ASCII
    initdb.exe -U rg_test --pwfile=$passfile --auth=scram-sha-256 --encoding=UTF8 --no-locale -D "$target\db" --no-instructions
} finally {
    Remove-Item -LiteralPath $passfile -ErrorAction SilentlyContinue
}
if ($LASTEXITCODE) {throw 'Could not initialize restore target'}
pg_ctl.exe -w -D "$target\db" -l "$target\server.log" -o "-c listen_addresses=127.0.0.1 -p $port -c shared_buffers=32MB -c max_connections=12" start
if ($LASTEXITCODE) {throw 'Could not start isolated restore target'}
try {
    createdb.exe -p $port -w -U rg_test rg_test
    if ($LASTEXITCODE) {throw 'Could not create rg_test'}
    pg_restore.exe -w --exit-on-error -p $port -U rg_test -d rg_test "$target\backup.dump"
    if ($LASTEXITCODE) {throw 'Restore failed'}
    $after=Read-RestoreSummary $port
    if (($before -join '|') -ne ($after -join '|')) { throw 'Restored counts or statuses differ' }
    @('RG-35 PASS','Original rg_test',$before,'Restored rg_test',$after) | Set-Content results\restore.txt
    Get-Content results\restore.txt
} finally {
    pg_ctl.exe -D "$target\db" -m fast stop
}
