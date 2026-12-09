# Servidor local da Calculadora de Custos 3D (Orca3D).
# Uso: clique duas vezes em iniciar-calculadora.bat (ou rode este arquivo no PowerShell).
# Nao precisa instalar nada: usa o servidor HTTP que ja vem no Windows.
# (arquivo sem acentos de proposito: o PowerShell 5 le .ps1 sem BOM como ANSI)
param([int]$Port = 4173, [switch]$NoBrowser)

$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath((Split-Path -Parent $MyInvocation.MyCommand.Path))
$types = @{
  '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.css' = 'text/css; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'; '.svg' = 'image/svg+xml'; '.png' = 'image/png'; '.jpg' = 'image/jpeg'
  '.jpeg' = 'image/jpeg'; '.webp' = 'image/webp'; '.ico' = 'image/x-icon'; '.txt' = 'text/plain; charset=utf-8'
  '.md' = 'text/plain; charset=utf-8'; '.wasm' = 'application/wasm'; '.webmanifest' = 'application/manifest+json; charset=utf-8'
}

# procura uma porta livre a partir da 4173
$listener = $null
for ($p = $Port; $p -lt $Port + 20; $p++) {
  $candidate = [System.Net.HttpListener]::new()
  try {
    $candidate.Prefixes.Add("http://localhost:$p/")
    $candidate.Start()
    $listener = $candidate
    $Port = $p
    break
  } catch {
    $candidate.Close()
  }
}
if (-not $listener) { Write-Host "Nenhuma porta livre entre $Port e $($Port + 19)." -ForegroundColor Red; exit 1 }

$url = "http://localhost:$Port/"
Write-Host ""
Write-Host "  Calculadora de Custos 3D rodando em $url" -ForegroundColor Green
Write-Host "  Para desligar, feche esta janela (ou aperte Ctrl + C)."
Write-Host ""
if (-not $NoBrowser) { Start-Process $url }

try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $res = $ctx.Response
    try {
      $rel = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath).TrimStart('/')
      if ([string]::IsNullOrWhiteSpace($rel) -or $rel.EndsWith('/')) { $rel = $rel + 'index.html' }
      $file = [IO.Path]::GetFullPath((Join-Path $root $rel))
      # bloqueia ../ para fora da pasta do projeto
      $inside = $file.StartsWith($root + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)
      if ($inside -and (Test-Path -LiteralPath $file -PathType Leaf)) {
        $bytes = [IO.File]::ReadAllBytes($file)
        $ext = [IO.Path]::GetExtension($file).ToLower()
        $res.ContentType = if ($types.ContainsKey($ext)) { $types[$ext] } else { 'application/octet-stream' }
        $res.Headers['Cache-Control'] = 'no-cache'
        $res.ContentLength64 = $bytes.Length
        $res.OutputStream.Write($bytes, 0, $bytes.Length)
      } else {
        $res.StatusCode = 404
        $msg = [Text.Encoding]::UTF8.GetBytes('Arquivo nao encontrado')
        $res.OutputStream.Write($msg, 0, $msg.Length)
      }
    } catch {
      try { $res.StatusCode = 500 } catch {}
    } finally {
      $res.Close()
    }
  }
} finally {
  $listener.Stop()
  $listener.Close()
}
