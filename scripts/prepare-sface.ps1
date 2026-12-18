# Prepare the pinned OpenCV Zoo SFace INT8 model without changing its source file.
# This is a build-time ONNX transform. It requires only Windows PowerShell 5.1.
param([Parameter(Mandatory = $true)][string]$Assets)
$ErrorActionPreference = 'Stop'
$source = Join-Path $Assets 'face_recognition_sface_2021dec_int8.onnx'
$target = Join-Path $Assets 'face_recognition_sface_2021dec_int8.static.onnx'
$sourceHash = '2b0e941e6f16cc048c20aee0c8e31f569118f65d702914540f7bfdc14048d78a'
# Independently reproduced with the ONNX library. See docs/DEPENDENCIES.md.
$targetHash = 'f40114bfd75760db5207aef0ed61e1279de471e400f0115869ffdcaaf0f77d56'
if ((Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash -ne $sourceHash) {
  throw 'Unexpected SFace model. Run setup-assets.bat to restore the verified original.'
}
if ((Test-Path -LiteralPath $target -PathType Leaf) -and
    (Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash -eq $targetHash) {
  return $target
}

# Only the protobuf field types needed to inspect names in this exact model.
# Tensor data, nodes and other nested messages are copied without decoding them.
function Read-Varint([IO.Stream]$Stream) {
  $value = 0
  for ($shift = 0; $shift -lt 32; $shift += 7) {
    $b = $Stream.ReadByte()
    if ($b -lt 0) { throw 'Truncated SFace field.' }
    $value = $value -bor (($b -band 127) -shl $shift)
    if ($b -lt 128) { return $value }
  }
  throw 'Invalid SFace field length.'
}

function Get-Fields($Message, [int]$Number) {
  $stream = [IO.MemoryStream]::new($bytes, $false)
  try {
    $stream.Position = $Message.Start
    while ($stream.Position -lt $Message.End) {
      $offset = $stream.Position
      $tag = Read-Varint $stream
      $wire = $tag -band 7
      if ($wire -eq 0) { $null = Read-Varint $stream; continue }
      if ($wire -ne 2) { throw "Unexpected SFace wire type $wire." }
      $length = Read-Varint $stream
      $end = $stream.Position + $length
      if ($end -gt $Message.End) { throw 'Invalid SFace payload.' }
      if (($tag -shr 3) -eq $Number) {
        [pscustomobject]@{ Offset = $offset; Start = $stream.Position; End = $end }
      }
      $stream.Position = $end
    }
  } finally { $stream.Dispose() }
}

function Get-Name($Message, [int]$Number) {
  $name = Get-Fields $Message $Number
  [Text.Encoding]::UTF8.GetString($bytes, $name.Start, ($name.End - $name.Start))
}

$bytes = [IO.File]::ReadAllBytes($source)
$graph = Get-Fields @{ Start = 0; End = $bytes.Length } 7 # ModelProto.graph
$weights = [Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
foreach ($tensor in (Get-Fields $graph 5)) { # GraphProto.initializer
  $null = $weights.Add((Get-Name $tensor 8)) # TensorProto.name
}
$inputs = Get-Fields $graph 11 # GraphProto.input
$duplicates = @($inputs | Where-Object { $weights.Contains((Get-Name $_ 1)) }) # ValueInfoProto.name
if ($weights.Count -ne 350 -or $duplicates.Count -ne 144 -or $inputs.Count -ne 145 -or (Get-Name $inputs[0] 1) -cne 'data') {
  throw 'Unexpected SFace inputs.'
}

# Rewrite just the graph length and omit the redundant input declarations.
$size = $graph.End - $graph.Start
foreach ($field in $duplicates) { $size -= $field.End - $field.Offset }
$output = [IO.MemoryStream]::new()
try {
  $output.Write($bytes, 0, ($graph.Offset + 1)) # Include the one-byte graph tag.
  while ($size -ge 128) {
    $output.WriteByte(($size -band 127) -bor 128)
    $size = $size -shr 7
  }
  $output.WriteByte($size)
  $pos = $graph.Start
  foreach ($field in $duplicates) {
    $output.Write($bytes, $pos, ($field.Offset - $pos))
    $pos = $field.End
  }
  $output.Write($bytes, $pos, ($bytes.Length - $pos))
  $output.Position = 0
  if ((Get-FileHash -InputStream $output -Algorithm SHA256).Hash -ne $targetHash) {
    throw 'Prepared SFace model failed verification.'
  }
  [IO.File]::WriteAllBytes($target, $output.ToArray())
} finally { $output.Dispose() }
return $target
