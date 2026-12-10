# Tests scripts\install.ps1 against a made-up release in a scratch folder. Nothing is downloaded,
# and the user's PATH is not touched.
#
#   powershell -ExecutionPolicy Bypass -File scripts\tests\install.ps1
#
# The made-up touchgrass.exe is a text file, which Windows will not run. So this covers finding the
# right file, the checksum, unpacking, copying and what is said when the program will not start. A
# real program being installed and run is covered by the release pipeline, which installs what it
# has just built.
$ErrorActionPreference = 'Stop'
$install = Join-Path $PSScriptRoot '..\install.ps1'
$shell = (Get-Process -Id $PID).Path
$target = 'x86_64-pc-windows-msvc'
$scratch = Join-Path ([IO.Path]::GetTempPath()) ('touch-grass-install-test-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $scratch | Out-Null
$script:passed = 0
$script:failed = 0

function Check([string]$What, $Got, $Expected) {
    if ($Got -eq $Expected) { $script:passed++ } else {
        $script:failed++
        Write-Host "FAIL: $What`n  expected: $Expected`n  got:      $Got"
    }
}

function Has([string]$What, [string]$Text, [string]$Part) {
    if ($Text.Contains($Part)) { $script:passed++ } else {
        $script:failed++
        Write-Host "FAIL: $What`n  expected to find: $Part`n  in:               $Text"
    }
}

# A release folder holding the given versions, each with a touchgrass.exe that names its version.
function New-Release([string]$Dir, [string[]]$Versions) {
    New-Item -ItemType Directory -Force -Path $Dir | Out-Null
    $lines = @()
    foreach ($version in $Versions) {
        $name = "touchgrass-$version-$target"
        $pack = Join-Path $scratch "pack\$name"
        New-Item -ItemType Directory -Force -Path $pack | Out-Null
        Set-Content -Path (Join-Path $pack 'touchgrass.exe') -Value "not a program: $version"
        $zip = Join-Path $Dir "$name.zip"
        Compress-Archive -Force -Path $pack -DestinationPath $zip
        $lines += '{0}  {1}' -f (Get-FileHash -Algorithm SHA256 -Path $zip).Hash.ToLower(), "$name.zip"
    }
    Set-Content -Path (Join-Path $Dir 'SHA256SUMS') -Value $lines
}

# Runs the installer in its own process, and returns what it said and its exit code.
function Invoke-Install([string[]]$Arguments) {
    $output = & $shell -NoProfile -ExecutionPolicy Bypass -File $install @Arguments 2>&1 | Out-String
    return @{ Said = $output; Code = $LASTEXITCODE }
}

try {
    $one = Join-Path $scratch 'one'
    New-Release $one @('0.1.0')
    $bin = Join-Path $scratch 'bin'
    $run = Invoke-Install @('-From', $one, '-To', $bin)
    Check 'the made-up program is copied into place' (Get-Content (Join-Path $bin 'touchgrass.exe')) 'not a program: 0.1.0'
    Check 'a program that will not start fails the install' $run.Code 1
    Has 'and says that it would not run' $run.Said 'but it would not run'
    Has 'and says what may be stopping it' $run.Said 'antivirus'

    $two = Join-Path $scratch 'two'
    New-Release $two @('0.1.0', '0.2.0')
    $latest = Join-Path $scratch 'latest'
    Invoke-Install @('-From', $two, '-To', $latest) | Out-Null
    Check 'with no version asked for, the last is taken' (Get-Content (Join-Path $latest 'touchgrass.exe')) 'not a program: 0.2.0'
    $asked = Join-Path $scratch 'asked'
    Invoke-Install @('-From', $two, '-To', $asked, '-Version', 'v0.1.0') | Out-Null
    Check 'a version can be asked for, with or without the v' (Get-Content (Join-Path $asked 'touchgrass.exe')) 'not a program: 0.1.0'
    $run = Invoke-Install @('-From', $two, '-To', (Join-Path $scratch 'none'), '-Version', '0.3.0')
    Check 'a version that is not there fails' $run.Code 1
    Has 'and says which file is missing' $run.Said "No touchgrass-0.3.0-$target.zip"

    $tampered = Join-Path $scratch 'tampered'
    New-Release $tampered @('0.1.0')
    Add-Content -Path (Join-Path $tampered "touchgrass-0.1.0-$target.zip") -Value 'tampered'
    $tamperedBin = Join-Path $scratch 'tampered-bin'
    $run = Invoke-Install @('-From', $tampered, '-To', $tamperedBin)
    Check 'a file that does not match its checksum fails' $run.Code 1
    Has 'and says so' $run.Said 'does not match its checksum'
    Check 'and nothing is installed' (Test-Path $tamperedBin) $false

    $unsigned = Join-Path $scratch 'unsigned'
    New-Release $unsigned @('0.1.0')
    Remove-Item (Join-Path $unsigned 'SHA256SUMS')
    $run = Invoke-Install @('-From', $unsigned, '-To', (Join-Path $scratch 'unsigned-bin'))
    Check 'a folder with no checksums fails' $run.Code 1
    Has 'and says so' $run.Said 'no SHA256SUMS'

    $run = Invoke-Install @('-From', (Join-Path $scratch 'nowhere'))
    Check 'a folder that is not there fails' $run.Code 1
    Has 'and says so' $run.Said 'is not a folder'
} finally {
    Remove-Item -Recurse -Force $scratch -ErrorAction SilentlyContinue
}

Write-Host "install tests: $script:passed passed, $script:failed failed"
if ($script:failed -gt 0) { exit 1 }
