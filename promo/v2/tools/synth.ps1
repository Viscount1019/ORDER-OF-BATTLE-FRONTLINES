param(
  [string]$ScriptJson = "",
  [string]$OutDir = ""
)
$ErrorActionPreference = 'Stop'
if (-not $ScriptJson) { $ScriptJson = Join-Path $PSScriptRoot '..\script.json' }
if (-not $OutDir) { $OutDir = Join-Path $PSScriptRoot '..\build\voice' }
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

Add-Type -AssemblyName System.Speech
$data = [System.IO.File]::ReadAllText($ScriptJson, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$synth.SelectVoice('Microsoft Huihui Desktop')
$synth.Rate = 3
$synth.Volume = 100

$rows = @()
foreach ($section in $data.sections) {
  $wav = Join-Path $OutDir ($section.id + '.wav')
  $synth.SetOutputToWaveFile($wav)
  $synth.Speak([string]$section.narration)
  $synth.SetOutputToNull()
  $reader = New-Object System.IO.BinaryReader([System.IO.File]::OpenRead($wav))
  $null = $reader.ReadBytes(20)
  $fmt = $reader.ReadInt16()
  $channels = $reader.ReadInt16()
  $rate = $reader.ReadInt32()
  $byteRate = $reader.ReadInt32()
  $null = $reader.ReadInt16()
  $bits = $reader.ReadInt16()
  $reader.Close()
  $size = (Get-Item $wav).Length
  $duration = [math]::Round(($size - 44) / [double]$byteRate, 3)
  $rows += [pscustomobject]@{
    id = [string]$section.id
    duration = $duration
    channels = $channels
    rate = $rate
    bits = $bits
    file = $wav
  }
  Write-Output ("{0}`t{1:N2}s`t{2}Hz/{3}ch/{4}bit" -f $section.id, $duration, $rate, $channels, $bits)
}
$json = $rows | ConvertTo-Json -Depth 4
[System.IO.File]::WriteAllText((Join-Path $OutDir 'durations.json'), $json, (New-Object System.Text.UTF8Encoding($false)))
$synth.Dispose()
