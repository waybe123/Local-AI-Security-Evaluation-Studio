param([string]$Archive="$PSScriptRoot/llama.zip")
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
if (!(Test-Path $Archive)) {Invoke-WebRequest 'https://github.com/ggml-org/llama.cpp/releases/download/b13159/llama-b13159-bin-win-vulkan-x64.zip' -OutFile $Archive}
if ((Get-FileHash $Archive).Hash -ne '2cd15c0bfc2183e0b4b85a9fc6f78e8ce8c413fd641ab3a99346646c28c87dbb'){throw 'Checksum mismatch'}
$stage=New-Item -Type Directory -Path ([IO.Path]::Combine($PSScriptRoot+"/runtime/",[guid]::NewGuid().ToString()))
Expand-Archive $Archive "$stage/upstream"
New-Item -Type Directory "$stage/runtime" | Out-Null
foreach ($pattern in 'ggml*.dll','llama.dll','llama-common.dll','llama-server*.dll','llama-server.exe','libomp.dll','mtmd.dll'){Copy-Item "$stage/upstream/$pattern" "$stage/runtime"}
node --check web/ui.js
if ($LASTEXITCODE){throw 'JS error'}
node test.js
if ($LASTEXITCODE){throw 'Tests failed'}
go build -trimpath -ldflags '-s -w' -o LocalAISecurityEvaluationStudio.exe .
if ($LASTEXITCODE){throw 'Compilation failed'}
Compress-Archive -Path "$stage/runtime",LocalAISecurityEvaluationStudio.exe,LICENSE,GO-LICENSE,LLAMA-LICENSE,JSON-LICENSE,LICENSE-LLVM-OpenMP,README.md,SECURITY.md -DestinationPath ../Security.zip -Force
