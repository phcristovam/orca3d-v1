@echo off
title Calculadora de Custos 3D - servidor local
echo Abrindo a Calculadora de Custos 3D no navegador...
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve.ps1"
pause
