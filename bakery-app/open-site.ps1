$ErrorActionPreference = 'Stop'
$siteUrl = 'http://127.0.0.1:3001/'

function Test-BakerySite {
    try {
        $response = Invoke-WebRequest -Uri $siteUrl -UseBasicParsing -TimeoutSec 2
        return $response.StatusCode -eq 200 -and $response.Content.Contains('Хлебник')
    } catch {
        return $false
    }
}

try {
    if (-not (Test-BakerySite)) {
        $node = Get-Command node -ErrorAction Stop
        Start-Process -FilePath $node.Source -ArgumentList 'server.js' -WorkingDirectory $PSScriptRoot -WindowStyle Hidden
        for ($attempt = 0; $attempt -lt 30 -and -not (Test-BakerySite); $attempt++) {
            Start-Sleep -Milliseconds 200
        }
    }
    if (-not (Test-BakerySite)) { throw 'Сервер не запустился. Проверьте Node.js и свободен ли порт 3001.' }
    Start-Process -FilePath $siteUrl
    Write-Host "Сайт открыт: $siteUrl"
} catch {
    Write-Host "Не удалось открыть сайт: $($_.Exception.Message)"
    exit 1
}
