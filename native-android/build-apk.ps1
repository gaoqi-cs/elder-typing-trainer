$ErrorActionPreference = 'Stop'

$project = Split-Path -Parent $PSScriptRoot
$native = $PSScriptRoot
$sdk = Join-Path $project '.android-sdk'
$buildTools = Join-Path $sdk 'build-tools\36.0.0'
$androidJar = Join-Path $sdk 'platforms\android-36\android.jar'
$javaBin = Split-Path -Parent (Get-Command javac).Source
$build = Join-Path $native 'build'
$assets = Join-Path $build 'assets'
$classes = Join-Path $build 'classes'
$generated = Join-Path $build 'generated'
$dex = Join-Path $build 'dex'
$output = Join-Path $project 'output\android'
$apk = Join-Path $output 'anxin-typing-v1.0.0.apk'

function Assert-Success([string]$step) {
    if ($LASTEXITCODE -ne 0) { throw "$step failed with exit code $LASTEXITCODE" }
}

Remove-Item -LiteralPath $build -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Path $assets,$classes,$generated,$dex,$output -Force | Out-Null
Copy-Item -LiteralPath (Join-Path $project 'index.html'),(Join-Path $project 'styles.css'),(Join-Path $project 'app.js') -Destination $assets

& (Join-Path $buildTools 'aapt2.exe') compile --dir (Join-Path $native 'res') -o (Join-Path $build 'resources.zip')
Assert-Success 'Resource compilation'
& (Join-Path $buildTools 'aapt2.exe') link -o (Join-Path $build 'unsigned.apk') -I $androidJar --manifest (Join-Path $native 'AndroidManifest.xml') --java $generated --min-sdk-version 24 --target-sdk-version 36 --version-code 1 --version-name '1.0.0' -A $assets (Join-Path $build 'resources.zip')
Assert-Success 'Resource linking'

$javaSources = Get-ChildItem -LiteralPath (Join-Path $native 'src') -Recurse -Filter '*.java' | Select-Object -ExpandProperty FullName
$generatedSources = Get-ChildItem -LiteralPath $generated -Recurse -Filter '*.java' | Select-Object -ExpandProperty FullName
& (Join-Path $javaBin 'javac.exe') -encoding UTF-8 -source 8 -target 8 -classpath $androidJar -d $classes $javaSources $generatedSources
Assert-Success 'Java compilation'
Push-Location $classes
try { & (Join-Path $javaBin 'jar.exe') cf (Join-Path $build 'classes.jar') '.' } finally { Pop-Location }
Assert-Success 'Class archive creation'
& (Join-Path $buildTools 'd8.bat') --lib $androidJar --min-api 24 --output $dex (Join-Path $build 'classes.jar')
Assert-Success 'DEX compilation'

Push-Location $dex
try { & (Join-Path $buildTools 'aapt.exe') add -f (Join-Path $build 'unsigned.apk') 'classes.dex' } finally { Pop-Location }
Assert-Success 'DEX packaging'
& (Join-Path $buildTools 'zipalign.exe') -f -p 4 (Join-Path $build 'unsigned.apk') (Join-Path $build 'aligned.apk')
Assert-Success 'APK alignment'

$keystore = Join-Path $native 'anxin-release.keystore'
if (-not (Test-Path -LiteralPath $keystore)) {
    & (Join-Path $javaBin 'keytool.exe') -genkeypair -v -keystore $keystore -storepass 'anxintyping' -keypass 'anxintyping' -alias 'anxin' -keyalg RSA -keysize 2048 -validity 10000 -dname 'CN=Anxin Typing, OU=Personal, O=Anxin, L=Shanghai, ST=Shanghai, C=CN'
    Assert-Success 'Signing key creation'
}
& (Join-Path $buildTools 'apksigner.bat') sign --ks $keystore --ks-key-alias 'anxin' --ks-pass 'pass:anxintyping' --key-pass 'pass:anxintyping' --out $apk (Join-Path $build 'aligned.apk')
Assert-Success 'APK signing'
& (Join-Path $buildTools 'apksigner.bat') verify --verbose --print-certs $apk
Assert-Success 'APK signature verification'
Get-Item -LiteralPath $apk | Select-Object FullName,Length,LastWriteTime
