# Shrinks the original photos in tools/photos to the sizes used by the game (game/img).
Add-Type -AssemblyName System.Drawing
$src=Join-Path $PSScriptRoot 'photos'; $dst=Join-Path $PSScriptRoot '..\game\img'; New-Item -ItemType Directory -Force $dst | Out-Null
$enc=[Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
function Save-Small($in,$out,$w,$h,$q,$crop){ $m=[Drawing.Image]::FromFile((Join-Path $src $in)); $b=New-Object Drawing.Bitmap $w,$h,([Drawing.Imaging.PixelFormat]::Format24bppRgb); $g=[Drawing.Graphics]::FromImage($b); $g.InterpolationMode='HighQualityBicubic'; $g.PixelOffsetMode='HighQuality'
  if(-not $crop){ $crop=@(0,0,$m.Width,$m.Height) }; $ia=New-Object Drawing.Imaging.ImageAttributes; $ia.SetWrapMode('TileFlipXY')
  $g.DrawImage($m,(New-Object Drawing.Rectangle 0,0,$w,$h),$crop[0],$crop[1],$crop[2],$crop[3],[Drawing.GraphicsUnit]::Pixel,$ia)
  $p=New-Object Drawing.Imaging.EncoderParameters 1; $p.Param[0]=New-Object Drawing.Imaging.EncoderParameter ([Drawing.Imaging.Encoder]::Quality),([long]$q); $b.Save((Join-Path $dst $out),$enc,$p); $g.Dispose(); $b.Dispose(); $m.Dispose() }
$S=@(@('asphalt_02','asphalt',1024,1),@('red_brick_03','brick',1024,1),@('plastered_wall','plaster',512,1),@('concrete_wall_008','concrete',512,0),@('rectangular_paving','paving',1024,1),@('rocky_trail','dirt',1024,1),@('gravel_floor_02','gravel',512,1),@('sparse_grass','grass',1024,1),@('cliff_side','rock',1024,1),@('painted_metal_shutter','shutter',512,0),@('pine_bark','bark',512,0))
foreach($s in $S){ Save-Small "$($s[0])_diff.jpg" "$($s[1]).jpg" $s[2] $s[2] 80; if($s[3]){ Save-Small "$($s[0])_nor.jpg" "$($s[1])_n.jpg" $s[2] $s[2] 78 } }
Save-Small 'denim_fabric_nor.jpg' 'cloth_n.jpg' 512 512 80; Save-Small 'fabric_leather_02_nor.jpg' 'leather_n.jpg' 512 512 80
Save-Small 'jacaranda_tree_leaves_diff.jpg' 'leaf.jpg' 1024 1024 82; Save-Small 'jacaranda_tree_leaves_alpha.png' 'leaf_a.jpg' 1024 1024 80
Save-Small 'pine_tree_01_twig_diff.jpg' 'pine.jpg' 256 448 85 @(0,0,256,448); Save-Small 'pine_tree_01_twig_alpha.png' 'pine_a.jpg' 256 448 85 @(0,0,256,448)
Save-Small 'sky.jpg' 'sky.jpg' 4096 1024 80 @(0,0,8192,2048)
