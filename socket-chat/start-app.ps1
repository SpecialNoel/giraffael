Write-Host "Starting Node server..."
$env:NODE_ENV = "development"
node -r dotenv/config ./index.js
