# Quest Sandbox WASM

Phone-friendly GitHub Pages source project for a WebXR sandbox prototype.

## Publish using GitHub website (no PC required)
1. Create a public repository named `quest-sandbox`.
2. Upload the contents of this folder (keep `index.html`, `style.css`, `package.json`, `src/main.js`).
3. In repository Settings → Pages, choose GitHub Actions.
4. Add the workflow below at `.github/workflows/deploy.yml`.
5. Commit. GitHub Actions builds the Vite project and publishes `dist/`.

## Local/build requirements
The project uses Vite, Three.js and Rapier3D WASM. Dependencies are installed by GitHub Actions. WebXR requires HTTPS and a compatible browser such as Meta Quest Browser.

## Current scope and limitations
This is a prototype, not a complete commercial game. It includes Rapier rigid-body physics, basic articulated physical training dummies, object grabbing/throwing, WebXR controller support, optional hand-joint visualisation, and a small test island. It does not yet implement Euphoria-equivalent active ragdolls, full finger-driven object interaction, a huge streamed world, vehicles, sophisticated NPC AI, or a standalone APK. Browser performance and WebXR feature availability depend on Quest Browser and Quest 2 hardware.
