# VECTOR ARENA

An original browser-based arena FPS prototype. It is not a Counter-Strike 2 copy and uses original, stylized sci-fi visuals rather than copied game assets.

## Included
- First-person 3D training arena with keyboard/mouse controls and moving practice drones.
- Graphics presets, render scale, field-of-view and shadow controls.
- FPS counter and lightweight rendering options.
- Optional multiplayer through a small Node.js WebSocket server. Players connected to the same server share positions.
- GitHub Actions workflow that checks the project and packages a downloadable ZIP.

## Run locally
1. Install Node.js 20 or newer.
2. Open a terminal in the project folder.
3. Run `npm install`.
4. Run `npm start`.
5. Open http://localhost:3000 in a browser.

For multiplayer, run the server on a computer reachable by the other players and let them connect to that server address in the in-game Multiplayer panel. Configure the host's firewall/router as appropriate. The repository itself does not host a persistent game server.

## Controls
- WASD: move
- Mouse: look around
- Left mouse button: fire a harmless visual energy pulse at practice drones
- Shift: sprint
- Space: jump
- Escape: release the mouse / pause

## Notes
Three.js is loaded from jsDelivr, so the first launch requires an internet connection. This is an early prototype, not a finished competitive game or matchmaking service.
