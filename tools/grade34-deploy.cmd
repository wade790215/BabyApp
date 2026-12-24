@echo off
rem Pack the grade 3-4 module on its own (tools\grade34-pack.py) and upload it to its OWN Cloudflare Pages project,
rem separate from the toddler site, so deploying from this branch cannot roll the toddler site back.
rem Usage:  tools\grade34-deploy.cmd create <project-name>   (first time only: creates the Pages project and remembers the name)
rem         tools\grade34-deploy.cmd                          (pack and upload)
rem The project name (= the address) is kept in Builds\grade34-project.txt, which is not in git. Do not write it anywhere in the repo.
rem Needs: Node (npx) and a one-time "npx wrangler login --scopes account:read user:read pages:write".
rem ASCII only on purpose: cmd.exe reads batch files in the system code page.
setlocal
cd /d "%~dp0.."
set WRANGLER_SEND_METRICS=false
if not exist Builds mkdir Builds

if /i "%~1"=="create" (
  if "%~2"=="" (
    echo Give the project a name:  tools\grade34-deploy.cmd create some-name-that-is-hard-to-guess
    exit /b 1
  )
  rem --force: without it the current wrangler redirects to the new Workers-based Pages and fails.
  call npx --yes wrangler@latest pages project create %~2 --production-branch main --force
  if errorlevel 1 (
    echo Could not create the project. If the login expired:  npx wrangler login --scopes account:read user:read pages:write
    exit /b 1
  )
  >Builds\grade34-project.txt echo %~2
  echo Created. Now run:  tools\grade34-deploy.cmd
  exit /b 0
)

if not exist Builds\grade34-project.txt (
  echo No project yet. First run:  tools\grade34-deploy.cmd create some-name-that-is-hard-to-guess
  exit /b 1
)
set /p PROJECT=<Builds\grade34-project.txt
if "%PROJECT%"=="" (
  echo Builds\grade34-project.txt is empty.
  exit /b 1
)

python tools\grade34-pack.py
if errorlevel 1 (
  echo Not uploaded: packing stopped, see the message above.
  exit /b 1
)
set VERSION=unknown
if exist Builds\grade34-site-version.txt set /p VERSION=<Builds\grade34-site-version.txt

cd Builds
call npx --yes wrangler@latest pages deploy grade34-site --project-name %PROJECT% --branch main --commit-message %VERSION% --commit-dirty=true
if errorlevel 1 (
  echo Upload failed. If the login expired, sign in to Cloudflare in the browser first, then run:
  echo   npx wrangler login --scopes account:read user:read pages:write
  exit /b 1
)
echo Uploaded %VERSION%: https://%PROJECT%.pages.dev
