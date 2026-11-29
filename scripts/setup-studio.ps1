# Installs only the local CUT runtime. No hosted plans, database changes or communications.
param([switch]$DownloadSpeechModel)
$ErrorActionPreference = 'Stop'
$root = Join-Path $env:LOCALAPPDATA 'iRRELEVANT CUT'
$runtime = Join-Path $root 'OS-Runtime'
$python = Join-Path $runtime 'Scripts\python.exe'
$lock = Join-Path $PSScriptRoot '..\modules\cut\windows-amd64.lock'
if (-not (Test-Path $lock)) {
  throw 'Run this script from a complete iRRELEVANT OS source checkout.'
}
if (-not (Test-Path $python)) {
  if (-not (Get-Command py -ErrorAction SilentlyContinue)) { throw 'Install Python 3.12 (64-bit) from python.org, then run this setup again.' }
  & py -3.12 -m venv $runtime
  if ($LASTEXITCODE -ne 0) { throw 'Python 3.12 is required.' }
}
& $python -m pip install --require-hashes --no-deps -r $lock
if ($LASTEXITCODE -ne 0) { throw 'The checksum-verified runtime installation failed.' }
$ffmpeg = Get-Command ffmpeg -ErrorAction SilentlyContinue
$ffprobe = Get-Command ffprobe -ErrorAction SilentlyContinue
if (-not $ffmpeg -or -not $ffprobe) {
  throw 'Install FFmpeg with ffmpeg.exe and ffprobe.exe on PATH, reopen PowerShell, then rerun setup. An existing CUT runtime may already contain both.'
}
$config = @{ python = $python; ffmpeg = $ffmpeg.Source; ffprobe = $ffprobe.Source }
if ($DownloadSpeechModel) {
  $env:IR_SETUP_MODEL = Join-Path $root 'OS-Speech-Model'
  & $python -c "import os; from huggingface_hub import snapshot_download; snapshot_download('Systran/faster-whisper-base', revision='ebe41f70d5b6dfa9166e2c581c45c9c0cfc57b66', local_dir=os.environ['IR_SETUP_MODEL'], allow_patterns=['config.json','model.bin','tokenizer.json','vocabulary.txt'])"
  if ($LASTEXITCODE -ne 0) { throw 'Speech model download failed. No model was enabled.' }
  $config.model = $env:IR_SETUP_MODEL
}
$config | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $root 'os-runtime.json') -Encoding utf8
Write-Host 'Local Studio runtime configured. Close and reopen the iRRELEVANT OS desktop app.'
Write-Host 'Your existing CUT library remains separate. Media imports copy into the selected OS workspace.'
