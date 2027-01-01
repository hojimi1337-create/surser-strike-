# VECTOR ARENA 0.2.0

An original, standalone Windows first-person arena game built around team-based control points. This is not a Counter-Strike 2 clone and does not use its maps, models, sounds, logos, or code.

## Included
- First-person movement, sprint, jump, mouse look, and a 3D arena.
- Team assignment that keeps Blue and Red balanced.
- Three control zones, 12-second capture, contested zones, 5-minute matches, and team scoring.
- Live roster / scoreboard (hold Tab), match clock, and objective indicators.
- Low / Balanced / High / Ultra graphics presets, render scale, FOV, shadows, effects, and FPS counter.
- Optional network play over WebSocket. The desktop app starts a local server automatically.
- Portable Windows x64 executable built by GitHub Actions.

## Start on Windows
Download `VECTOR-ARENA-0.2.0-Windows.exe` from the latest GitHub Actions artifact and double-click it. No Node.js, terminal, browser setup, or separate server launch is needed.

## Multiplayer
One player launches the game and hosts the session. The host address and port appear in the menu. Friends enter that address in Server Address and select CONNECT. The host computer must be reachable on the LAN and allow the app through its firewall. Playing over the public internet requires a publicly reachable dedicated host or relay; the GitHub repository does not run a persistent game server.

## Controls
- WASD: move
- Mouse: look
- Shift: sprint
- Space: jump
- Tab: show team roster
- Escape: release mouse / pause

## Developer commands
Requires Node.js 20+:
- `npm install`
- `npm run desktop`
- `npm start`
- `npm run dist:win`
