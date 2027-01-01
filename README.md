# VECTOR ARENA

A standalone Windows desktop prototype of an original, stylized first-person arena game. It does not use Counter-Strike 2 assets or branding.

## Windows
Download `VECTOR-ARENA-0.1.0-Windows.exe` from the latest GitHub Actions artifact and double-click it. No Node.js, terminal, browser setup, or separate server launch is required. The app starts its local game server automatically.

## Features
- First-person 3D practice arena with keyboard/mouse controls and moving practice drones.
- Graphics presets, render scale, field-of-view, shadows, effects, and FPS counter.
- Three.js bundled into the application, so the game renderer does not need an internet connection.
- Local WebSocket server starts with the desktop app. Other players can connect only if the host machine is reachable on the network and its firewall permits the connection.
- GitHub Actions builds a single portable Windows x64 executable.

## Controls
- WASD: move
- Mouse: look around
- Left mouse button: energy pulse for practice targets
- Shift: sprint
- Space: jump
- Escape: release mouse / pause

## Developer commands
Requires Node.js 20+:
- `npm install`
- `npm run build:web`
- `npm run desktop` for desktop development
- `npm start` to run the web version
- `npm run dist:win` to build the Windows portable executable

This is an early prototype, not a finished competitive shooter or public matchmaking service. An internet-wide multiplayer service needs a separately hosted server.
