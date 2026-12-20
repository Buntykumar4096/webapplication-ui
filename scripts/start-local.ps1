param(
    [switch]$IncludeFrontend,
    [ValidateRange(1024, 65535)]
    [int]$FrontendPort = 3000
)

$ErrorActionPreference = 'Stop'
$project = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$mysql = Join-Path $project '.local-mysql\mysql-8.4.13-winx64\bin\mysqld.exe'
$config = Join-Path $project '.local-mysql\local.env'
$jar = Join-Path $project 'backend\target\roomkhojo-api-0.1.0.jar'
if (-not (Test-Path -LiteralPath $mysql) -or -not (Test-Path -LiteralPath $config) -or -not (Test-Path -LiteralPath $jar)) {
    throw 'Local MySQL, credentials or backend package is missing. See README.md.'
}
Get-Content -LiteralPath $config | ForEach-Object {
    $entry = $_.Split('=', 2)
    [Environment]::SetEnvironmentVariable($entry[0], $entry[1], 'Process')
}
$mfaConfig = Join-Path $project '.local-mysql\admin-mfa.env'
if (Test-Path -LiteralPath $mfaConfig) {
    Get-Content -LiteralPath $mfaConfig | ForEach-Object { $entry = $_.Split('=',2); if($entry.Length -eq 2){ [Environment]::SetEnvironmentVariable($entry[0],$entry[1],'Process') } }
}
$env:UPLOAD_DIR = Join-Path $project 'backend\uploads'
function Test-LocalPort([int]$port) {
    $client = New-Object System.Net.Sockets.TcpClient
    try { $client.Connect('127.0.0.1', $port); return $true }
    catch { return $false }
    finally { $client.Dispose() }
}
if (-not (Test-LocalPort 3306)) {
    $base = (Join-Path $project '.local-mysql\mysql-8.4.13-winx64').Replace('\','/')
    $data = (Join-Path $project '.local-mysql\data').Replace('\','/')
    $log = (Join-Path $project '.local-mysql\server.log').Replace('\','/')
    Start-Process -FilePath $mysql -ArgumentList @('--no-defaults', "--basedir=$base", "--datadir=$data", '--bind-address=127.0.0.1', '--port=3306', '--mysqlx=OFF', "--log-error=$log") -WindowStyle Hidden
    for ($i = 0; $i -lt 30; $i++) {
        if (Test-LocalPort 3306) { break }
        Start-Sleep -Seconds 1
    }
}
if (-not (Test-LocalPort 3306)) { throw 'MySQL did not start. Check .local-mysql/server.log.' }
if (-not (Test-LocalPort 8080)) {
    Start-Process -FilePath 'java.exe' -ArgumentList @('-XX:TieredStopAtLevel=1', '-XX:ActiveProcessorCount=2', '-jar', "`"$jar`"") -WorkingDirectory (Join-Path $project 'backend') -WindowStyle Hidden
    for ($i = 0; $i -lt 30; $i++) {
        if (Test-LocalPort 8080) { break }
        Start-Sleep -Seconds 1
    }
}
if (-not (Test-LocalPort 8080)) { throw 'Backend did not start; check its configuration and database connection.' }
$api = Invoke-WebRequest -Uri 'http://127.0.0.1:8080/api/v1/properties?size=1' -UseBasicParsing
if ($api.StatusCode -ne 200) { throw 'RoomKhojo API readiness check failed.' }
if ($IncludeFrontend) {
    $frontend = Join-Path $project 'frontend'
    if (-not (Test-Path -LiteralPath (Join-Path $frontend 'node_modules\next'))) {
        throw 'Frontend dependencies are missing. Run npm.cmd install in frontend.'
    }
    if (-not (Test-LocalPort $FrontendPort)) {
        $env:API_ORIGIN = 'http://127.0.0.1:8080'
        Start-Process -FilePath 'npm.cmd' -ArgumentList @('run', 'dev', '--', '--port', $FrontendPort) -WorkingDirectory $frontend -WindowStyle Hidden
        for ($i = 0; $i -lt 30; $i++) {
            if (Test-LocalPort $FrontendPort) { break }
            Start-Sleep -Seconds 1
        }
    }
    if (-not (Test-LocalPort $FrontendPort)) { throw 'Frontend did not start.' }
    $proxy = Invoke-WebRequest -Uri "http://localhost:$FrontendPort/api/v1/properties?size=1" -UseBasicParsing
    if ($proxy.StatusCode -ne 200 -or $proxy.Headers['Content-Type'] -notlike 'application/json*') {
        throw 'Frontend could not reach the RoomKhojo API through its proxy.'
    }
    Write-Host "RoomKhojo frontend, API and MySQL are connected: http://localhost:$FrontendPort"
} else {
    Write-Host 'Local MySQL and backend are ready. Use -IncludeFrontend to start the full application.'
}
