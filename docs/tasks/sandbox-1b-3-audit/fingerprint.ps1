$ErrorActionPreference = 'SilentlyContinue'
$out = [ordered]@{}
$out.time = (Get-Date).ToString('o')
$os = Get-CimInstance Win32_OperatingSystem
$out.os = $os.Caption + ' ' + $os.Version
$out.totalVisibleMB = [math]::Round($os.TotalVisibleMemorySize / 1024)
$out.freeMB = [math]::Round($os.FreePhysicalMemory / 1024)
$cpu = Get-CimInstance Win32_Processor | Select-Object -First 1
$out.cpu = $cpu.Name
$out.cpuLoadPct = $cpu.LoadPercentage
$gpus = Get-CimInstance Win32_VideoController | ForEach-Object { $_.Name + ' (' + $_.DriverVersion + ')' }
$out.gpus = @($gpus)
$procs = Get-Process | Sort-Object CPU -Descending
$out.processCount = $procs.Count
$out.topByCpuSeconds = @($procs | Select-Object -First 10 | ForEach-Object {
  "{0} pid={1} cpu={2:n1}s ws={3:n0}MB" -f $_.ProcessName, $_.Id, $_.CPU, ($_.WorkingSet64 / 1MB)
})
$out.chromeCount = @(Get-Process chrome -ErrorAction SilentlyContinue).Count
$out.nodeCount = @(Get-Process node -ErrorAction SilentlyContinue).Count
$out.pythonCount = @(Get-Process python -ErrorAction SilentlyContinue).Count
$out | ConvertTo-Json -Depth 4
