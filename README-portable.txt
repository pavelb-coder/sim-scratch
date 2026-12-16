Scratch Code Portable
=====================

Windows 10/11 x64. No Node.js installation required.

1. Double-click ScratchCode.exe.
2. Your browser opens http://127.0.0.1:8083.
3. Edit Scratch projects. Projects are saved locally in the browser and can be exported as .sb3.
4. Close the console window to stop the server.

The server listens on 127.0.0.1 only; it is not shared with other computers.
Scratch asset-library items can be fetched from the Scratch asset service and are cached at
%LOCALAPPDATA%\ScratchCode\asset-cache.

If port 8083 is busy, run this in Command Prompt:
  set PORT=8084
  ScratchCode.exe

Build locally with Node.js 22:
  npm install --no-save @yao-pkg/pkg@6.26.3
  npm run build:portable

The Windows EXE is also built automatically on pushes to main. Download the latest build
from GitHub Actions -> Build portable Windows EXE -> Artifacts.
