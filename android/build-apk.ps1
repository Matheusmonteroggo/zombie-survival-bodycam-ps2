# Gera o APK do Noite na Mata sem Gradle, usando apenas o Android SDK
# (aapt2 + javac + d8 + zipalign + apksigner).
#
# Uso:
#   powershell -ExecutionPolicy Bypass -File android\build-apk.ps1
#
# Requisitos: JDK 17+ e Android SDK com platforms;android-35 e build-tools;35.0.0.
# O APK final sai em android\dist\NoiteNaMata-<versao>.apk

param(
    [string]$SdkRoot = "",
    [string]$JdkHome = "",
    [string]$Version = "1.6.1",
    [int]$VersionCode = 160
)

$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $PSScriptRoot
$androidRoot = $PSScriptRoot
$appRoot = Join-Path $androidRoot "app\src\main"
$buildDir = Join-Path $androidRoot "build"
$genDir = Join-Path $buildDir "gen"
$classesDir = Join-Path $buildDir "classes"
$dexDir = Join-Path $buildDir "dex"
$distDir = Join-Path $androidRoot "dist"
$keystoreDir = Join-Path $androidRoot "keystore"
$keystorePath = Join-Path $keystoreDir "noite-na-mata.jks"
$keystoreProps = Join-Path $keystoreDir "keystore.properties"

function Find-Jdk {
    if ($JdkHome -and (Test-Path (Join-Path $JdkHome "bin\javac.exe"))) { return $JdkHome }
    if ($env:JAVA_HOME -and (Test-Path (Join-Path $env:JAVA_HOME "bin\javac.exe"))) { return $env:JAVA_HOME }
    $candidates = @(
        (Join-Path $env:LOCALAPPDATA "Programs\openjdk\jdk-18.0.2.1"),
        (Join-Path $env:LOCALAPPDATA "Programs\openjdk\jdk-25.0.4.1+1"),
        "C:\Program Files\Eclipse Adoptium\jdk-17",
        "C:\Program Files\Java\jdk-17"
    )
    foreach ($candidate in $candidates) {
        if (Test-Path (Join-Path $candidate "bin\javac.exe")) { return $candidate }
    }
    $found = Get-ChildItem (Join-Path $env:LOCALAPPDATA "Programs\openjdk") -Directory -ErrorAction SilentlyContinue |
        Where-Object { Test-Path (Join-Path $_.FullName "bin\javac.exe") } |
        Sort-Object Name -Descending |
        Select-Object -First 1
    if ($found) { return $found.FullName }
    throw "JDK nao encontrado. Instale um JDK 17+ ou passe -JdkHome."
}

function Find-Sdk {
    $roots = @()
    if ($SdkRoot) { $roots += $SdkRoot }
    if ($env:ANDROID_HOME) { $roots += $env:ANDROID_HOME }
    if ($env:ANDROID_SDK_ROOT) { $roots += $env:ANDROID_SDK_ROOT }
    $roots += (Join-Path $env:LOCALAPPDATA "Android\Sdk")
    foreach ($root in $roots) {
        if ($root -and (Test-Path (Join-Path $root "platforms\android-35\android.jar"))) { return $root }
    }
    throw "Android SDK com platforms;android-35 nao encontrado. Rode sdkmanager ou passe -SdkRoot."
}

function Find-BuildTool([string]$sdk, [string]$name) {
    $toolsRoot = Join-Path $sdk "build-tools"
    $versions = Get-ChildItem $toolsRoot -Directory -ErrorAction SilentlyContinue |
        Sort-Object { [version]($_.Name -replace '[^0-9.]', '') } -Descending
    foreach ($version in $versions) {
        $candidate = Join-Path $version.FullName $name
        if (Test-Path $candidate) { return $candidate }
    }
    throw "build-tool $name nao encontrado em $toolsRoot."
}

$jdk = Find-Jdk
$sdk = Find-Sdk
$env:JAVA_HOME = $jdk
$env:PATH = (Join-Path $jdk "bin") + ";" + $env:PATH

$androidJar = Join-Path $sdk "platforms\android-35\android.jar"
$aapt2 = Find-BuildTool $sdk "aapt2.exe"
$d8 = Find-BuildTool $sdk "d8.bat"
$zipalign = Find-BuildTool $sdk "zipalign.exe"
$apksigner = Find-BuildTool $sdk "apksigner.bat"
$javac = Join-Path $jdk "bin\javac.exe"
$keytool = Join-Path $jdk "bin\keytool.exe"

Write-Host "JDK:        $jdk"
Write-Host "SDK:        $sdk"
Write-Host "Build-tools: $(Split-Path $aapt2 -Parent)"

