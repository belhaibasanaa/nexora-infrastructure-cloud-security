param(
    [switch]$Once
)

$ErrorActionPreference = "Stop"

$outputPath = Join-Path $PSScriptRoot "docker-metrics\containers.json"
$outputDirectory = Split-Path $outputPath -Parent

if (-not (Test-Path $outputDirectory)) {
    New-Item -ItemType Directory -Path $outputDirectory -Force | Out-Null
}

function Get-SystemMetrics {
    $os = Get-CimInstance Win32_OperatingSystem
    $cpuPercent = $null

    try {
        $cpuSample = Get-Counter '\Informations sur le processeur(_Total)\% temps processeur' -ErrorAction Stop
        $cpuPercent = [math]::Round(
            $cpuSample.CounterSamples[0].CookedValue,
            2
        )
    }
    catch {
        Write-Host "CPU counter unavailable: $($_.Exception.Message)" -ForegroundColor Yellow
    }

    $totalMemoryGB = [math]::Round($os.TotalVisibleMemorySize / 1MB, 2)
    $freeMemoryGB = [math]::Round($os.FreePhysicalMemory / 1MB, 2)
    $usedMemoryGB = [math]::Round($totalMemoryGB - $freeMemoryGB, 2)

    $memoryPercent = if ($totalMemoryGB -gt 0) {
        [math]::Round(($usedMemoryGB / $totalMemoryGB) * 100, 2)
    } else {
        0
    }

    $disks = @(
        Get-CimInstance Win32_LogicalDisk -Filter "DriveType=3" |
        ForEach-Object {
            $totalGB = [math]::Round($_.Size / 1GB, 2)
            $freeGB = [math]::Round($_.FreeSpace / 1GB, 2)
            $usedGB = [math]::Round($totalGB - $freeGB, 2)

            [PSCustomObject]@{
                drive = $_.DeviceID
                volumeName = $_.VolumeName
                totalGB = $totalGB
                usedGB = $usedGB
                freeGB = $freeGB
                usagePercent = if ($totalGB -gt 0) {
                    [math]::Round(($usedGB / $totalGB) * 100, 2)
                } else {
                    0
                }
            }
        }
    )

    return [PSCustomObject]@{
        cpuPercent = $cpuPercent
        memoryTotalGB = $totalMemoryGB
        memoryUsedGB = $usedMemoryGB
        memoryFreeGB = $freeMemoryGB
        memoryPercent = $memoryPercent
        disks = $disks
        updatedAt = (Get-Date).ToString("o")
    }
}

