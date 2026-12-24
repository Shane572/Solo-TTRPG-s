# Builds the Android app from ../app, on Windows or on GitHub's Linux machines.
#   pwsh -File android/build.ps1 -Code 5
# Needs a Java JDK (Android Studio has one) and the Android SDK. No Gradle and no downloads.
param([int]$Code = 1)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$exe = if ($IsWindows) { '.exe' } else { '' }

$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { "$env:LOCALAPPDATA/Android/Sdk" }
$tools = (Get-ChildItem "$sdk/build-tools" | Where-Object Name -Match '^[\d.]+$' | Sort-Object { [version]$_.Name } | Select-Object -Last 1).FullName
$jar = (Get-ChildItem "$sdk/platforms" | Where-Object Name -Match '^android-(3[4-9])$' | Sort-Object Name | Select-Object -Last 1).FullName + '/android.jar'
$jdk = if ($env:JAVA_HOME -and (Test-Path "$env:JAVA_HOME/bin/javac$exe")) { "$env:JAVA_HOME/bin" }
  else { Get-ChildItem "$env:ProgramFiles/Android/*/jbr/bin/javac.exe" -ErrorAction Ignore | Select-Object -First 1 -ExpandProperty DirectoryName }
if (-not $jdk) { throw 'No Java compiler found. Install Android Studio, or set JAVA_HOME.' }

# The signing key is what lets a new version install over the old one. Without the same key, everyone
# would have to uninstall first and lose their stories, so never make a new one.
$key = "$PSScriptRoot/signing.keystore"
if (-not (Test-Path $key)) { throw 'android/signing.keystore is missing. See CLAUDE.md.' }

$out = "$PSScriptRoot/build"
if (Test-Path $out) { Remove-Item -Recurse -Force $out }
New-Item -ItemType Directory "$out/classes", "$out/stage" | Out-Null

function Invoke-Tool([string]$Exe, [string[]]$List) { & $Exe @List; if ($LASTEXITCODE) { throw "$(Split-Path $Exe -Leaf) failed" } }

Invoke-Tool "$tools/aapt2$exe" @('compile', '--dir', "$PSScriptRoot/res", '-o', "$out/res.zip")
Invoke-Tool "$tools/aapt2$exe" @('link', '-o', "$out/base.apk", '-I', $jar, '--manifest', "$PSScriptRoot/AndroidManifest.xml",
  '--min-sdk-version', '26', '--target-sdk-version', '34', '--version-code', "$Code", '--version-name', "$Code", "$out/res.zip")
$java = (Get-ChildItem -Recurse "$PSScriptRoot/src" -Filter *.java).FullName
Invoke-Tool "$jdk/javac$exe" (@('-nowarn', '-Xlint:-options', '-Xlint:-deprecation', '--release', '11', '-classpath', $jar, '-d', "$out/classes") + $java)
$classes = (Get-ChildItem -Recurse "$out/classes" -Filter *.class).FullName
Invoke-Tool "$jdk/java$exe" (@('-cp', "$tools/lib/d8.jar", 'com.android.tools.r8.D8', '--release', '--min-api', '26', '--lib', $jar, '--output', $out) + $classes)
# Added with jar, not aapt2: on Windows aapt2 stores subfolders with backslashes and Android cannot find them.
Copy-Item -Recurse "$root/app" "$out/stage/assets"
Invoke-Tool "$jdk/jar$exe" @('ufM', "$out/base.apk", '-C', $out, 'classes.dex', '-C', "$out/stage", 'assets')
Invoke-Tool "$tools/zipalign$exe" @('-f', '-p', '4', "$out/base.apk", "$out/aligned.apk")

$apk = "$root/Solo-RPG-table.apk"
Invoke-Tool "$jdk/java$exe" @('-jar', "$tools/lib/apksigner.jar", 'sign', '--ks', $key, '--ks-pass', 'pass:solorpg', '--ks-key-alias', 'solorpg', '--v4-signing-enabled', 'false', '--out', $apk, "$out/aligned.apk")
Invoke-Tool "$jdk/java$exe" @('-jar', "$tools/lib/apksigner.jar", 'verify', '--print-certs', $apk)
Remove-Item -Recurse -Force $out
"Built version $Code, $([math]::Round((Get-Item $apk).Length / 1MB, 2)) MB"
