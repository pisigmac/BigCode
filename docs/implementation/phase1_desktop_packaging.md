# Phase 1 Implementation Plan: Desktop Application Packaging

## 🎯 Goal
Package BigCode into a self-contained, downloadable desktop software application for macOS (`.dmg`), Linux (`.AppImage`, `.deb`), and Windows (`.exe`) using **Electron**.

---

## 🛠️ Step-by-Step Implementation Steps

### Step 1.1: Dependencies Installation & Package Config
1. Add `electron` and `electron-builder` to `package.json` devDependencies.
2. Add desktop script targets to `package.json`:
   - `npm run desktop:dev` ➔ Launches Vite dev server + Electron main process concurrently.
   - `npm run desktop:build` ➔ Compiles client, server, and generates installer packages.

### Step 1.2: Electron Main Process (`electron/main.ts`)
1. Create `electron/main.ts` entry point:
   - Initializes Electron `BrowserWindow` with native OS title bar framing.
   - Starts embedded local Node.js backend server (`src/server/index.ts`) on dynamic port (`8080..8089`).
   - Loads Vite client URL (`http://localhost:8080` or `dist/client/index.html`).
   - Registers system tray icon with quick menu (`Open BigCode`, `Active Sessions (0)`, `Quit`).
   - Registers global shortcut (`Cmd+Shift+B` on macOS, `Ctrl+Alt+B` on Linux/Windows) to toggle application window visibility.

### Step 1.3: Cross-Platform Build Specs (`electron-builder.json`)
1. Create `electron-builder.json`:
   ```json
   {
     "appId": "com.plexapps.bigcode",
     "productName": "BigCode",
     "directories": {
       "output": "dist/desktop"
     },
     "files": [
       "dist/client/**/*",
       "dist/server/**/*",
       "logo.png"
     ],
     "mac": {
       "category": "public.app-category.developer-tools",
       "target": ["dmg", "zip"]
     },
     "linux": {
       "target": ["AppImage", "deb"]
     },
     "win": {
       "target": ["nsis", "portable"]
     }
   }
   ```

### Step 1.4: Desktop Verification Checkpoint
- Run `npm run desktop:build` to confirm package generation without errors.
- Verify Electron process lifecycle: closing window minimizes to system tray; global hotkey toggles window focus cleanly.
