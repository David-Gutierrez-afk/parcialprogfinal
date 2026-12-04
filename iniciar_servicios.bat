@echo off
setlocal
cd /d "%~dp0"
title Corporate Solutions - Launcher de Microservicios

echo ====================================================================
echo  Sistema Web de Gestion de Incapacidades Medicas
echo  Iniciando los 4 microservicios y el frontend...
echo ====================================================================
echo.

set "PHP_BIN="
where php >nul 2>&1
if not errorlevel 1 (
    set "PHP_BIN=php"
) else if exist "C:\xampp\php\php.exe" (
    set "PHP_BIN=C:\xampp\php\php.exe"
)

if "%PHP_BIN%"=="" (
    echo [ERROR] No se encontro PHP en el PATH ni en C:\xampp\php\php.exe.
    echo Verifique que XAMPP este instalado.
    pause
    exit /b 1
)

set "MISSING_VENDOR=0"
for %%S in (ms-auth ms-empleados ms-incapacidades ms-seguimiento) do (
    if not exist "back\%%S\.env" (
        copy /y "back\%%S\.env.example" "back\%%S\.env" >nul
        echo [INFO] Archivo back\%%S\.env creado automaticamente desde .env.example
    )
    if not exist "back\%%S\vendor\autoload.php" (
        echo [AVISO] Falta carpeta vendor en back\%%S.
        set "MISSING_VENDOR=1"
    )
)

if "%MISSING_VENDOR%"=="1" (
    echo.
    echo Ejecute primero "instalar_proyecto.bat" para instalar las dependencias de Composer.
    pause
    exit /b 1
)

start "ms-auth (8001)" cmd /k ""%PHP_BIN%" -S 127.0.0.1:8001 -t back/ms-auth/public"
start "ms-empleados (8002)" cmd /k ""%PHP_BIN%" -S 127.0.0.1:8002 -t back/ms-empleados/public"
start "ms-incapacidades (8003)" cmd /k ""%PHP_BIN%" -S 127.0.0.1:8003 -t back/ms-incapacidades/public"
start "ms-seguimiento (8004)" cmd /k ""%PHP_BIN%" -S 127.0.0.1:8004 -t back/ms-seguimiento/public"
start "frontend (8000)" cmd /k ""%PHP_BIN%" -S 127.0.0.1:8000 -t front"

timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:8000"

echo Servicios lanzados en ventanas independientes:
echo   - Frontend:          http://127.0.0.1:8000
echo   - ms-auth:           http://127.0.0.1:8001
echo   - ms-empleados:      http://127.0.0.1:8002
echo   - ms-incapacidades:  http://127.0.0.1:8003
echo   - ms-seguimiento:    http://127.0.0.1:8004
echo.
echo Credenciales iniciales: admin / admin123  o  gestionhumana / gh123
echo Recuerde tener iniciado MySQL en XAMPP y las 4 BDs importadas (sql/init_all.sql).
pause
