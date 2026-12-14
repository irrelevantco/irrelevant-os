# Local profile setup only. No cloud login, API key, CRM change or weight training.
param([ValidateSet('balanced','fast')][string]$Profile='balanced')
$ErrorActionPreference='Stop'
if (-not (Get-Command ollama -ErrorAction SilentlyContinue)) {
  throw 'Install Ollama for Windows from https://ollama.com/download/windows, keep it running, then open a new PowerShell window.'
}
$all=Get-Content -LiteralPath (Join-Path $PSScriptRoot 'profiles.json') -Raw | ConvertFrom-Json
$selected=$all.profiles.$Profile
$manifestPath=Join-Path $PSScriptRoot $selected.manifest_file
$expected=$selected.manifest_digest
$actual='sha256:'+(Get-FileHash -LiteralPath $manifestPath -Algorithm SHA256).Hash.ToLowerInvariant()
if ($actual -ne $expected) { throw 'The packaged base manifest checksum is invalid. Download a fresh setup kit.' }
$base='http://127.0.0.1:11434'
try { $null=Invoke-RestMethod "$base/api/version" -TimeoutSec 5 }
catch { throw 'Start the Ollama application on this PC, then retry. No cloud service will be used.' }
if (Get-Command nvidia-smi -ErrorAction SilentlyContinue) {
  & nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv,noheader
}
Write-Host "Installing $($selected.base). The balanced download is about 5.2 GB; Fast about 2.5 GB. Existing model blobs are reused."
& ollama pull $selected.base
if ($LASTEXITCODE -ne 0) { throw 'Model download failed. No profile was configured.' }
$tags=Invoke-RestMethod "$base/api/tags" -TimeoutSec 10
$installed=@($tags.models | Where-Object { $_.name -eq $selected.base -or $_.model -eq $selected.base })
if ($installed.Count -ne 1 -or $installed[0].digest -ne $expected) {
  throw 'The installed base differs from the reviewed manifest. Stop here and review the new base; no profile was created.'
}
$info=Invoke-RestMethod "$base/api/show" -Method Post -ContentType 'application/json' -Body (@{model=$selected.base}|ConvertTo-Json) -TimeoutSec 15
if ($info.remote_model -or $info.remote_host -or $info.capabilities -notcontains 'completion' -or $info.capabilities -notcontains 'tools') {
  throw 'This base is remote or lacks chat/tool support. Update Ollama and use the reviewed local model.'
}
& ollama create $selected.model -f (Join-Path $PSScriptRoot $selected.modelfile)
if ($LASTEXITCODE -ne 0) { throw 'Profile creation failed.' }
$created=Invoke-RestMethod "$base/api/show" -Method Post -ContentType 'application/json' -Body (@{model=$selected.model}|ConvertTo-Json) -TimeoutSec 15
if ($created.remote_model -or $created.remote_host -or $created.capabilities -notcontains 'tools') {throw 'Created profile did not retain local tool support.'}
$running=Invoke-RestMethod "$base/api/ps" -TimeoutSec 10
foreach ($loaded in $running.models) {
  if ($loaded.name -ne $selected.model) {
    if ($loaded.name -notin @('irrelevant-agent:fast','irrelevant-agent:8b')) { throw 'Close other loaded Ollama models before using the 8GB setup.' }
    Invoke-RestMethod "$base/api/generate" -Method Post -ContentType 'application/json' -Body (@{model=$loaded.name;keep_alive=0;stream=$false}|ConvertTo-Json) -TimeoutSec 30 | Out-Null
  }
}
Write-Host 'Warming the local model and running one short connectivity test. No private business data is included.'
$timer=[Diagnostics.Stopwatch]::StartNew()
$result=Invoke-RestMethod "$base/api/chat" -Method Post -ContentType 'application/json' -TimeoutSec 180 -Body (@{
  model=$selected.model;stream=$false;think=$false;keep_alive='2m';
  messages=@(@{role='user';content='State that you are ready to help prepare evidence-backed drafts. Do not claim you researched any business. Answer in one sentence.'});
  options=@{num_ctx=4096;num_predict=96;num_ctx=$selected.context}
}|ConvertTo-Json -Depth 6)
$timer.Stop()
if (-not $result.done -or [string]::IsNullOrWhiteSpace($result.message.content)) {throw 'The local model did not complete the connectivity test.'}
Write-Host $result.message.content
Write-Host ('Warm/test duration: {0:N1}s. This is a connectivity result, not an audit-quality benchmark.' -f $timer.Elapsed.TotalSeconds)
& ollama ps
Write-Host "In the bundled OS app: Agent settings -> Local Ollama -> Check installed local models -> $($selected.model) -> Save."
Write-Host 'Prefer 100% GPU in ollama ps. If it spills onto CPU, close GPU-heavy apps or use -Profile fast.'
Write-Host 'Profile and guidance installed. No weights were fine-tuned. Save company memory and review outputs before collecting training examples.'
