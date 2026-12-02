$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$downloadRoot = Join-Path $projectRoot 'dist/downloads'
New-Item -ItemType Directory -Force -Path $downloadRoot | Out-Null
$extensionRoot = Join-Path $projectRoot 'extension'
$extensionFiles = Get-ChildItem -LiteralPath $extensionRoot -File | Select-Object -ExpandProperty FullName
Compress-Archive -LiteralPath $extensionFiles -DestinationPath (Join-Path $downloadRoot 'focusramp-extension.zip') -Force
$apkSource = Join-Path $projectRoot 'android/app/build/sdk-local/focusramp-experimental.apk'
if (Test-Path -LiteralPath $apkSource) {
  Copy-Item -LiteralPath $apkSource -Destination (Join-Path $downloadRoot 'focusramp-experimental.apk')
}
Copy-Item -LiteralPath (Join-Path $projectRoot 'android/README.md') -Destination (Join-Path $downloadRoot 'android-readme.txt')
Get-ChildItem -LiteralPath $downloadRoot -File | Get-FileHash -Algorithm SHA256 | Select-Object Hash, Path
