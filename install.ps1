# Install the DeepSeek Whale pet into Codex.
$ErrorActionPreference = "Stop"

$root = if ($env:CODEX_HOME) { $env:CODEX_HOME } else { Join-Path $env:USERPROFILE ".codex" }
$dest = Join-Path $root "pets\deepseek"
New-Item -ItemType Directory -Force -Path $dest | Out-Null
Copy-Item -Path (Join-Path $PSScriptRoot "pets\deepseek\*") -Destination $dest -Force

Write-Host "Installed to $dest"
Write-Host "Now open Codex -> Settings -> Pets and pick 'DeepSeek Whale'."
