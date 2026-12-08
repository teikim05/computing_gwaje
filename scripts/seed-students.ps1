param(
  [string]$CsvPath = (Join-Path $PSScriptRoot "..\data\students.csv"),
  [string]$OutPath = (Join-Path $PSScriptRoot "..\js\students-seed.js"),
  [ValidateSet("skip", "overwrite")]
  [string]$DuplicateMode = "skip",
  [int]$Iterations = 5000
)

Add-Type -AssemblyName System.Security

function New-Pbkdf2Sha256Hash {
  param(
    [string]$Password,
    [int]$Iter = 5000
  )
  $salt = New-Object byte[] 16
  $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  $rng.GetBytes($salt)
  $rng.Dispose()

  $kdf = New-Object System.Security.Cryptography.Rfc2898DeriveBytes(
    $Password,
    $salt,
    $Iter,
    [System.Security.Cryptography.HashAlgorithmName]::SHA256
  )
  $dk = $kdf.GetBytes(32)
  $kdf.Dispose()

  $saltHex = ([BitConverter]::ToString($salt) -replace '-', '').ToLower()
  $dkHex = ([BitConverter]::ToString($dk) -replace '-', '').ToLower()
  return "pbkdf2_sha256`$$Iter`$$saltHex`$$dkHex"
}

if (-not (Test-Path $CsvPath)) {
  Write-Error "CSV file not found: $CsvPath"
  exit 1
}

$lines = Get-Content -Path $CsvPath -Encoding UTF8 | Where-Object { $_.Trim() -ne "" }
if ($lines.Count -lt 2) {
  Write-Error "CSV file has no data rows."
  exit 1
}

$seedMap = [ordered]@{}
$inserted = 0
$overwritten = 0
$skipped = 0
$errors = @()

for ($i = 1; $i -lt $lines.Count; $i++) {
  $rowNum = $i + 1
  $cols = $lines[$i].Split(',') | ForEach-Object { $_.Trim() }
  if ($cols.Count -lt 2) {
    $errors += "Row ${rowNum}: column count < 2"
    continue
  }

  $studentId = $cols[0]
  $rawPw = $cols[1]
  $name = if ($cols.Count -ge 3 -and $cols[2] -ne "") { $cols[2] } else { "" }

  if ($studentId -notmatch '^\d{6,12}$') {
    $errors += "Row ${rowNum} ($studentId): invalid 6-12 digit student ID"
    continue
  }
  if ($rawPw -notmatch '^[a-z0-9]{6,32}$') {
    $errors += "Row ${rowNum} ($studentId): password must be 6-32 lowercase alphanumeric chars"
    continue
  }

  if ($seedMap.Contains($studentId)) {
    if ($DuplicateMode -eq "skip") {
      $skipped++
      continue
    } else {
      $overwritten++
    }
  } else {
    $inserted++
  }

  $hash = New-Pbkdf2Sha256Hash -Password $rawPw -Iter $Iterations
  $seedMap[$studentId] = [PSCustomObject]@{
    student_id    = $studentId
    password_hash = $hash
    name          = $name
    role          = "student"
    source        = "csv"
  }
}

$records = @($seedMap.Values)
$json = $records | ConvertTo-Json -Depth 4
if ($records.Count -eq 1) {
  $json = "[$json]"
}

$jsContent = @"
// Auto-generated from data/students.csv by scripts/seed-students.ps1
// Contains PBKDF2-HMAC-SHA256 password hashes only (no plaintext passwords).
window.INITIAL_STUDENTS_SEED = $json;
"@

[System.IO.File]::WriteAllText($OutPath, $jsContent, [System.Text.UTF8Encoding]::new($false))

Write-Host "CSV Seed Complete:"
Write-Host "  Total rows processed: $($lines.Count - 1)"
Write-Host "  Inserted: $inserted, Overwritten: $overwritten, Skipped: $skipped, Errors: $($errors.Count)"
if ($errors.Count -gt 0) {
  $errors | ForEach-Object { Write-Warning $_ }
}

