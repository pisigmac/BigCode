# BigCode Desktop Software Application (`desktop/`) - Comprehensive Gap Analysis & Remediation Guide

This document presents a detailed gap analysis of the BigCode desktop application bundle located in `desktop/`. Each entry includes root-cause analysis, severity classification, impacted files, and actionable production-ready code recommendations.

---

## Desktop Gap Overview & Classification Table

| Gap ID | Priority | Category | Gap Description | Primary Impacted Files |
| :--- | :--- | :--- | :--- | :--- |
| **GAP D-01** | **CRITICAL** | Reliability | Fixed 1500ms startup timeout causes connection refusal race conditions | [`desktop/main.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/desktop/main.ts#L31-L58) |
| **GAP D-02** | **CRITICAL** | Security | Missing `.act-token` query parameter in `mainWindow.loadURL()`, causing 401 API failures | [`desktop/main.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/desktop/main.ts#L79-L81) |
| **GAP D-03** | **HIGH** | Process Safety | Absence of process tree termination leaves orphaned PTY background processes on exit | [`desktop/main.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/desktop/main.ts#L142-L148) |
| **GAP D-04** | **HIGH** | Reliability | Absence of `app.requestSingleInstanceLock()` allows duplicate server & SQLite database locks | [`desktop/main.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/desktop/main.ts) |
| **GAP D-05** | **HIGH** | Build System | `electron` and `electron-builder` missing from `package.json` dependencies | [`package.json`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/package.json), [`desktop/package.json`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/desktop/package.json) |
| **GAP D-06** | **HIGH** | Packaging | Missing `asarUnpack` for native C++ Node modules (`node-pty.node`, `sqlite3.node`) | [`desktop/electron-builder.json`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/desktop/electron-builder.json) |
| **GAP D-07** | **MEDIUM** | Features / UX | Preload bridge lacks native IPC methods (directory selection dialogs, native notifications) | [`desktop/preload.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/desktop/preload.ts), [`desktop/main.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/desktop/main.ts) |
| **GAP D-08** | **MEDIUM** | UX / System | System tray icon lacks macOS template image formatting (renders as color block on macOS menu bar) | [`desktop/main.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/desktop/main.ts#L97-L110) |
| **GAP D-09** | **MEDIUM** | Build System | Missing platform-specific icon formats (`.icns` for macOS, `.ico` for Windows) | [`desktop/electron-builder.json`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/desktop/electron-builder.json) |
| **GAP D-10** | **LOW** | Dev DX | Lack of dynamic global shortcut fallback check and unified dev launch command | [`desktop/main.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/desktop/main.ts#L116-L127), [`package.json`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/package.json) |

---

## Detailed Root Cause & Recommended Action Plans

### GAP D-01: Fixed 1500ms Startup Timeout (CRITICAL)

#### Root Cause
In [`desktop/main.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/desktop/main.ts#L47-L52), `startBackendServer()` uses a hardcoded 1.5-second `setTimeout` before resolving the port. On slower machines or cold starts, server startup or port file writing takes >1500ms, causing `readServerPort()` to return fallback port `8080` before the actual bound port is written to `.act-port`.

#### Recommended Solution
Replace the fixed timer with an active HTTP retry poll loop checking for `.act-port` file existence and pinging `/api/network-info`.

```typescript
async function waitForServer(maxAttempts = 30, interval = 200): Promise<number> {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const port = readServerPort();
    try {
      const res = await fetch(`http://localhost:${port}/api/network-info`);
      if (res.ok) {
        return port;
      }
    } catch (e) {
      // server still initializing
    }
    await new Promise((resolve) => setTimeout(resolve, interval));
  }
  return 8080;
}
```

---

### GAP D-02: Missing `.act-token` Query Parameter in Desktop Window Load URL (CRITICAL)

#### Root Cause
The backend server in `src/server/index.ts` requires authentication via `.act-token`. In [`desktop/main.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/desktop/main.ts#L79-L81), `createWindow()` loads `http://localhost:${port}` without appending the security token. When React components attempt REST/WebSocket calls, they receive `401 Unauthorized` responses.

#### Recommended Solution
Read `.act-token` in `main.ts` and append `?token=${authToken}` to the URL loaded by Electron:

```typescript
function readAuthToken(): string {
  try {
    const tokenFile = path.resolve(process.cwd(), '.act-token');
    if (fs.existsSync(tokenFile)) {
      return fs.readFileSync(tokenFile, 'utf-8').trim();
    }
  } catch (e) {}
  return '';
}

// In createWindow():
const token = readAuthToken();
const appUrl = `http://localhost:${port}/?token=${token}`;
mainWindow.loadURL(appUrl);
```

---

### GAP D-03: Missing Process Tree Cleanup on Exit (HIGH)

#### Root Cause
In [`desktop/main.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/desktop/main.ts#L146), `serverProcess.kill('SIGTERM')` kills only the top-level Node process. Background child PTY processes spawned by `node-pty` (bash/zsh shells) remain active in memory as orphaned background tasks.

#### Recommended Solution
Use process group signal termination (`process.kill(-serverProcess.pid)` or `tree-kill`) to tear down the entire process tree on desktop shutdown.

---

### GAP D-04: Absence of Single Instance Lock (HIGH)

#### Root Cause
[`desktop/main.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/desktop/main.ts) does not call `app.requestSingleInstanceLock()`. Launching the application executable twice starts duplicate Electron processes and duplicate servers, locking `act.db` SQLite database files and colliding on network ports.

#### Recommended Solution
Add single instance lock handler at the top of `main.ts`:

```typescript
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}
```

---

### GAP D-05: Unlisted Desktop Build Dependencies in `package.json` (HIGH)

#### Root Cause
Neither `package.json` nor `desktop/package.json` lists `electron` or `electron-builder` under `devDependencies`. A fresh `npm install` on a clean environment leaves `npx electron desktop/main.js` unable to locate Electron.

#### Recommended Solution
Add `electron` and `electron-builder` to `devDependencies` in `package.json`:

```json
"devDependencies": {
  "electron": "^29.1.0",
  "electron-builder": "^24.13.3"
}
```

---

### GAP D-06: Native C++ Module Packaging Issues (HIGH)

#### Root Cause
`node-pty` and `sqlite3` are native C++ Node addons containing `.node` binaries. Standard Asar packaging bundles `.node` binary files inside `.asar` archives, which causes V8 native binding load failures when packaged desktop applications run on target OS machines.

#### Recommended Solution
Add `asarUnpack` directives for native modules in [`desktop/electron-builder.json`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/desktop/electron-builder.json):

```json
"asar": true,
"asarUnpack": [
  "**/node_modules/node-pty/**/*",
  "**/node_modules/sqlite3/**/*"
]
```

---

### GAP D-07: Missing Preload Native IPC Bridge Capabilities (MEDIUM)

#### Root Cause
[`desktop/preload.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/desktop/preload.ts) exposes only static properties (`isDesktop`, `platform`, `version`). It lacks IPC methods for native OS interactions.

#### Recommended Solution
Expand `preload.ts` to include IPC channels for native directory pickers and system notifications:

```typescript
import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('__BIGCODE_DESKTOP__', {
  isDesktop: true,
  platform: process.platform,
  version: '1.0.0',
  selectDirectory: () => ipcRenderer.invoke('dialog:selectDirectory'),
  showNotification: (title: string, body: string) => ipcRenderer.send('notify', { title, body }),
});
```

---

### GAP D-08: System Tray macOS Dark/Light Mode Icon Formatting (MEDIUM)

#### Root Cause
[`desktop/main.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/desktop/main.ts#L98) uses `logo.png` directly for `new Tray(...)`. On macOS, menu bar icons require monochrome template images (`Template.png`) to adapt automatically between Dark and Light menu bar themes.

#### Recommended Solution
Use `nativeImage.createFromPath()` with `setTemplateImage(true)` on macOS:

```typescript
import { nativeImage } from 'electron';

const icon = nativeImage.createFromPath(iconPath);
if (process.platform === 'darwin') {
  icon.setTemplateImage(true);
}
tray = new Tray(icon);
```

---

### GAP D-09: Missing Platform-Specific Icon Formats (MEDIUM)

#### Root Cause
`electron-builder.json` specifies `"icon": "logo.png"` for macOS (`mac`), Linux (`linux`), and Windows (`win`). macOS requires a `.icns` file bundle and Windows requires a multi-resolution `.ico` icon file.

#### Recommended Solution
Generate `build/icon.icns` for macOS and `build/icon.ico` for Windows, and update `electron-builder.json`:

```json
"mac": { "icon": "build/icon.icns" },
"win": { "icon": "build/icon.ico" }
```

---

### GAP D-10: Lack of Unified Development Launch Script (LOW)

#### Root Cause
To run BigCode Desktop in development mode, developers currently must manually compile server code, build client code, compile desktop TypeScript (`npx tsc -p desktop/tsconfig.json`), and launch `npx electron desktop/main.js`.

#### Recommended Solution
Add unified dev desktop npm script in `package.json`:

```json
"dev:desktop": "npm run build && tsc -p desktop/tsconfig.json && electron desktop/main.js"
```

---

*Prepared by Quality Assurance & Product Review Team for BigCode Desktop.*
