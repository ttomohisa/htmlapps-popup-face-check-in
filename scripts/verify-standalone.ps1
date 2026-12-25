param(
  [string]$Path
)
$ErrorActionPreference='Stop'
$Root=Split-Path -Parent $PSScriptRoot
if([string]::IsNullOrWhiteSpace($Path)){$Path=Join-Path $Root 'dist\index.html'}
if(-not(Test-Path $Path -PathType Leaf)){throw "Standalone HTML not found: $Path"}
$html=Get-Content $Path -Raw -Encoding UTF8
foreach($token in @("connect-src blob:;","window.__FACE_CHECK_EMBEDDED__=true","Pop-up Face Check-in","face_detection_yunet_2026may.onnx","sface-2021dec-int8-ort")){
  if(-not$html.Contains($token)){throw "Standalone verification failed. Missing: $token"}
}
if($html -match "connect-src\s+(?:'self'|https?:)"){throw 'Standalone HTML must not allow network connect-src origins; only blob: is permitted for the embedded WASM runtime.'}
if($html -match '<script\s+src='){throw 'Standalone HTML must not contain an external script src.'}
if($html -match 'assets/ort\.wasm\.min\.js'){throw 'Standalone HTML still references the local ORT script.'}
# The upstream notices include package URLs. Exclude only their exact HTML-encoded text.
$notice = [IO.File]::ReadAllText((Join-Path $Root 'THIRD_PARTY_NOTICES.md')).Trim().Replace("`r`n", "`n")
$noticeBlock = '<pre>' + [Net.WebUtility]::HtmlEncode($notice) + '</pre>'
$runtime = $html.Replace("`r`n", "`n")
if (!$runtime.Contains($noticeBlock)) { throw 'The standalone file must include the original notices.' }
if($runtime.Replace($noticeBlock,'') -match 'https?://[^"'' ]+\.(?:js|wasm|onnx)'){throw 'Standalone HTML contains an external runtime asset URL.'}
$stamp = [regex]::Match($html, 'data-build-utc="(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{7}Z)"')
if (-not $stamp.Success -or $html.Contains('__BUILD_UTC__')) { throw 'Missing real UTC build time in standalone Help.' }
$defaultOutput = Join-Path $Root 'dist\index.html'
if ((Test-Path -LiteralPath $defaultOutput -PathType Leaf) -and (Get-Item -LiteralPath $Path).FullName -eq (Get-Item -LiteralPath $defaultOutput).FullName) {
  $report = Get-Content -Raw -Encoding UTF8 (Join-Path $Root 'dist\build-size-report.json')
  # Compare the text, since newer ConvertFrom-Json versions may parse ISO dates automatically.
  $reported = [regex]::Match($report, '"builtAtUtc"\s*:\s*"([^"]+)"')
  if (-not $reported.Success -or $reported.Groups[1].Value -cne $stamp.Groups[1].Value) { throw 'Help and build report timestamps differ.' }
}
Write-Host '[OK] Standalone verification passed.' -ForegroundColor Green