function Update-AlertHistory {
    param([array]$CurrentAlerts)

    $historyPath = Join-Path $outputDirectory "alerts-history.json"
    $history = @()

    if (Test-Path $historyPath) {
        try {
            $loaded = Get-Content $historyPath -Raw | ConvertFrom-Json
            if ($null -ne $loaded) {
                $history = @($loaded)
            }
        }
        catch {
            Write-Host "Alert history could not be read; starting a new history." -ForegroundColor Yellow
        }
    }

    $now = (Get-Date).ToString("o")
    $currentKeys = @{}

    foreach ($alert in $CurrentAlerts) {
        $key = "$($alert.source)|$($alert.title)"
        $currentKeys[$key] = $true

        $existing = $history |
            Where-Object { $_.key -eq $key -and $_.status -eq "Active" } |
            Select-Object -First 1

        if ($existing) {
            $existing.lastSeen = $now
            $existing.severity = $alert.severity
            $existing.message = $alert.message
            $existing.value = $alert.value
            $existing.threshold = $alert.threshold
        }
        else {
            $history += [PSCustomObject]@{
                key = $key
                severity = $alert.severity
                source = $alert.source
                title = $alert.title
                message = $alert.message
                value = $alert.value
                threshold = $alert.threshold
                firstSeen = $now
                lastSeen = $now
                status = "Active"
                resolvedAt = $null
            }
        }
    }

    foreach ($entry in $history) {
        if ($entry.status -eq "Active" -and -not $currentKeys.ContainsKey($entry.key)) {
            $entry.status = "Resolved"
            $entry.resolvedAt = $now
        }
    }

    $history = @(
        $history |
        Sort-Object { [datetime]$_.firstSeen } -Descending |
        Select-Object -First 100
    )

    $tempHistoryPath = "$historyPath.tmp"
    ConvertTo-Json -InputObject $history -Depth 6 |
        Set-Content -Path $tempHistoryPath -Encoding utf8

    Move-Item -Path $tempHistoryPath -Destination $historyPath -Force

    return ,$history
}
function Update-MonitoringMetrics {
    $system = Get-SystemMetrics

    $lines = @(docker ps -a --filter "label=com.docker.compose.project=security-cloud-project" --format '{{json .}}')

    $statsByName = @{}

    try {
        $statsLines = @(docker stats --no-stream --format '{{json .}}')

        foreach ($statsLine in $statsLines) {
            if (-not [string]::IsNullOrWhiteSpace($statsLine)) {
                $stat = $statsLine | ConvertFrom-Json
                $statsByName[$stat.Name] = $stat
            }
        }
    }
    catch {
        Write-Host "Docker stats temporarily unavailable" -ForegroundColor Yellow
    }

    $containers = @(
        foreach ($line in $lines) {
            if (-not [string]::IsNullOrWhiteSpace($line)) {
                $item = $line | ConvertFrom-Json

                $isRunning = $item.Status -like "Up *"

                $health = if ($item.Status -match "\(healthy\)") {
                    "Healthy"
                }
                elseif ($item.Status -match "\(unhealthy\)") {
                    "Unhealthy"
                }
                elseif ($isRunning) {
                    "Running"
                }
                else {
                    "Stopped"
                }

                $stat = $statsByName[$item.Names]

                [PSCustomObject]@{
                    id = $item.ID
                    name = $item.Names
                    image = $item.Image
                    status = $item.Status
                    running = $isRunning
                    health = $health
                    cpu = if ($stat) { $stat.CPUPerc } else { "N/A" }
                    memory = if ($stat) { $stat.MemUsage } else { "N/A" }
                    memoryPercent = if ($stat) { $stat.MemPerc } else { "N/A" }
                    networkIO = if ($stat) { $stat.NetIO } else { "N/A" }
                    blockIO = if ($stat) { $stat.BlockIO } else { "N/A" }
                    pids = if ($stat) { $stat.PIDs } else { "N/A" }
                }
            }
        }
    )

    $runningCount = @($containers | Where-Object { $_.running }).Count
    $healthyCount = @($containers | Where-Object { $_.health -eq "Healthy" }).Count
    $stoppedCount = @($containers | Where-Object { -not $_.running }).Count

    $alerts = @()

    if ($null -ne $system.cpuPercent -and $system.cpuPercent -ge 80) {
        $alerts += [PSCustomObject]@{
            severity = "Warning"
            source = "CPU"
            title = "High CPU usage"
            message = "Windows CPU usage has reached $($system.cpuPercent)%"
            value = $system.cpuPercent
            threshold = 80
        }
    }

    if ($system.memoryPercent -ge 85) {
        $alerts += [PSCustomObject]@{
            severity = "Warning"
            source = "RAM"
            title = "High memory usage"
            message = "Windows memory usage has reached $($system.memoryPercent)%"
            value = $system.memoryPercent
            threshold = 85
        }
    }

    foreach ($disk in $system.disks) {
        if ($disk.usagePercent -ge 90) {
            $alerts += [PSCustomObject]@{
                severity = "Critical"
                source = "Disk $($disk.drive)"
                title = "Low disk capacity"
                message = "$($disk.drive) usage has reached $($disk.usagePercent)%"
                value = $disk.usagePercent
                threshold = 90
            }
        }
    }

    foreach ($container in $containers) {
        if (-not $container.running) {
            $alerts += [PSCustomObject]@{
                severity = "Critical"
                source = $container.name
                title = "Container stopped"
                message = "Container $($container.name) is not running"
                value = $container.status
                threshold = "Running"
            }
        }
        elseif ($container.health -eq "Unhealthy") {
            $alerts += [PSCustomObject]@{
                severity = "Critical"
                source = $container.name
                title = "Container unhealthy"
                message = "Container $($container.name) is unhealthy"
                value = $container.health
                threshold = "Healthy"
            }
        }
    }

    $alertHistory = Update-AlertHistory -CurrentAlerts $alerts

    $data = [PSCustomObject]@{
        updatedAt = (Get-Date).ToString("o")
        count = $runningCount
        runningCount = $runningCount
        healthyCount = $healthyCount
        stoppedCount = $stoppedCount
        system = $system
        alerts = $alerts
        alertHistory = $alertHistory
        containers = $containers
    }

    $tempPath = "$outputPath.tmp"
    $data | ConvertTo-Json -Depth 8 | Set-Content -Path $tempPath -Encoding utf8
    Move-Item -Path $tempPath -Destination $outputPath -Force

    Write-Host "Monitoring metrics updated" -ForegroundColor Green
    Write-Host "CPU: $($system.cpuPercent)% | RAM: $($system.memoryPercent)%"
    Write-Host "Containers: Running=$runningCount Healthy=$healthyCount Stopped=$stoppedCount"
    Write-Host "Active alerts: $($alerts.Count)"
}

do {
    try {
        Update-MonitoringMetrics
    }
    catch {
        Write-Host "Monitoring error: $($_.Exception.Message)" -ForegroundColor Red
    }

    if (-not $Once) {
        Start-Sleep -Seconds 10
    }
} while (-not $Once)


