# Combine PNG stills into one contact sheet, for reviewing a composition.
# Usage: powershell -File video/sheet.ps1 <glob> <out.png> [thumbWidth] [columns]
param([string]$Glob, [string]$Out, [int]$Thumb = 480, [int]$Cols = 4)
Add-Type -AssemblyName System.Drawing
$files = Get-ChildItem $Glob | Sort-Object { [double](($_.BaseName -split '-')[-1] -replace '_', '.') }
if (-not $files) { Write-Error "no files for $Glob"; exit 1 }
$first = [System.Drawing.Image]::FromFile($files[0].FullName)
$th = [int]($Thumb * $first.Height / $first.Width); $first.Dispose()
$rows = [math]::Ceiling($files.Count / $Cols); $pad = 8; $label = 20
$sheet = New-Object System.Drawing.Bitmap (($Thumb + $pad) * $Cols + $pad), (($th + $pad + $label) * $rows + $pad)
$g = [System.Drawing.Graphics]::FromImage($sheet)
$g.Clear([System.Drawing.Color]::FromArgb(40, 40, 40))
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$font = New-Object System.Drawing.Font "Consolas", 10
$i = 0
foreach ($f in $files) {
  $img = [System.Drawing.Image]::FromFile($f.FullName)
  $x = $pad + ($i % $Cols) * ($Thumb + $pad); $y = $pad + [math]::Floor($i / $Cols) * ($th + $pad + $label)
  $g.DrawImage($img, $x, $y, $Thumb, $th)
  $g.DrawString($f.BaseName, $font, [System.Drawing.Brushes]::Gainsboro, $x, $y + $th + 2)
  $img.Dispose(); $i++
}
$sheet.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $sheet.Dispose()
"saved $Out"
