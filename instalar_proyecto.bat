@echo off
setlocal EnableDelayedExpansion
cd /d "%~dp0"
title Corporate Solutions - Instalador Rapido del Proyecto

echo ====================================================================
echo  Sistema Web de Gestion de Incapacidades Medicas - Corporate Solutions
echo  Instalacion rapida (Bases de datos, .env y dependencias Composer)
echo ====================================================================
echo.

REM 1. Detectar PHP (PATH o XAMPP por defecto)
set "PHP_BIN="
where php >nul 2>&1
if not errorlevel 1 (
    set "PHP_BIN=php"
) else if exist "C:\xampp\php\php.exe" (
    set "PHP_BIN=C:\xampp\php\php.exe"
)

if "%PHP_BIN%"=="" (
    echo [ERROR] No se encontro PHP. Instale XAMPP en C:\xampp o agregue PHP al PATH.
    pause
    exit /b 1
)
echo [OK] PHP detectado: %PHP_BIN%

REM 2. Detectar Composer (composer.phar, comando global o descarga automatica en TEMP)
set "COMPOSER_PHAR="
if exist "C:\ProgramData\ComposerSetup\bin\composer.phar" (
    set "COMPOSER_PHAR=C:\ProgramData\ComposerSetup\bin\composer.phar"
) else if exist "%TEMP%\composer.phar" (
    set "COMPOSER_PHAR=%TEMP%\composer.phar"
)

set "HAS_COMPOSER=0"
if not "%COMPOSER_PHAR%"=="" set "HAS_COMPOSER=1"
where composer >nul 2>&1
if not errorlevel 1 set "HAS_COMPOSER=1"

if "%HAS_COMPOSER%"=="0" (
    echo [INFO] Composer no esta instalado. Descargando composer.phar temporal en %%TEMP%%...
    powershell -NoProfile -ExecutionPolicy Bypass -Command "Invoke-WebRequest -Uri 'https://getcomposer.org/composer-stable.phar' -OutFile '%TEMP%\composer.phar'"
    if errorlevel 1 (
        echo [ERROR] No se pudo descargar composer.phar. Verifique su conexion a internet
        echo         o instale Composer manualmente desde https://getcomposer.org/download/
        pause
        exit /b 1
    )
    set "COMPOSER_PHAR=%TEMP%\composer.phar"
    echo [OK] composer.phar descargado en %TEMP%\composer.phar
) else (
    echo [OK] Composer detectado.
)
echo.

REM 3. Crear archivos .env desde .env.example si no existen
echo [1/3] Verificando archivos .env...
for %%S in (ms-auth ms-empleados ms-incapacidades ms-seguimiento) do (
    if not exist "back\%%S\.env" (
        copy /y "back\%%S\.env.example" "back\%%S\.env" >nul
        echo       Creado back\%%S\.env
    ) else (
        echo       Ya existe back\%%S\.env
    )
)
echo.

REM 4. Instalar dependencias Composer en los 4 microservicios (activando extension zip al vuelo)
echo [2/3] Instalando dependencias de Composer en los 4 microservicios...
for %%S in (ms-auth ms-empleados ms-incapacidades ms-seguimiento) do (
    echo.
    echo --- Instalando back\%%S ---
    if not "%COMPOSER_PHAR%"=="" (
        "%PHP_BIN%" -d extension=zip "%COMPOSER_PHAR%" install -d "back\%%S" --no-interaction
    ) else (
        composer install -d "back\%%S" --no-interaction
    )
    if errorlevel 1 (
        echo [ERROR] Fallo la instalacion de dependencias en back\%%S.
        echo         Verifique conexion a internet y que extension=zip este habilitada en php.ini.
        pause
        exit /b 1
    )
)
echo.

REM 5. Importar las 4 bases de datos en MySQL (opcional)
echo [3/3] Bases de datos MySQL (sql\init_all.sql)
set "MYSQL_BIN="
where mysql >nul 2>&1
if not errorlevel 1 (
    set "MYSQL_BIN=mysql"
) else if exist "C:\xampp\mysql\bin\mysql.exe" (
    set "MYSQL_BIN=C:\xampp\mysql\bin\mysql.exe"
)

if "%MYSQL_BIN%"=="" (
    echo [AVISO] No se encontro mysql.exe. Importe sql\init_all.sql manualmente desde phpMyAdmin.
) else (
    set /p "IMPORT_DB=Desea importar sql\init_all.sql en MySQL ahora (requiere MySQL encendido en XAMPP)? [S/N]: "
    if /I "!IMPORT_DB!"=="S" (
        "%MYSQL_BIN%" -u root < "sql\init_all.sql"
        if errorlevel 1 (
            echo [AVISO] No se pudo importar automaticamente. Verifique que MySQL este encendido en XAMPP
            echo         o importe sql\init_all.sql desde http://localhost/phpmyadmin.
        ) else (
            echo [OK] Las 4 bases de datos fueron creadas e inicializadas correctamente.
        )
    )
)

echo.
echo ====================================================================
echo  Instalacion completada.
echo ====================================================================
set /p "START_NOW=Desea iniciar los 4 microservicios y abrir la aplicacion ahora? [S/N]: "
if /I "%START_NOW%"=="S" (
    call "%~dp0iniciar_servicios.bat"
) else (
    echo Puede iniciar todo en cualquier momento ejecutando iniciar_servicios.bat
    pause
)
