@echo off
setlocal
title Corporate Solutions - Launcher de Microservicios

echo ====================================================================
echo  Sistema Web de Gestion de Incapacidades Medicas
echo  Iniciando los 4 microservicios y el frontend...
echo ====================================================================
echo.

where php >nul 2>&1
if errorlevel 1 (
    echo [ERROR] No se encontro PHP en el PATH.
    echo Verifique que XAMPP este instalado y C:\xampp\php este en el PATH.
    pause
    exit /b 1
)

for %%S in (ms-auth ms-empleados ms-incapacidades ms-seguimiento) do (
    if not exist "back\%%S\vendor\autoload.php" (
        echo [AVISO] Falta carpeta vendor en back\%%S.
        echo         Ejecute "composer install" dentro de back\%%S antes de iniciar.
        echo.
    )
)

start "ms-auth (8001)" cmd /k "php -S 127.0.0.1:8001 -t back/ms-auth/public"
start "ms-empleados (8002)" cmd /k "php -S 127.0.0.1:8002 -t back/ms-empleados/public"
start "ms-incapacidades (8003)" cmd /k "php -S 127.0.0.1:8003 -t back/ms-incapacidades/public"
start "ms-seguimiento (8004)" cmd /k "php -S 127.0.0.1:8004 -t back/ms-seguimiento/public"
start "frontend (8000)" cmd /k "php -S 127.0.0.1:8000 -t front"

echo Servicios lanzados en ventanas independientes:
echo   - Frontend:          http://127.0.0.1:8000
echo   - ms-auth:           http://127.0.0.1:8001
echo   - ms-empleados:      http://127.0.0.1:8002
echo   - ms-incapacidades:  http://127.0.0.1:8003
echo   - ms-seguimiento:    http://127.0.0.1:8004
echo.
echo Recuerde tener iniciado MySQL en XAMPP y las 4 BDs importadas (sql/init_all.sql).
pause
