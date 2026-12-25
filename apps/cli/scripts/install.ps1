# Installs or updates sequill-cli for Windows in %LOCALAPPDATA%\Programs\sequill-cli (or
# $env:INSTALL_DIR) and adds it to your PATH.
#   irm https://raw.githubusercontent.com/adixoo/sequill/master/apps/cli/scripts/install.ps1 | iex
# Runs in a script block so `iex` leaves no variables behind in your session.
& {
  $ErrorActionPreference = "Stop"
  $ProgressPreference = "SilentlyContinue" # PowerShell 5.1's progress bar slows downloads a lot
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

  $repo = if ($env:SEQUILL_CLI_REPO) { $env:SEQUILL_CLI_REPO } else { "adixoo/sequill" }
  $dir = if ($env:INSTALL_DIR) { $env:INSTALL_DIR } else { Join-Path $env:LOCALAPPDATA "Programs\sequill-cli" }
  $exe = Join-Path $dir "sequill-cli.exe"
  $zip = Join-Path ([IO.Path]::GetTempPath()) "sequill-cli-$PID.zip"

  function Write-Step($text) { Write-Host "  > " -ForegroundColor Cyan -NoNewline; Write-Host $text }
  function Write-Done($text) { Write-Host "  + " -ForegroundColor Green -NoNewline; Write-Host $text }
  function Get-Version { (& $exe --version) -replace "^sequill-cli\s*", "" }

  Write-Host ""
  Write-Host "  sequill-cli installer" -ForegroundColor White
  Write-Host ""

  # Windows can't replace a running program, so stop the web server first and restart it after.
  $old = $null
  $restartPort = $null
  if (Test-Path $exe) {
    try {
      $old = Get-Version
      $status = & $exe status | ConvertFrom-Json
      if ($status.running) {
        Write-Step "Stopping the running web server for the update"
        & $exe stop | Out-Null
        $restartPort = $status.port
      }
    } catch {} # a broken old copy is simply replaced
  }

  Write-Step "Downloading the latest release from github.com/$repo"
  try {
    Invoke-WebRequest "https://github.com/$repo/releases/latest/download/sequill-cli-x86_64-pc-windows-msvc.zip" -OutFile $zip -UseBasicParsing
    New-Item -ItemType Directory -Force $dir | Out-Null
    Expand-Archive $zip -DestinationPath $dir -Force
  } catch {
    Write-Host ""
    Write-Host "  Install failed: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "  Check your internet connection and try again." -ForegroundColor Red
    $global:LASTEXITCODE = 1 # how `sequill-cli update` tells a failure from "already the latest"
    return
  } finally {
    Remove-Item $zip -ErrorAction SilentlyContinue
  }

  $new = Get-Version
  if (-not $old) { Write-Done "Installed sequill-cli $new" }
  elseif ($old -eq $new) { Write-Done "sequill-cli $new is already the latest; reinstalled it" }
  else { Write-Done "Updated sequill-cli $old -> $new" }

  $userPath = [Environment]::GetEnvironmentVariable("Path", "User")
  if (-not (($userPath -split ";") -contains $dir)) {
    [Environment]::SetEnvironmentVariable("Path", (($userPath.TrimEnd(";"), $dir) -join ";").TrimStart(";"), "User")
    Write-Done "Added $dir to your PATH"
  }
  # Make it work in this terminal too, without opening a new one.
  if (-not (($env:Path -split ";") -contains $dir)) { $env:Path = "$($env:Path.TrimEnd(';'));$dir" }

  if ($restartPort) {
    & $exe start --port $restartPort | Out-Null
    Write-Done "Restarted the web server at http://127.0.0.1:$restartPort"
  }

  Write-Host ""
  Write-Host "  sequill-cli is installed. Next:" -ForegroundColor White
  Write-Host "    sequill-cli ui                          " -ForegroundColor Cyan -NoNewline; Write-Host "open the web UI"
  Write-Host "    sequill-cli guide                       " -ForegroundColor Cyan -NoNewline; Write-Host "the manual for AI agents"
  Write-Host "    sequill-cli install-skill --agent all   " -ForegroundColor Cyan -NoNewline; Write-Host "teach your AI agents every command"
  Write-Host "    sequill-cli update                      " -ForegroundColor Cyan -NoNewline; Write-Host "update to the latest release"
  Write-Host ""
}
