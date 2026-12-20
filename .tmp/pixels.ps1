param([string]$file, [int]$x, [int]$y, [int]$w, [int]$h)
Add-Type -AssemblyName System.Drawing
$bmp = [System.Drawing.Bitmap]::FromFile((Resolve-Path $file).Path)
"image: $($bmp.Width) x $($bmp.Height)"
if ($w -le 0) { $w = $bmp.Width - $x }
if ($h -le 0) { $h = $bmp.Height - $y }
$sum=0.0; $sum2=0.0; $n=0
$colors = @{}
for ($j = $y; $j -lt [Math]::Min($y+$h, $bmp.Height); $j += 2) {
  for ($i = $x; $i -lt [Math]::Min($x+$w, $bmp.Width); $i += 2) {
    $p = $bmp.GetPixel($i, $j)
    $v = ($p.R + $p.G + $p.B) / 3.0
    $sum += $v; $sum2 += $v*$v; $n++
    $key = "$($p.R),$($p.G),$($p.B)"
    if ($colors.ContainsKey($key)) { $colors[$key]++ } else { $colors[$key] = 1 }
  }
}
$mean = $sum / $n
$std = [Math]::Sqrt([Math]::Max(0, $sum2/$n - $mean*$mean))
"region ($x,$y ${w}x${h}): mean=$([Math]::Round($mean,1)) std=$([Math]::Round($std,1)) unique=$($colors.Count) n=$n"
$top = $colors.GetEnumerator() | Sort-Object Value -Descending | Select-Object -First 8
foreach ($t in $top) { "  top: rgb($($t.Key)) x$($t.Value)" }
$bmp.Dispose()
