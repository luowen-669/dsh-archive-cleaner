<#
.SYNOPSIS
    Updates dsh-archive-cleaner without starting DSH or the plugin.

.DESCRIPTION
    Runs scripts/update-standalone.mjs with a Node.js runtime. It looks for
    DSH_NODE_EXECUTABLE, then node.exe on PATH, then the default Windows
    DeepSeek Harness installation. The installed plugin directory is backed up
    before any file is replaced, and a failed apply restores the backup.

.PARAMETER Dir
    Plugin installation directory. Defaults to the folder containing this script.

.PARAMETER Version
    Require a specific latest release version, for example 1.3.0.

.PARAMETER Check
    Only report the installed and latest versions.

.PARAMETER Json
    Print machine-readable JSON on stdout.

.PARAMETER BackupDir
    Backup root. Defaults to $DSH_HOME/dsh-archive-cleaner/backups.

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File .\Update-ArchiveCleaner.ps1
    powershell -ExecutionPolicy Bypass -File .\Update-ArchiveCleaner.ps1 -Check
    powershell -ExecutionPolicy Bypass -File .\Update-ArchiveCleaner.ps1 -Dir D:\src\dsh-archive-cleaner
#>
param(
    [string]$Dir = '',
    [string]$Version = '',
    [switch]$Check,
    [switch]$Json,
    [string]$BackupDir = '',
    [string]$ApiBase = ''
)

$ErrorActionPreference = 'Stop'
$scriptRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
if ([string]::IsNullOrEmpty($Dir)) { $Dir = $scriptRoot }
$scriptPath = Join-Path $scriptRoot 'scripts\update-standalone.mjs'
if (-not (Test-Path -LiteralPath $scriptPath)) {
    [Console]::Error.WriteLine("Cannot find $scriptPath")
    exit 1
}

$runtime = $null
if ($env:DSH_NODE_EXECUTABLE -and (Test-Path -LiteralPath $env:DSH_NODE_EXECUTABLE)) {
    $runtime = $env:DSH_NODE_EXECUTABLE
}
if (-not $runtime) {
    $node = Get-Command node -ErrorAction SilentlyContinue
    if ($node) {
        $runtime = $node.Source
    } else {
        $candidate = Join-Path $env:LOCALAPPDATA 'Programs\DeepSeek Harness\DeepSeek Harness.exe'
        if (Test-Path -LiteralPath $candidate) { $runtime = $candidate }
    }
}
if (-not $runtime) {
    [Console]::Error.WriteLine('No Node.js runtime and no DeepSeek Harness installation were found.')
    exit 1
}

$cliArgs = @($scriptPath, '--dir', $Dir)
if ($Version -ne '') { $cliArgs += @('--version', $Version) }
if ($Check) { $cliArgs += '--check' }
if ($Json) { $cliArgs += '--json' }
if ($BackupDir -ne '') { $cliArgs += @('--backup-dir', $BackupDir) }
if ($ApiBase -ne '') { $cliArgs += @('--api-base', $ApiBase) }

$previous = $env:ELECTRON_RUN_AS_NODE
$env:ELECTRON_RUN_AS_NODE = '1'
try {
    & $runtime @cliArgs
    $code = $LASTEXITCODE
} finally {
    if ($null -eq $previous) {
        Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
    } else {
        $env:ELECTRON_RUN_AS_NODE = $previous
    }
}
exit $code
