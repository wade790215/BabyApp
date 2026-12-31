# Crop a region of an image, enlarge it, save as PNG. Reads -Src only, writes -Out only. Coordinates are fractions 0..1.
# powershell -NoProfile -NonInteractive -ExecutionPolicy Bypass -File crop.ps1 -Src in.jpg -Out out.png -X0 0 -Y0 0.1 -X1 1 -Y1 0.3 [-Width 1800]
param(
    [Parameter(Mandatory = $true)][string]$Src,
    [Parameter(Mandatory = $true)][string]$Out,
    [double]$X0 = 0, [double]$Y0 = 0, [double]$X1 = 1, [double]$Y1 = 1,
    [int]$Width = 1800
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$img = [System.Drawing.Image]::FromFile($Src)
try {
    $sx = [int][Math]::Round($img.Width * $X0); $sy = [int][Math]::Round($img.Height * $Y0)
    $sw = [int][Math]::Round($img.Width * ($X1 - $X0)); $sh = [int][Math]::Round($img.Height * ($Y1 - $Y0))
    if ($sw -lt 1 -or $sh -lt 1) { throw 'empty region' }
    if ($Width -gt 2400) { $Width = 2400 }
    $dw = $Width; $dh = [int][Math]::Round($sh * $Width / $sw)
    if ($dh -gt 2400) { $dh = 2400; $dw = [int][Math]::Round($sw * 2400 / $sh) }
    $bmp = New-Object System.Drawing.Bitmap $dw, $dh
    try {
        $g = [System.Drawing.Graphics]::FromImage($bmp)
        $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $dst = New-Object System.Drawing.Rectangle 0, 0, $dw, $dh
        $srcRect = New-Object System.Drawing.Rectangle $sx, $sy, $sw, $sh
        $g.DrawImage($img, $dst, $srcRect, [System.Drawing.GraphicsUnit]::Pixel)
        $g.Dispose()
        $bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
    } finally { $bmp.Dispose() }
    Write-Output ("source {0}x{1}, region x{2} y{3} w{4} h{5} -> {6}x{7}" -f $img.Width, $img.Height, $sx, $sy, $sw, $sh, $dw, $dh)
} finally { $img.Dispose() }
