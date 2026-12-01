
# NEXORA - Automated MySQL Backup

$BackupFolder = ".\backups"

# Create backups folder if it does not exist
New-Item -ItemType Directory -Force -Path $BackupFolder | Out-Null

# Check that MySQL container is running
$Container = docker inspect -f '{{.State.Running}}' security-mysql

if ($Container -ne "true") {
    Write-Host "ERROR: MySQL container is not running." -ForegroundColor Red
    exit 1
}

# Generate a timestamped backup filename
$Timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$BackupFile = Join-Path $BackupFolder "customers_backup_$Timestamp.sql"

Write-Host "Creating database backup..."

# Export the database
docker exec security-mysql sh -c 'exec mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction --routines --triggers customers_db' |
    Out-File -FilePath $BackupFile -Encoding utf8

# Verify backup result
if ($LASTEXITCODE -ne 0 -or !(Test-Path $BackupFile) -or (Get-Item $BackupFile).Length -eq 0) {
    Write-Host "ERROR: Backup failed." -ForegroundColor Red
    exit 1
}

Write-Host "Backup created successfully:" -ForegroundColor Green
Write-Host $BackupFile
Write-Host "File size: $((Get-Item $BackupFile).Length) bytes"
