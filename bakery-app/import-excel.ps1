param([Parameter(Mandatory=$true)][string]$WorkbookPath)
$path = (Resolve-Path -LiteralPath $WorkbookPath).Path
$out = Join-Path $PSScriptRoot 'data\database.json'
Add-Type -AssemblyName System.IO.Compression
$stream = [IO.File]::Open($path, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::ReadWrite)
$zip = [IO.Compression.ZipArchive]::new($stream, [IO.Compression.ZipArchiveMode]::Read)
function XmlEntry($name) {
  $entry = $zip.GetEntry($name)
  $reader = [IO.StreamReader]::new($entry.Open())
  try { return [xml]$reader.ReadToEnd() } finally { $reader.Dispose() }
}
$book = XmlEntry 'xl/workbook.xml'
$names = @($book.workbook.sheets.sheet | ForEach-Object { $_.name })
$result = @()
for ($i=1; $i -le $names.Count; $i++) {
  $sheet = XmlEntry "xl/worksheets/sheet$i.xml"
  $rows = @()
  foreach ($row in @($sheet.worksheet.sheetData.row)) {
    $values = @{}
    foreach ($cell in @($row.c)) {
      if ($null -eq $cell) { continue }
      $column = [regex]::Match($cell.r, '^[A-Z]+').Value
      $v = $cell.SelectSingleNode("*[local-name()='v']")
      $inline = $cell.SelectSingleNode("*[local-name()='is']")
      $formula = $cell.SelectSingleNode("*[local-name()='f']")
      if ($inline) { $value = $inline.InnerText }
      elseif ($v) {
        $number = 0.0
        if ([double]::TryParse($v.InnerText, [Globalization.NumberStyles]::Any, [Globalization.CultureInfo]::InvariantCulture, [ref]$number)) { $value = $number }
        else { $value = $v.InnerText }
      }
      elseif ($formula) { $value = $null }
      else { continue }
      $values[$column] = $value
    }
    if ($values.Count) { $rows += @{ number = [int]$row.r; cells = $values } }
  }
  $result += @{ name = $names[$i-1]; rows = $rows }
}
$zip.Dispose(); $stream.Dispose()
New-Item -ItemType Directory -Force -Path (Split-Path $out) | Out-Null
$json = ConvertTo-Json -InputObject $result -Depth 20 -Compress
[IO.File]::WriteAllText($out, $json, [Text.UTF8Encoding]::new($false))
Write-Output "Exported $($result.Count) sheets to $out"

