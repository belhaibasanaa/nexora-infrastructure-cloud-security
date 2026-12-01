$ErrorActionPreference = "Stop"

$outputPath = Join-Path $PSScriptRoot "docker-metrics\containers.json"

while ($true) {
    try {
        # Get all containers belonging to this Compose project
        $lines = @(docker ps -a --filter "label=com.docker.compose.project=security-cloud-project" --format '{{json .}}')

        # Get live resource usage for running containers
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
            Write-Host "Docker stats temporarily unavailable"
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
                        id            = $item.ID
                        name          = $item.Names
                        image         = $item.Image
                        status        = $item.Status
                        running       = $isRunning
                        health        = $health
                        cpu           = if ($stat) { $stat.CPUPerc } else { "N/A" }
                        memory        = if ($stat) { $stat.MemUsage } else { "N/A" }
                        memoryPercent = if ($stat) { $stat.MemPerc } else { "N/A" }
                        networkIO     = if ($stat) { $stat.NetIO } else { "N/A" }
                        blockIO       = if ($stat) { $stat.BlockIO } else { "N/A" }
                        pids          = if ($stat) { $stat.PIDs } else { "N/A" }
                    }
                }
            }
        )

        $runningCount = @($containers | Where-Object { $_.running }).Count
        $healthyCount = @($containers | Where-Object { $_.health -eq "Healthy" }).Count
        $stoppedCount = @($containers | Where-Object { -not $_.running }).Count

        $data = @{
            updatedAt    = (Get-Date).ToString("o")
            count        = $runningCount
            runningCount = $runningCount
            healthyCount = $healthyCount
            stoppedCount = $stoppedCount
            containers   = $containers
        }

        $tempPath = "$outputPath.tmp"
        $data | ConvertTo-Json -Depth 5 | Set-Content -Path $tempPath -Encoding utf8
        Move-Item -Path $tempPath -Destination $outputPath -Force

        Write-Host "Docker metrics updated: Running=$runningCount Healthy=$healthyCount Stopped=$stoppedCount"
    }
    catch {
        Write-Host "Docker metrics error: $($_.Exception.Message)"
    }

    Start-Sleep -Seconds 10
}