if (Test-Path $buildDir) { Remove-Item $buildDir -Recurse -Force }
New-Item -ItemType Directory -Force -Path $genDir, $classesDir, $dexDir, $distDir, $keystoreDir | Out-Null

# 1) Recursos
Write-Host "`n[1/6] Compilando recursos (aapt2 compile)..." -ForegroundColor Cyan
$resZip = Join-Path $buildDir "resources.zip"
& $aapt2 compile --dir (Join-Path $appRoot "res") -o $resZip
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile falhou." }

# 2) Manifest + recursos -> APK base + R.java
Write-Host "[2/6] Linkando recursos (aapt2 link)..." -ForegroundColor Cyan
$unsignedApk = Join-Path $buildDir "unsigned.apk"
$manifest = Join-Path $appRoot "AndroidManifest.xml"
& $aapt2 link -o $unsignedApk -I $androidJar --manifest $manifest --java $genDir --auto-add-overlay --version-code $VersionCode --version-name $Version $resZip
if ($LASTEXITCODE -ne 0) { throw "aapt2 link falhou." }

# 3) Java -> .class
Write-Host "[3/6] Compilando Java (javac)..." -ForegroundColor Cyan
$javaFiles = @(Get-ChildItem -Path (Join-Path $appRoot "java"), $genDir -Recurse -Filter *.java | ForEach-Object FullName)
& $javac -encoding UTF-8 -source 8 -target 8 -bootclasspath $androidJar -classpath $androidJar -d $classesDir $javaFiles
if ($LASTEXITCODE -ne 0) { throw "javac falhou." }

# 4) .class -> classes.dex
Write-Host "[4/6] Convertendo para DEX (d8)..." -ForegroundColor Cyan
$classFiles = @(Get-ChildItem $classesDir -Recurse -Filter *.class | ForEach-Object FullName)
& $d8 --lib $androidJar --min-api 26 --output $dexDir $classFiles
if ($LASTEXITCODE -ne 0) { throw "d8 falhou." }

Write-Host "[5/6] Montando e assinando o APK..." -ForegroundColor Cyan
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::Open($unsignedApk, [System.IO.Compression.ZipArchiveMode]::Update)
[System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
    $zip,
    (Join-Path $dexDir "classes.dex"),
    "classes.dex",
    [System.IO.Compression.CompressionLevel]::Optimal
) | Out-Null
$zip.Dispose()

$alignedApk = Join-Path $buildDir "aligned.apk"
& $zipalign -f -p 4 $unsignedApk $alignedApk
if ($LASTEXITCODE -ne 0) { throw "zipalign falhou." }

# Keystore local (nao versionado). Guarde este arquivo para futuras atualizacoes.
if (-not (Test-Path $keystoreProps)) {
    $password = [guid]::NewGuid().ToString("N").Substring(0, 24)
    @(
        "storePassword=$password",
        "keyPassword=$password",
        "keyAlias=noitenamata"
    ) | Set-Content -Path $keystoreProps -Encoding ASCII
    Write-Host "Keystore.properties criado em $keystoreProps" -ForegroundColor Yellow
}
$props = ConvertFrom-StringData (Get-Content $keystoreProps -Raw)
$alias = $props.keyAlias
$storePass = $props.storePassword
$keyPass = $props.keyPassword

if (-not (Test-Path $keystorePath)) {
    & $keytool -genkeypair -v -keystore $keystorePath -alias $alias -keyalg RSA -keysize 2048 `
        -validity 10000 -storepass $storePass -keypass $keyPass `
        -dname "CN=Noite na Mata, OU=Games, O=Matheusmonteroggo, L=Catalao, ST=Goias, C=BR"
    if ($LASTEXITCODE -ne 0) { throw "keytool falhou." }
}

$finalApk = Join-Path $distDir "NoiteNaMata-$Version.apk"
& $apksigner sign --ks $keystorePath --ks-key-alias $alias --ks-pass "pass:$storePass" --key-pass "pass:$keyPass" --out $finalApk $alignedApk
if ($LASTEXITCODE -ne 0) { throw "apksigner falhou." }

Write-Host "`n[6/6] Verificando assinatura..." -ForegroundColor Cyan
& $apksigner verify --print-certs $finalApk
if ($LASTEXITCODE -ne 0) { throw "Verificacao da assinatura falhou." }

$hash = (Get-FileHash $finalApk -Algorithm SHA256).Hash
$sizeMb = [math]::Round((Get-Item $finalApk).Length / 1MB, 2)
Write-Host "`nAPK pronto: $finalApk" -ForegroundColor Green
Write-Host "Tamanho: $sizeMb MB"
Write-Host "SHA-256: $hash"
