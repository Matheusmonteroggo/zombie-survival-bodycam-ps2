#requires -Version 5.1
# Gera build/icon.ico (16, 24, 32, 48, 64, 128 e 256 px) e build/icon.png.
# Uso: powershell -ExecutionPolicy Bypass -File build/make-icon.ps1

Add-Type -AssemblyName System.Drawing

$outDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$sizes = @(16, 24, 32, 48, 64, 128, 256)

function New-IconBitmap {
    param([int]$Size)

    $s = [float]$Size
    $bmp = New-Object System.Drawing.Bitmap($Size, $Size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.Clear([System.Drawing.Color]::Transparent)

    $margin = [float]($s * 0.03)
    $rect = New-Object System.Drawing.RectangleF($margin, $margin, [float]($s - 2 * $margin), [float]($s - 2 * $margin))
    $radius = [float]($s * 0.22)
    $d = [float]($radius * 2)

    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $path.AddArc($rect.X, $rect.Y, $d, $d, 180, 90)
    $path.AddArc([float]($rect.Right - $d), $rect.Y, $d, $d, 270, 90)
    $path.AddArc([float]($rect.Right - $d), [float]($rect.Bottom - $d), $d, $d, 0, 90)
    $path.AddArc($rect.X, [float]($rect.Bottom - $d), $d, $d, 90, 90)
    $path.CloseFigure()

    $bg = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
        $rect,
        [System.Drawing.Color]::FromArgb(255, 10, 28, 17),
        [System.Drawing.Color]::FromArgb(255, 3, 8, 5),
        90
    )
    $g.FillPath($bg, $path)

    $borderPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(90, 88, 255, 138), [float][Math]::Max(1, $s * 0.012))
    $g.DrawPath($borderPen, $path)

    $cx = [float]($s * 0.5)
    $cy = [float]($s * 0.5)
    $rOuter = [float]($s * 0.31)
    $ringPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 88, 255, 138), [float][Math]::Max(1.5, $s * 0.055))
    $g.DrawEllipse($ringPen, [float]($cx - $rOuter), [float]($cy - $rOuter), [float]($rOuter * 2), [float]($rOuter * 2))

    $rInner = [float]($s * 0.235)
    $lensRect = New-Object System.Drawing.RectangleF(
        [float]($cx - $rInner),
        [float]($cy - $rInner),
        [float]($rInner * 2),
        [float]($rInner * 2)
    )
    $lens = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
        $lensRect,
        [System.Drawing.Color]::FromArgb(255, 22, 78, 44),
        [System.Drawing.Color]::FromArgb(255, 2, 8, 5),
        45
    )
    $g.FillEllipse($lens, $lensRect)

    $glint = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(150, 200, 255, 220))
    $g.FillEllipse(
        $glint,
        [float]($cx - $rInner * 0.58),
        [float]($cy - $rInner * 0.66),
        [float]($rInner * 0.46),
        [float]($rInner * 0.3)
    )

    $crossPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(220, 88, 255, 138), [float][Math]::Max(1, $s * 0.018))
    $gap = [float]($s * 0.075)
    $reach = [float]($rOuter + $s * 0.025)
    $g.DrawLine($crossPen, $cx, [float]($cy - $reach), $cx, [float]($cy - $gap))
    $g.DrawLine($crossPen, $cx, [float]($cy + $gap), $cx, [float]($cy + $reach))
    $g.DrawLine($crossPen, [float]($cx - $reach), $cy, [float]($cx - $gap), $cy)
    $g.DrawLine($crossPen, [float]($cx + $gap), $cy, [float]($cx + $reach), $cy)

    $dotR = [float][Math]::Max(1.4, $s * 0.042)
    $dotBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 255, 59, 59))
    $g.FillEllipse(
        $dotBrush,
        [float]($s - $margin - $dotR * 3.4),
        [float]($margin + $dotR * 1.1),
        [float]($dotR * 2),
        [float]($dotR * 2)
    )

    $g.Dispose()
    $bg.Dispose()
    $borderPen.Dispose()
    $ringPen.Dispose()
    $lens.Dispose()
    $glint.Dispose()
    $crossPen.Dispose()
    $dotBrush.Dispose()
    $path.Dispose()

    return $bmp
}

$frames = @()

foreach ($size in $sizes) {
    $bmp = New-IconBitmap -Size $size
    $stream = New-Object System.IO.MemoryStream
    $bmp.Save($stream, [System.Drawing.Imaging.ImageFormat]::Png)
    $bytes = $stream.ToArray()
    $frames += [pscustomobject]@{ Size = $size; Bytes = $bytes }
    $stream.Dispose()
    $bmp.Dispose()
}

$pngFrame = $frames | Where-Object { $_.Size -eq 256 } | Select-Object -First 1
[System.IO.File]::WriteAllBytes((Join-Path $outDir 'icon.png'), $pngFrame.Bytes)

$icoPath = Join-Path $outDir 'icon.ico'
$file = [System.IO.File]::Create($icoPath)
$writer = New-Object System.IO.BinaryWriter($file)

$writer.Write([UInt16]0)
$writer.Write([UInt16]1)
$writer.Write([UInt16]$frames.Count)

$offset = 6 + (16 * $frames.Count)

foreach ($frame in $frames) {
    $dimension = if ($frame.Size -ge 256) { 0 } else { $frame.Size }
    $writer.Write([Byte]$dimension)
    $writer.Write([Byte]$dimension)
    $writer.Write([Byte]0)
    $writer.Write([Byte]0)
    $writer.Write([UInt16]1)
    $writer.Write([UInt16]32)
    $writer.Write([UInt32]$frame.Bytes.Length)
    $writer.Write([UInt32]$offset)
    $offset += $frame.Bytes.Length
}

foreach ($frame in $frames) {
    $writer.Write($frame.Bytes)
}

$writer.Flush()
$writer.Close()
$file.Close()

Write-Host "Icone gerado: $icoPath"
Write-Host "PNG gerado: $(Join-Path $outDir 'icon.png')"
