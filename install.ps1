[CmdletBinding()]
param([string]$PluginDir = (Join-Path $env:USERPROFILE '.gemini\config\plugins'), [switch]$Verify)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
$target = [System.IO.Path]::GetFullPath((Join-Path $PluginDir 'agent-session-tree'))
$source = [System.IO.Path]::GetFullPath($PSScriptRoot)
$node = (Get-Command node.exe -ErrorAction Stop).Source
$npm = (Get-Command npm.cmd -ErrorAction Stop).Source
if (([version](& $node -p 'process.versions.node')).Major -lt 18) { throw 'Node 18+ required' }
& git.exe --version
if ($LASTEXITCODE -ne 0) { throw 'Git required' }
if ($source -ne $target -and (Test-Path -LiteralPath $target)) {
    throw "Target exists. Back up and rename it before installing: $target"
}
if ($source -eq $target) { $stage = $target }
else {
    $stage = Join-Path $PluginDir ('.session-stage-' + [guid]::NewGuid())
    New-Item -ItemType Directory -Path $stage -Force | Out-Null
    foreach ($item in @('plugin.json','hooks.json','mcp_config.json','install.ps1','gitignore.template','skills','hooks','ui')) {
        Copy-Item -LiteralPath (Join-Path $source $item) -Destination $stage -Recurse
    }
    $server = Join-Path $stage 'server'
    New-Item -ItemType Directory -Path $server | Out-Null
    foreach ($item in @('lib','index.mjs','test.mjs','build.mjs','package.json','package-lock.json')) {
        Copy-Item -LiteralPath (Join-Path $source "server\$item") -Destination $server -Recurse
    }
}
Push-Location (Join-Path $stage 'server')
try {
    & $npm install --ignore-scripts --no-audit --no-fund --prefer-offline
    if ($LASTEXITCODE -ne 0) { throw 'npm install failed' }
    & $npm run build
    if ($LASTEXITCODE -ne 0) { throw 'UI build failed' }
    if ($Verify) {
        & $node test.mjs
        if ($LASTEXITCODE -ne 0) { throw 'Integration tests failed' }
    }
} finally { Pop-Location }
if ($stage -ne $target) { [System.IO.Directory]::Move($stage,$target) }
Write-Host "Installed: $target"
Write-Host 'Restart Antigravity App and open Plugins > agent-session-tree.'
