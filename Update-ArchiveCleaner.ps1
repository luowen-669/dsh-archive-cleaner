<#
.SYNOPSIS
    Checks GitHub and updates dsh-archive-cleaner without DSH or the plugin.

.DESCRIPTION
    With -Gui (what Update-ArchiveCleaner.cmd starts when double-clicked without
    arguments) a Windows Forms window checks the latest GitHub release, shows
    the release notes, and asks whether to update before running the standalone
    updater. It works while DSH is closed and while the plugin is disabled or
    cannot be loaded.
    Without -Gui the script keeps its console interface and forwards -Check,
    -Json, -Dir, -Version, -BackupDir, and -ApiBase to
    scripts/update-standalone.mjs.
#>
param(
    [string]$Dir = '',
    [string]$Version = '',
    [switch]$Check,
    [switch]$Json,
    [switch]$Gui,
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

function Find-Runtime {
    if ($env:DSH_NODE_EXECUTABLE -and (Test-Path -LiteralPath $env:DSH_NODE_EXECUTABLE)) { return $env:DSH_NODE_EXECUTABLE }
    $node = Get-Command node -ErrorAction SilentlyContinue
    if ($node) { return $node.Source }
    $candidate = Join-Path $env:LOCALAPPDATA 'Programs\DeepSeek Harness\DeepSeek Harness.exe'
    if (Test-Path -LiteralPath $candidate) { return $candidate }
    return $null
}

$runtime = Find-Runtime
if (-not $runtime) {
    if ($Gui) {
        Add-Type -AssemblyName System.Windows.Forms
        [void][System.Windows.Forms.MessageBox]::Show('No Node.js runtime and no DeepSeek Harness installation were found.', 'dsh-archive-cleaner 更新器', [System.Windows.Forms.MessageBoxButtons]::OK, [System.Windows.Forms.MessageBoxIcon]::Error)
    } else {
        [Console]::Error.WriteLine('No Node.js runtime and no DeepSeek Harness installation were found.')
    }
    exit 1
}

function Invoke-UpdaterCli {
    param([string[]]$ExtraArgs)
    $all = @($scriptPath, '--dir', $Dir, '--json')
    if ($BackupDir -ne '') { $all += @('--backup-dir', $BackupDir) }
    if ($ApiBase -ne '') { $all += @('--api-base', $ApiBase) }
    $all += $ExtraArgs
    $quoted = foreach ($item in $all) { '"' + ($item -replace '"', '\"') + '"' }
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $runtime
    $psi.Arguments = ($quoted -join ' ')
    $psi.UseShellExecute = $false
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.CreateNoWindow = $true
    $psi.WorkingDirectory = $scriptRoot
    $psi.EnvironmentVariables['ELECTRON_RUN_AS_NODE'] = '1'
    $process = [System.Diagnostics.Process]::Start($psi)
    try {
        $stdout = $process.StandardOutput.ReadToEnd()
        $stderr = $process.StandardError.ReadToEnd()
        $process.WaitForExit()
        $exitCode = $process.ExitCode
    } finally {
        $process.Dispose()
    }
    $parsed = $null
    try {
        if ($stdout.Trim() -ne '') { $parsed = $stdout | ConvertFrom-Json }
    } catch { $parsed = $null }
    return @{ ExitCode = $exitCode; Json = $parsed; Stdout = $stdout; Stderr = $stderr }
}

if (-not $Gui) {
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
        if ($null -eq $previous) { Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue } else { $env:ELECTRON_RUN_AS_NODE = $previous }
    }
    exit $code
}

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()

$currentVersion = ''
try {
    $currentVersion = [string]((Get-Content -LiteralPath (Join-Path $Dir 'package.json') -Raw -Encoding UTF8) | ConvertFrom-Json).version
} catch { $currentVersion = '' }

$form = New-Object System.Windows.Forms.Form
$form.Text = 'dsh-archive-cleaner 更新器'
$form.ClientSize = New-Object System.Drawing.Size(500, 340)
$form.StartPosition = 'CenterScreen'
$form.FormBorderStyle = 'FixedDialog'
$form.MaximizeBox = $false
$form.MinimizeBox = $false
$form.TopMost = $true
$form.Font = New-Object System.Drawing.Font('Microsoft YaHei UI', 9)

$labelTitle = New-Object System.Windows.Forms.Label
$labelTitle.Text = '插件更新'
$labelTitle.Font = New-Object System.Drawing.Font('Microsoft YaHei UI', 14, [System.Drawing.FontStyle]::Bold)
$labelTitle.Location = New-Object System.Drawing.Point(20, 16)
$labelTitle.AutoSize = $true

$labelVersion = New-Object System.Windows.Forms.Label
$labelVersion.Text = "当前版本 v$currentVersion"
$labelVersion.Location = New-Object System.Drawing.Point(20, 56)
$labelVersion.AutoSize = $true

$labelStatus = New-Object System.Windows.Forms.Label
$labelStatus.Text = '正在检查 GitHub 最新版本…'
$labelStatus.Location = New-Object System.Drawing.Point(20, 86)
$labelStatus.Size = New-Object System.Drawing.Size(460, 46)

