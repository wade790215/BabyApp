@echo off
rem Pack the web version (web/) and upload it to Cloudflare Pages.
rem Usage:  tools\web-deploy.cmd            (sync assets, pack, upload)
rem         tools\web-deploy.cmd --no-sync  (pack web/ as it is, upload)
rem Needs: Node (npx), a one-time "npx wrangler login --scopes account:read user:read pages:write",
rem        and tools\cloudflare-project.txt holding the Pages project name on one line (not in git).
rem Details are in tools/web-pack.py and web/README.md. This file is ASCII only on purpose:
rem cmd.exe reads batch files in the system code page, so Chinese text here would turn into garbage.
setlocal
cd /d "%~dp0.."

python tools\web-pack.py %*
if errorlevel 1 exit /b 1

if not exist tools\cloudflare-project.txt (
  echo tools\cloudflare-project.txt is missing. Put the Pages project name in it, one line.
  exit /b 1
)
set /p PROJECT=<tools\cloudflare-project.txt
if "%PROJECT%"=="" (
  echo tools\cloudflare-project.txt is empty.
  exit /b 1
)

rem No usage statistics. --branch main = the production deployment; without it wrangler takes the
rem current git branch and makes a preview. The commit message is a fixed word, not the repo's.
set WRANGLER_SEND_METRICS=false
cd Builds
call npx --yes wrangler@latest pages deploy web-site --project-name %PROJECT% --branch main --commit-message deploy --commit-dirty=true
if errorlevel 1 (
  echo Upload failed. If the login expired, sign in to Cloudflare in the browser first, then run:
  echo   npx wrangler login --scopes account:read user:read pages:write
  exit /b 1
)
echo Uploaded: https://%PROJECT%.pages.dev
