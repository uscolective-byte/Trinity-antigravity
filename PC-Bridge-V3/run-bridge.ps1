# Trinity PC Bridge v3 — Windows Launcher (Task Scheduler / NSSM safe)
# Reads TRINITY_BRIDGE_URL, TRINITY_BRIDGE_KEY, TRINITY_DEVICE_ID (and optional
# CLOUDFLARE_ACCESS_CLIENT_ID + CLOUDFLARE_ACCESS_CLIENT_SECRET) from environment
# variables without storing plaintext secrets in Git.

param(
  [switch]$Once,
  [string]$LogFile = (Join-Path $PSScriptRoot "bridge.log")
)

$ErrorActionPreference = "Stop"

foreach ($required in @("TRINITY_BRIDGE_URL", "TRINITY_BRIDGE_KEY", "TRINITY_DEVICE_ID")) {
  $val = [Environment]::GetEnvironmentVariable($required, "Process")
  if ([string]::IsNullOrWhiteSpace($val)) {
    $val = [Environment]::GetEnvironmentVariable($required, "User")
    if (-not [string]::IsNullOrWhiteSpace($val)) {
      [Environment]::SetEnvironmentVariable($required, $val, "Process")
    }
  }
  if ([string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable($required, "Process"))) {
    throw "Missing required environment variable: $required"
  }
}

foreach ($optional in @("CLOUDFLARE_ACCESS_CLIENT_ID", "CLOUDFLARE_ACCESS_CLIENT_SECRET")) {
  $val = [Environment]::GetEnvironmentVariable($optional, "Process")
  if ([string]::IsNullOrWhiteSpace($val)) {
    $val = [Environment]::GetEnvironmentVariable($optional, "User")
    if (-not [string]::IsNullOrWhiteSpace($val)) {
      [Environment]::SetEnvironmentVariable($optional, $val, "Process")
    }
  }
}

$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
$nodeExe = if ($nodeCmd) { $nodeCmd.Source } else { "C:\Program Files\nodejs\node.exe" }
if (-not (Test-Path $nodeExe)) {
  throw "Node.js executable not found at $nodeExe"
}

$clientScript = Join-Path $PSScriptRoot "client.mjs"
if ($Once) {
  & $nodeExe $clientScript --once
  exit $LASTEXITCODE
}

& $nodeExe $clientScript *>> $LogFile
exit $LASTEXITCODE
