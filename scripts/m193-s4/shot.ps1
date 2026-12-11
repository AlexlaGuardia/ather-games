# M193 s4: capture the WINDOWS DESKTOP (what DWM scans out, after Chrome's compositor) of the primary screen to a PNG.
# Runs in the interactive session (task M193Shot, /it); ssh lands in session 0 where CopyFromScreen sees nothing.
param([string]$Out = "$env:USERPROFILE\serberus\m193\desk.png")
Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class Dpi { [DllImport("user32.dll")] public static extern bool SetProcessDPIAware(); }'
[Dpi]::SetProcessDPIAware() | Out-Null
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
$bmp = New-Object System.Drawing.Bitmap $b.Width, $b.Height
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.CopyFromScreen($b.Left, $b.Top, 0, 0, $bmp.Size)
$bmp.Save("$Out.tmp.png", [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $bmp.Dispose()
Move-Item -Force "$Out.tmp.png" $Out
"$($b.Width)x$($b.Height) $(Get-Date -Format o)" | Set-Content "$Out.done"