$textNotes = New-Object System.Windows.Forms.TextBox
$textNotes.Location = New-Object System.Drawing.Point(20, 138)
$textNotes.Size = New-Object System.Drawing.Size(460, 140)
$textNotes.Multiline = $true
$textNotes.ReadOnly = $true
$textNotes.ScrollBars = [System.Windows.Forms.ScrollBars]::Vertical
$textNotes.Visible = $false

$btnCheck = New-Object System.Windows.Forms.Button
$btnCheck.Text = '重新检查'
$btnCheck.Location = New-Object System.Drawing.Point(20, 292)
$btnCheck.Size = New-Object System.Drawing.Size(100, 32)

$btnUpdate = New-Object System.Windows.Forms.Button
$btnUpdate.Text = '立即更新'
$btnUpdate.Location = New-Object System.Drawing.Point(132, 292)
$btnUpdate.Size = New-Object System.Drawing.Size(170, 32)
$btnUpdate.Enabled = $false

$btnClose = New-Object System.Windows.Forms.Button
$btnClose.Text = '关闭'
$btnClose.Location = New-Object System.Drawing.Point(380, 292)
$btnClose.Size = New-Object System.Drawing.Size(100, 32)

$form.Controls.AddRange(@($labelTitle, $labelVersion, $labelStatus, $textNotes, $btnCheck, $btnUpdate, $btnClose))

function Get-ErrorMessage {
    param($Result)
    $message = ''
    if ($null -ne $Result.Json -and $null -ne $Result.Json.PSObject.Properties['message']) { $message = [string]$Result.Json.message }
    if ([string]::IsNullOrWhiteSpace($message)) { $message = ([string]$Result.Stderr).Trim() }
    if ([string]::IsNullOrWhiteSpace($message)) { $message = '未知错误' }
    return $message
}

function Set-CheckResult {
    param($Result)
    $json = $Result.Json
    if ($null -eq $json -or $json.ok -ne $true) {
        $labelStatus.Text = '检查失败：' + (Get-ErrorMessage $Result)
        $textNotes.Visible = $false
        $btnUpdate.Text = '立即更新'
        $btnUpdate.Enabled = $false
        return
    }
    $latest = [string]$json.latestVersion
    $current = [string]$json.currentVersion
    $labelVersion.Text = "当前版本 v$current"
    if ($json.updateAvailable -eq $true) {
        $labelStatus.Text = "发现新版本 v$latest（当前 v$current）。是否更新？"
        $notes = [string]$json.notes
        if (-not [string]::IsNullOrWhiteSpace($notes)) {
            if ($notes.Length -gt 4000) { $notes = $notes.Substring(0, 4000) }
            $textNotes.Text = $notes
            $textNotes.Visible = $true
        } else {
            $textNotes.Visible = $false
        }
        $btnUpdate.Text = "立即更新到 v$latest"
        $btnUpdate.Enabled = $true
    } else {
        $labelStatus.Text = "已是最新版本 v$current。"
        $textNotes.Visible = $false
        $btnUpdate.Text = '立即更新'
        $btnUpdate.Enabled = $false
    }
}

function Run-Check {
    $btnCheck.Enabled = $false
    $btnUpdate.Enabled = $false
    $labelStatus.Text = '正在检查 GitHub 最新版本…'
    [System.Windows.Forms.Application]::DoEvents()
    $result = Invoke-UpdaterCli @('--check')
    Set-CheckResult $result
    $btnCheck.Enabled = $true
}

function Run-Update {
    $btnCheck.Enabled = $false
    $btnUpdate.Enabled = $false
    $labelStatus.Text = '正在下载并更新，请稍候…'
    [System.Windows.Forms.Application]::DoEvents()
    $result = Invoke-UpdaterCli @()
    $json = $result.Json
    if ($null -ne $json -and $json.ok -eq $true -and $json.updated -eq $true) {
        $to = [string]$json.toVersion
        $backup = [string]$json.backupDir
        $labelVersion.Text = "当前版本 v$to"
        $labelStatus.Text = "已更新到 v$to。请重启或重载 DSH 使新版本生效。"
        $textNotes.Visible = $false
        $btnUpdate.Text = '立即更新'
        [void][System.Windows.Forms.MessageBox]::Show($form, "已更新到 v$to。`n`n备份位置：`n$backup`n`n请重启或重载 DSH 使新版本生效。", '更新完成', [System.Windows.Forms.MessageBoxButtons]::OK, [System.Windows.Forms.MessageBoxIcon]::Information)
    } elseif ($null -ne $json -and $json.ok -eq $true) {
        $labelStatus.Text = "已是最新版本 v$([string]$json.currentVersion)。"
        $textNotes.Visible = $false
        $btnUpdate.Text = '立即更新'
    } else {
        $message = Get-ErrorMessage $result
        $labelStatus.Text = "更新失败：$message"
        [void][System.Windows.Forms.MessageBox]::Show($form, "更新失败：$message", '更新失败', [System.Windows.Forms.MessageBoxButtons]::OK, [System.Windows.Forms.MessageBoxIcon]::Error)
    }
    $btnCheck.Enabled = $true
}

$form.Add_Shown({
    [System.Windows.Forms.Application]::DoEvents()
    Run-Check
})
$btnCheck.Add_Click({ Run-Check })
$btnUpdate.Add_Click({ Run-Update })
$btnClose.Add_Click({ $form.Close() })
$form.AcceptButton = $btnCheck
$form.CancelButton = $btnClose
[void]$form.ShowDialog()
exit 0
