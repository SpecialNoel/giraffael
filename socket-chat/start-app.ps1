$service = Get-Service -Name Memurai

if ($service.Status -ne "Running") {
    Write-Host "Starting Memurai..."
    Start-Service Memurai
} else {
    Write-Host "Memurai is already running"
}

Write-Host "Starting Node server..."
$env:NODE_ENV = "development"
node -r dotenv/config ./index.js
