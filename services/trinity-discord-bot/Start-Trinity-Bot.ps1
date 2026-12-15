# Trinity Discord bot launcher.
# Prompts for DISCORD_TOKEN as a masked SecureString (never displayed or saved to disk),
# keeps it scoped only to this process environment, and restarts on non-config exits.
# Close this window to stop the bot.

$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

if (-not $env:DISCORD_TOKEN) {
    $secure = Read-Host 'Enter Discord bot token (hidden) and press Enter' -AsSecureString
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    try {
        $env:DISCORD_TOKEN = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
    } finally {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
    }
}

if (-not $env:DISCORD_TOKEN) {
    Write-Host 'DISCORD_TOKEN is empty. Aborting.'
    Read-Host 'Press Enter to exit'
    exit 2
}

try {
    while ($true) {
        node "$PSScriptRoot\bot.mjs"
        $code = $LASTEXITCODE
        if ($code -eq 2) {
            Write-Host ''
            Write-Host 'Bot exited due to configuration error (see message above). Fix configuration and restart.'
            Read-Host 'Press Enter to exit'
            break
        }
        Write-Host "Bot exited with code $code; restarting in 5 seconds. Close window to stop."
        Start-Sleep -Seconds 5
    }
} finally {
    Remove-Item Env:DISCORD_TOKEN -ErrorAction SilentlyContinue
}
