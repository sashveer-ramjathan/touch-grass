# Installs the terminal app (touchgrass.exe) from a release, on Windows.
#
#   powershell -ExecutionPolicy Bypass -File scripts\install.ps1                  the latest release
#   powershell -ExecutionPolicy Bypass -File scripts\install.ps1 -Version 0.1.0   that release
#   ... -From DIR      from release files already downloaded into DIR
#   ... -To DIR        where to put it (default: %LOCALAPPDATA%\Programs\touch-grass)
#   ... -AddToPath     also add that folder to your user PATH
#
# The repository is private, so downloading needs the GitHub CLI, signed in (gh auth login).
# On macOS and Linux use scripts/install.sh.
param(
    [string]$Version = '',
    [string]$From = '',
    [string]$To = '',
    [switch]$AddToPath
)

$ErrorActionPreference = 'Stop'
$target = 'x86_64-pc-windows-msvc'
$repo = 'sashveer-ramjathan/touch-grass'
if ($env:TOUCHGRASS_REPO) { $repo = $env:TOUCHGRASS_REPO }
if (-not $To) { $To = Join-Path $env:LOCALAPPDATA 'Programs\touch-grass' }
$Version = $Version -replace '^v', ''

$work = Join-Path ([IO.Path]::GetTempPath()) ('touch-grass-install-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $work | Out-Null
$failed = $false
try {
    if ($From) {
        if (-not (Test-Path -PathType Container $From)) { throw "$From is not a folder" }
        $dir = (Resolve-Path $From).Path
    } else {
        if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
            throw "Downloading needs the GitHub CLI (https://cli.github.com), signed in with 'gh auth login'. Or download the release files yourself and pass -From DIR."
        }
        $dir = Join-Path $work 'release'
        New-Item -ItemType Directory -Path $dir | Out-Null
        # With no tag, gh downloads the latest release.
        $tag = @()
        if ($Version) { $tag = @("v$Version") }
        & gh release download @tag --repo $repo --dir $dir --pattern "touchgrass-*-$target.zip" --pattern SHA256SUMS
        if ($LASTEXITCODE -ne 0) {
            throw 'The release could not be downloaded. Is gh signed in (gh auth status), and does the release exist?'
        }
    }

    # With several versions in the folder and none asked for, the last by name is taken.
    $pattern = "touchgrass-*-$target.zip"
    if ($Version) { $pattern = "touchgrass-$Version-$target.zip" }
    $archive = Get-ChildItem -Path $dir -Filter $pattern | Sort-Object Name | Select-Object -Last 1
    if (-not $archive) { throw "No $pattern in $dir" }

    # Nothing is unpacked, let alone run, until it matches the checksum published with it.
    $sums = Join-Path $dir 'SHA256SUMS'
    if (-not (Test-Path $sums)) { throw "$dir has no SHA256SUMS to check $($archive.Name) against" }
    $want = ''
    foreach ($line in Get-Content $sums) {
        $parts = $line.Trim() -split '\s+', 2
        if ($parts.Count -eq 2 -and $parts[1].TrimStart('*') -eq $archive.Name) { $want = $parts[0] }
    }
    $have = (Get-FileHash -Algorithm SHA256 -Path $archive.FullName).Hash
    if (-not $want -or $want -ne $have) {
        throw "$($archive.Name) does not match its checksum, so it was not installed"
    }

    Expand-Archive -Path $archive.FullName -DestinationPath $work
    $binary = Join-Path $work (Join-Path $archive.BaseName 'touchgrass.exe')
    if (-not (Test-Path $binary)) { throw "$($archive.Name) has no touchgrass.exe in it" }

    New-Item -ItemType Directory -Force -Path $To | Out-Null
    $exe = Join-Path $To 'touchgrass.exe'
    try {
        Copy-Item -Force -Path $binary -Destination $exe
    } catch {
        throw "Could not replace $exe. If a meadow is open in a terminal, close it and try again. ($($_.Exception.Message))"
    }

    $said = ''
    try {
        $said = & $exe version
        if ($LASTEXITCODE -ne 0) { throw "it exited with code $LASTEXITCODE" }
    } catch {
        Write-Host "install: installed $exe, but it would not run: $($_.Exception.Message)"
        Write-Host 'install: the program is not signed, so an antivirus rule that blocks programs it has not seen before may be stopping it.'
        $failed = $true
    }

    if (-not $failed) {
        Write-Host "install: $said is at $exe"
        $userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
        $onPath = @($userPath -split ';' | Where-Object { $_ -and ($_.TrimEnd('\') -eq $To.TrimEnd('\')) }).Count -gt 0
        if ($onPath) {
            # Nothing to do.
        } elseif ($AddToPath) {
            [Environment]::SetEnvironmentVariable('Path', (@($userPath, $To) | Where-Object { $_ }) -join ';', 'User')
            Write-Host "install: added $To to your PATH. Open a new terminal to use it."
        } else {
            Write-Host "install: $To is not on your PATH. Run this again with -AddToPath, or add it yourself."
        }
    }
} catch {
    Write-Host "install: $($_.Exception.Message)"
    $failed = $true
} finally {
    Remove-Item -Recurse -Force $work -ErrorAction SilentlyContinue
}
if ($failed) { exit 1 }
