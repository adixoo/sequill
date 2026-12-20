# Installs the latest sequill-cli release for Windows into %LOCALAPPDATA%\Programs\sequill-cli
# and adds it to your PATH.
#   irm https://raw.githubusercontent.com/adixoo/sequill-cli/master/scripts/install.ps1 | iex
$ErrorActionPreference = "Stop"
$repo = if ($env:SEQUILL_CLI_REPO) { $env:SEQUILL_CLI_REPO } else { "adixoo/sequill-cli" }
$dir = Join-Path $env:LOCALAPPDATA "Programs\sequill-cli"
$zip = Join-Path ([IO.Path]::GetTempPath()) "sequill-cli.zip"

Invoke-WebRequest "https://github.com/$repo/releases/latest/download/sequill-cli-x86_64-pc-windows-msvc.zip" -OutFile $zip
New-Item -ItemType Directory -Force $dir | Out-Null
Expand-Archive $zip -DestinationPath $dir -Force
Remove-Item $zip

$path = [Environment]::GetEnvironmentVariable("Path", "User")
if (-not ($path -split ";" -contains $dir)) {
  [Environment]::SetEnvironmentVariable("Path", "$path;$dir", "User")
  Write-Host "Added $dir to your PATH; open a new terminal to use it."
}
& (Join-Path $dir "sequill-cli.exe") version
