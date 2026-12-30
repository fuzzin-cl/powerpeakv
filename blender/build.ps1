# Rebuilds models. Usage: .\blender\build.ps1 fighter|props
param([string[]]$what = @('fighter', 'props'))
foreach ($w in $what) {
  $log = "$PSScriptRoot\$w.log"; if (Test-Path $log) { Remove-Item $log }
  Start-Process blender-launcher.exe -ArgumentList '-b', '--python', "`"$PSScriptRoot\build_$w.py`"" -WindowStyle Hidden
  for ($i = 0; $i -lt 180 -and -not (Test-Path $log); $i++) { Start-Sleep -Milliseconds 500 }
  Start-Sleep -Milliseconds 300
  if (Test-Path $log) { "$w : $(Get-Content $log -Raw)" } else { "$w : no log, script failed early" }
}
