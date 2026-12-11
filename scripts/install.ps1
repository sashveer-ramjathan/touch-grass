# Installs the terminal app (touchgrass.exe) from a release, on Windows.
#
#   powershell -ExecutionPolicy Bypass -File scripts\install.ps1                  the latest release
#   powershell -ExecutionPolicy Bypass -File scripts\install.ps1 -Version 0.1.0   that release
#   ... -From DIR      from release files already downloaded into DIR
#   ... -To DIR        where to put it (default: %LOCALAPPDATA%\Programs\touch-grass)
#   ... -AddToPath     also add that folder to your user PATH
#
# Downloads come straight from the release on GitHub. Running it again updates.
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
        $dir = Join-Path $work 'release'
        New-Item -ItemType Directory -Path $dir | Out-Null
        # Windows PowerShell 5.1 does not offer TLS 1.2 unless asked, and GitHub accepts nothing older.
        [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
        $progress = $ProgressPreference
        $ProgressPreference = 'SilentlyContinue'   # the progress bar makes downloads many times slower
        try {
            if (-not $Version) {
                # The address of the latest release redirects to the page of its tag. GitHub's API would
                # answer the same question, but only 60 times an hour for everybody behind one network
                # address, which an office uses up.
                $location = ''
                try {
                    $request = [Net.HttpWebRequest]::Create("https://github.com/$repo/releases/latest")
                    $request.Method = 'HEAD'
                    $request.AllowAutoRedirect = $false
                    $request.UserAgent = 'touch-grass-install'
                    $response = $request.GetResponse()
                    try { $location = [string]$response.Headers['Location'] } finally { $response.Close() }
                } catch {
                    throw "Could not reach the releases of $repo. Pass -Version to name one."
                }
                if ($location -match '/releases/tag/v([^/?#]+)$') { $Version = $Matches[1] }
                if (-not $Version) { throw "Could not find the latest release of $repo (is there one yet?). Pass -Version to name one." }
            }
            foreach ($file in @("touchgrass-$Version-$target.zip", 'SHA256SUMS')) {
                try {
                    Invoke-WebRequest -UseBasicParsing -Uri "https://github.com/$repo/releases/download/v$Version/$file" -OutFile (Join-Path $dir $file)
                } catch {
                    throw "Could not download $file for version $Version. Does that release exist?"
                }
            }
        } finally {
            $ProgressPreference = $progress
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
