param(
  [Parameter(Mandatory = $true)]
  [string]$SourceImage,
  [Parameter(Mandatory = $true)]
  [string]$OutputDirectory,
  [string]$OverridesDirectory
)

Add-Type -AssemblyName System.Drawing

$iconNames = @(
  'agent', 'companions', 'settings', 'commandcenter',
  'inbox', 'memory', 'journal', 'files',
  'notes', 'integrations', 'canvas', 'games',
  'artifacts', 'fieldnotes', 'messages', 'packs',
  'status', 'library', 'letters', 'spotify',
  'xray', 'studio', 'treehouse', 'weather'
)

$source = [System.Drawing.Bitmap]::new($SourceImage)
try {
  if ($source.Width -ne 1024 -or $source.Height -ne 1536) {
    throw "Expected a 1024x1536 master image; received $($source.Width)x$($source.Height)."
  }

  New-Item -ItemType Directory -Force -Path $OutputDirectory | Out-Null

  for ($index = 0; $index -lt $iconNames.Count; $index++) {
    $column = $index % 4
    $row = [Math]::Floor($index / 4)
    $sourceRectangle = [System.Drawing.Rectangle]::new($column * 256, $row * 256, 256, 256)
    $target = [System.Drawing.Bitmap]::new(144, 144, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)

    try {
      $graphics = [System.Drawing.Graphics]::FromImage($target)
      try {
        $graphics.Clear([System.Drawing.Color]::Transparent)
        $graphics.CompositingMode = [System.Drawing.Drawing2D.CompositingMode]::SourceCopy
        $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
        $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
        $targetRectangle = [System.Drawing.Rectangle]::new(0, 0, 144, 144)
        $graphics.DrawImage($source, $targetRectangle, $sourceRectangle, [System.Drawing.GraphicsUnit]::Pixel)
      }
      finally {
        $graphics.Dispose()
      }

      $outputPath = Join-Path $OutputDirectory ($iconNames[$index] + '.png')
      $target.Save($outputPath, [System.Drawing.Imaging.ImageFormat]::Png)
    }
    finally {
      $target.Dispose()
    }
  }

  if ($OverridesDirectory -and (Test-Path -LiteralPath $OverridesDirectory)) {
    foreach ($iconName in $iconNames) {
      $overridePath = Join-Path $OverridesDirectory ($iconName + '.png')
      if (-not (Test-Path -LiteralPath $overridePath)) {
        continue
      }

      $override = [System.Drawing.Bitmap]::new($overridePath)
      $target = [System.Drawing.Bitmap]::new(144, 144, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
      try {
        $minX = $override.Width
        $minY = $override.Height
        $maxX = -1
        $maxY = -1
        for ($y = 0; $y -lt $override.Height; $y++) {
          for ($x = 0; $x -lt $override.Width; $x++) {
            if ($override.GetPixel($x, $y).A -le 8) {
              continue
            }
            if ($x -lt $minX) { $minX = $x }
            if ($x -gt $maxX) { $maxX = $x }
            if ($y -lt $minY) { $minY = $y }
            if ($y -gt $maxY) { $maxY = $y }
          }
        }

        if ($maxX -lt $minX -or $maxY -lt $minY) {
          throw "Override $overridePath contains no visible pixels."
        }

        $visibleWidth = $maxX - $minX + 1
        $visibleHeight = $maxY - $minY + 1
        $scale = [Math]::Min(120.0 / $visibleWidth, 120.0 / $visibleHeight)
        $targetWidth = [Math]::Max(1, [Math]::Round($visibleWidth * $scale))
        $targetHeight = [Math]::Max(1, [Math]::Round($visibleHeight * $scale))
        $targetX = [Math]::Floor((144 - $targetWidth) / 2)
        $targetY = [Math]::Floor((144 - $targetHeight) / 2)

        $graphics = [System.Drawing.Graphics]::FromImage($target)
        try {
          $graphics.Clear([System.Drawing.Color]::Transparent)
          $graphics.CompositingMode = [System.Drawing.Drawing2D.CompositingMode]::SourceCopy
          $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
          $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
          $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
          $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
          $targetRectangle = [System.Drawing.Rectangle]::new($targetX, $targetY, $targetWidth, $targetHeight)
          $overrideRectangle = [System.Drawing.Rectangle]::new($minX, $minY, $visibleWidth, $visibleHeight)
          $graphics.DrawImage($override, $targetRectangle, $overrideRectangle, [System.Drawing.GraphicsUnit]::Pixel)
        }
        finally {
          $graphics.Dispose()
        }

        $outputPath = Join-Path $OutputDirectory ($iconName + '.png')
        $target.Save($outputPath, [System.Drawing.Imaging.ImageFormat]::Png)
      }
      finally {
        $target.Dispose()
        $override.Dispose()
      }
    }
  }
}
finally {
  $source.Dispose()
}
