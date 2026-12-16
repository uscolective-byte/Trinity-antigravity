param([switch]$Enroll)
$ErrorActionPreference = 'Stop'
$keyName = 'Trinity-Training-Heartbeat-v1'
$provider = [System.Security.Cryptography.CngProvider]::MicrosoftSoftwareKeyStorageProvider
$algorithm = [System.Security.Cryptography.CngAlgorithm]::Rsa
$keyClass = [System.Security.Cryptography.CngKey]
if (-not $keyClass::Exists($keyName,$provider)) {
    if (-not $Enroll) { throw 'Device not enrolled' }
    $params = [System.Security.Cryptography.CngKeyCreationParameters]::new()
    $params.Provider = $provider
    $params.KeyUsage = [System.Security.Cryptography.CngKeyUsages]::Signing
    $params.ExportPolicy = [System.Security.Cryptography.CngExportPolicies]::None
    $params.Parameters.Add([System.Security.Cryptography.CngProperty]::new('Length',[BitConverter]::GetBytes([int]2048),[System.Security.Cryptography.CngPropertyOptions]::None))
    $key = $keyClass::Create($algorithm,$keyName,$params)
} else {
    $key = $keyClass::Open($keyName,$provider)
}
function ConvertTo-Base64Url([byte[]]$Bytes) {
    return [Convert]::ToBase64String($Bytes).TrimEnd('=').Replace('+','-').Replace('/','_')
}
try {
    $rsa = [System.Security.Cryptography.RSACng]::new($key)
    try {
        if ($rsa.KeySize -ne 2048 -or $key.ExportPolicy -ne [System.Security.Cryptography.CngExportPolicies]::None) { throw 'Unexpected device key policy' }
        if ($Enroll) {
            $pub = $rsa.ExportParameters($false)
            @{kty='RSA'; n=(ConvertTo-Base64Url $pub.Modulus); e=(ConvertTo-Base64Url $pub.Exponent)} | ConvertTo-Json -Compress
            return
        }
        $health = Invoke-RestMethod -Uri 'http://127.0.0.1:8791/health' -TimeoutSec 5 -MaximumRedirection 0
        if ($health.status -ne 'ready' -or $health.service -ne 'Trinity Local Gateway') { throw 'Local gateway not ready' }
        $timestamp = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
        $message = "trinity:training-heartbeat:v1`npc-heartbeat-training.auru.dev`nbasterix-training`n$timestamp"
        $signature = $rsa.SignData([Text.Encoding]::UTF8.GetBytes($message),[System.Security.Cryptography.HashAlgorithmName]::SHA256,[System.Security.Cryptography.RSASignaturePadding]::Pkcs1)
        $body = @{timestamp=$timestamp; signature=(ConvertTo-Base64Url $signature)} | ConvertTo-Json -Compress
        $result = Invoke-WebRequest -UseBasicParsing -Uri 'https://pc-heartbeat-training.auru.dev/v1/heartbeat' -Method Post -ContentType 'application/json' -Body $body -TimeoutSec 15 -MaximumRedirection 0
        if ([int]$result.StatusCode -ne 204) { throw 'Cloudflare did not acknowledge the heartbeat' }
        'Training heartbeat acknowledged (HTTP 204)'
    } finally { $rsa.Dispose() }
} finally { $key.Dispose() }
