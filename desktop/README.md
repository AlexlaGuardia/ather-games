# Ather desktop (BETA M313 s2)

A minimal Electron window around https://ather.games. Same codebase, same server, same WebSockets; saves stay on the server.
Adds: discrete-GPU preference, no background throttling, WebGPU flag, 1280x800 window, devtools off when packaged, F11 = fullscreen.

Kept out of the game's root package.json on purpose: `next build` never sees electron. Build it on the EliteDesk (Windows),
never on the 8 GB server:

    cd desktop && npm install && npm run dist:win     # dist/win-unpacked/Ather.exe + dist/Ather-<v>-portable.exe

`ATHER_URL=<origin>` points it elsewhere for testing. Unsigned; not published anywhere (code signing + stores are Alex's calls).
