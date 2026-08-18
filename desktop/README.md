# BigCode Desktop Software Application (`desktop/`)

This directory contains the standalone desktop application bundle scripts and configuration for **BigCode**.

---

## 🏗️ Desktop Architecture

- **Main Process (`main.ts`)**: Electron process launching the embedded Node.js backend server (`src/server/index.ts`), system tray icon, global window shortcut (`Cmd+Shift+B` / `Ctrl+Alt+B`), and window handlers.
- **Preload Script (`preload.ts`)**: Secure bridge exposing `window.__BIGCODE_DESKTOP__` to the React client window.
- **Installer Builder (`electron-builder.json`)**: Configures cross-platform desktop installers:
  - macOS: `.dmg`, `.zip`
  - Linux: `.AppImage`, `.deb`
  - Windows: `.exe` (NSIS installer), `.zip` (portable)

---

## 🛠️ Build Commands

From the workspace root:

```bash
# Compile desktop main process
npx tsc -p desktop/tsconfig.json

# Launch Electron desktop process in dev mode
npx electron desktop/main.js

# Build desktop installers
npx electron-builder --config desktop/electron-builder.json
```
