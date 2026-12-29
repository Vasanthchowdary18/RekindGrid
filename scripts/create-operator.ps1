# Local demo operator only. The registration API never accepts a role.
. "$PSScriptRoot\dev-env.ps1"
$path = Join-Path $RepoRoot 'data\operator.txt'
if (Test-Path -LiteralPath $path) {throw 'A local operator file already exists.'}
$base = 'http://127.0.0.1:8080/api/v1'
$session = Invoke-RestMethod "$base/session" -SessionVariable cookies -MaximumRedirection 0
$address = 'staff-' + [Guid]::NewGuid().ToString('N').Substring(0,8) + '@example.test'
$secret = [Guid]::NewGuid().ToString('N')
$payload = @{email=$address;password=$secret} | ConvertTo-Json -Compress
New-Item -ItemType File -Path $path -ErrorAction Stop | Out-Null
$identity = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
icacls.exe $path /inheritance:r /grant:r "$($identity):(F)" | Out-Null
if ($LASTEXITCODE) { throw 'Could not restrict the operator file to the local user.' }
Invoke-RestMethod "$base/accounts" -Method Post -ContentType 'application/json' -WebSession $cookies -MaximumRedirection 0 -Headers @{'X-CSRF-TOKEN'=$session.csrfToken} -Body $payload | Out-Null
@("Email $address","Password $secret") | Set-Content -LiteralPath $path -Encoding ASCII
& "$PSScriptRoot\grant-staff.ps1" -Email $address
Write-Host "Demo operator saved to $path"
