$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 4173)
$listener.Start()
Write-Host "Calculadora de Custos 3D: http://localhost:4173/"
while ($true) {
  $client = $listener.AcceptTcpClient()
  $stream = $client.GetStream()
  $reader = [System.IO.StreamReader]::new($stream)
  $requestLine = $reader.ReadLine()
  while (($line = $reader.ReadLine()) -ne $null -and $line -ne '') { }
  $path = (($requestLine -split ' ')[1]).TrimStart('/')
  if ([string]::IsNullOrWhiteSpace($path)) { $path = 'index.html' }
  $file = Join-Path $root $path
  if (Test-Path -LiteralPath $file -PathType Leaf) {
    $bytes = [System.IO.File]::ReadAllBytes($file)
    $contentType = switch ([IO.Path]::GetExtension($file)) {
      '.html' { 'text/html; charset=utf-8' }
      '.js' { 'text/javascript; charset=utf-8' }
      '.css' { 'text/css; charset=utf-8' }
      default { 'application/octet-stream' }
    }
    $header = "HTTP/1.1 200 OK`r`nContent-Type: $contentType`r`nContent-Length: $($bytes.Length)`r`nConnection: close`r`n`r`n"
    $headerBytes = [Text.Encoding]::UTF8.GetBytes($header)
    $stream.Write($headerBytes, 0, $headerBytes.Length)
    $stream.Write($bytes, 0, $bytes.Length)
  } else {
    $headerBytes = [Text.Encoding]::UTF8.GetBytes("HTTP/1.1 404 Not Found`r`nConnection: close`r`n`r`n")
    $stream.Write($headerBytes, 0, $headerBytes.Length)
  }
  $stream.Close()
  $client.Close()
}
