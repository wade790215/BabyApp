@echo off
rem Pack the web version (web/) and upload it to Cloudflare Pages.
rem Usage:  tools\web-deploy.cmd                  (rewrite the asset manifest, pack, upload)
rem         tools\web-deploy.cmd --allow-missing  (upload even though the manifest reports assets that are not wired up)
rem Needs: Node (npx), a one-time "npx wrangler login --scopes account:read user:read pages:write",
rem        and tools\cloudflare-project.txt holding the Pages project name on one line (not in git).
rem Details are in tools/web-pack.py and web/README.md. This file is ASCII only on purpose:
rem cmd.exe reads batch files in the system code page, so Chinese text here would turn into garbage.
setlocal
cd /d "%~dp0.."

rem web-pack.py stops (exit code 1) when the asset manifest reports things that are not wired up:
rem a missing image or sound would otherwise go live without anyone noticing.
python tools\web-pack.py %*
if errorlevel 1 (
  echo.
  echo Not uploaded: packing stopped, see the message above.
  echo If it says assets are not wired up, fix them and run this again.
  echo To upload anyway:  tools\web-deploy.cmd --allow-missing
  exit /b 1
)

if not exist tools\cloudflare-project.txt (
  echo tools\cloudflare-project.txt is missing. Put the Pages project name in it, one line.
  exit /b 1
)
set /p PROJECT=<tools\cloudflare-project.txt
if "%PROJECT%"=="" (
  echo tools\cloudflare-project.txt is empty.
  exit /b 1
)

rem Which version this is: web-pack.py wrote the short git hash (plus "-dirty" when tracked files had
rem uncommitted changes at packing time) to Builds\web-site-version.txt. The same label is inside the
rem site as version.json (the settings screen shows it), and it becomes the deployment message here,
rem so the Cloudflare dashboard, the tablet and git can be matched up.
set VERSION=unknown
if exist Builds\web-site-version.txt set /p VERSION=<Builds\web-site-version.txt
if not "%VERSION:-dirty=%"=="%VERSION%" (
  echo.
  echo WARNING: tracked files have uncommitted changes. This upload ^(%VERSION%^) does not match any commit.
  echo.
)

rem No usage statistics. --branch main = the production deployment; without it wrangler takes the
rem current git branch and makes a preview. --commit-dirty=true only silences wrangler's own warning.
set WRANGLER_SEND_METRICS=false
cd Builds
call npx --yes wrangler@latest pages deploy web-site --project-name %PROJECT% --branch main --commit-message %VERSION% --commit-dirty=true
if errorlevel 1 (
  echo Upload failed. If the login expired, sign in to Cloudflare in the browser first, then run:
  echo   npx wrangler login --scopes account:read user:read pages:write
  exit /b 1
)
echo Uploaded %VERSION%: https://%PROJECT%.pages.dev
