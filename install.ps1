[CmdletBinding()]
param(
 [string]$Target = 'antigravity',
 [string]$Lang,
 [string]$Workspace,
 [string]$PluginDir,
 [switch]$Verify,
 [switch]$DryRun,
 [switch]$Upgrade,
 [switch]$ConfigOnly
)
$ErrorActionPreference='Stop'
$options=@('--target',$Target)
if ($Lang) { $options+=@('--lang',$Lang) }
if ($Workspace) { $options+=@('--workspace',$Workspace) }
if ($PluginDir) { $options+=@('--plugin-dir',$PluginDir) }
if ($Verify) { $options+='--verify' }
if ($DryRun) { $options+='--dry-run' }
if ($Upgrade) { $options+='--upgrade' }
if ($ConfigOnly) { $options+='--config-only' }
& node.exe (Join-Path $PSScriptRoot 'scripts/install.mjs') @options
exit $LASTEXITCODE
