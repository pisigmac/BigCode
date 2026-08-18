# BigCode Desktop Software Application (`desktop/`) - Comprehensive Technical Audit

**Date:** 2026-08-12  
**Target Directory:** `/home/oh20210736-ud/Documents/WorkSpace/bigcode/desktop`  
**Auditor:** Quality Assurance & Product Review Team  
**Scope:** Main process script (`main.ts` / `main.js`), preload bridge script (`preload.ts` / `preload.js`), packaging configuration (`electron-builder.json`), TypeScript setup (`tsconfig.json`), system tray integration, child process management, security model, and installer build scripts.

---

## 1. Executive Summary

The **BigCode Desktop Software Application** (`desktop/`) is an Electron-based desktop cockpit wrapper for **BigCode**, designed to bundle the local Hono Node.js backend server (`src/server/index.ts`), terminal shell engine (`node-pty`), SQLite database (`act.db`), and React client interface into a native desktop software executable across **macOS**, **Linux**, and **Windows**.

### Current Desktop Architecture Overview

```
+-----------------------------------------------------------------------------------+
|                               ELECTRON MAIN PROCESS                               |
|                                 (`desktop/main.ts`)                               |
|                                                                                   |
|  +--------------------+  +----------------------+  +----------------------------+ |
|  | Embedded Daemon    |  | System Tray & Menu   |  | Global Keyboard Shortcut   | |
|  | (fork server.js)   |  | (Status & Quit)      |  | (Cmd+Shift+B / Ctrl+Alt+B) | |
|  +---------+----------+  +----------+-----------+  +-------------+--------------+ |
+------------|------------------------|----------------------------|----------------+
             | Port/Token Binding     | Native Window              | Toggle Focus
             v                        v                            v
+-----------------------------------------------------------------------------------+
|                              BROWSER WINDOW & PRELOAD                             |
|                                                                                   |
|  +-----------------------------------------------------------------------------+  |
|  | Context Isolation Bridge (`preload.ts` -> `window.__BIGCODE_DESKTOP__`)   |  |
|  +-----------------------------------------------------------------------------+  |
|  | React Multi-Agent AI Terminal Cockpit (`http://localhost:${port}`)          |  |
|  +-----------------------------------------------------------------------------+  |
+-----------------------------------------------------------------------------------+
```

### Overall Audit Verdict
- **Desktop Foundations:** **Functional Prototype Phase**. Main process spawning, basic tray integration, global hotkey registration, and preload context bridge exposure are established.
- **Production Readiness:** **Incomplete / Requires Hardening**. Significant architectural gaps, race conditions on startup, unhandled token parameters, missing electron build dependencies, and native C++ module packaging risks exist that prevent seamless installer generation and production distribution.

---

## 2. Desktop Feature & Component Compliance Matrix

| Component / Module | Implementation File | Feature Description | Compliance Score | Status & Findings |
| :--- | :--- | :--- | :---: | :--- |
| **Embedded Server Daemon** | [`desktop/main.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/desktop/main.ts#L31-L58) | Spawns `dist/server/index.js` via `child_process.fork()` on app startup. | **60%** | **Race Condition Flaw**: Relies on fixed 1500ms `setTimeout` instead of active HTTP port polling; fails if backend init takes >1.5s. |
| **Security Token Binding** | [`desktop/main.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/desktop/main.ts#L79-L81) | Loads local backend server URL into `BrowserWindow`. | **40%** | **Security Token Omission**: Loads `http://localhost:${port}` without appending `?token=${AUTH_TOKEN}`, causing 401 Unauthorized API failures. |
| **Preload Security Bridge** | [`desktop/preload.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/desktop/preload.ts) | Exposes `window.__BIGCODE_DESKTOP__` to main client window. | **70%** | **Context Isolation Enabled**: Exposes static flags (`isDesktop`, `platform`, `version`). Lacks native IPC methods (dialogs, notifications). |
| **Process Lifecycle Cleanup** | [`desktop/main.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/desktop/main.ts#L142-L148) | Terminates background server on `will-quit`. | **50%** | **Orphaned Process Risk**: Uses basic `SIGTERM`; does not kill child process trees (`node-pty` shells), leaving orphaned terminal processes on exit. |
| **Single Instance Locking** | [`desktop/main.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/desktop/main.ts) | Ensures only one desktop window instance runs at a time. | **0%** | **Unimplemented**: Launching application twice spawns duplicate servers and creates SQLite database lock conflicts on `act.db`. |
| **System Tray & Hotkey** | [`desktop/main.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/desktop/main.ts#L97-L128) | Tray status icon + global hotkey (`Cmd+Shift+B` / `Ctrl+Alt+B`). | **80%** | **Functional**: Hotkey toggles window visibility. System tray menu shows status. Lacks macOS dark/light mode template icon formatting. |
| **Cross-Platform Builder** | [`desktop/electron-builder.json`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/desktop/electron-builder.json) | Configures installers for macOS (`.dmg`), Linux (`.AppImage`), Windows (`.exe`). | **50%** | **Packaging Gaps**: `electron` and `electron-builder` missing from `package.json`. Lacks `asarUnpack` for native C++ modules (`node-pty.node`, `sqlite3.node`). |

---

## 3. Detailed Audit Findings by Subsystem

### A. Main Process & Server Lifecycle (`desktop/main.ts`)
1. **Flaky Startup Delay (Race Condition)**:
   - `startBackendServer()` uses `setTimeout(() => { const port = readServerPort(); ... }, 1500)`.
   - On slow hardware, cold boots, or CI environments, reading `.act-port` before server binding finishes returns default port `8080`, leading to connection refusal errors when Electron loads the URL.
2. **Missing Server Health Check & Retries**:
   - `BrowserWindow.loadURL()` is called immediately after the 1.5s timer without pinging `/api/network-info` or verifying HTTP server status.
3. **Missing Token Parameter in Desktop Window Load URL**:
   - The backend server in `src/server/index.ts` enforces token authentication (`.act-token`).
   - `desktop/main.ts` calls `mainWindow.loadURL('http://localhost:8080')`.
   - Without appending `?token=${AUTH_TOKEN}`, REST calls (`/api/pins`, `/api/timeline`, `/api/handoff`) and WebSocket connections fail with `401 Unauthorized` in desktop mode unless `.act-token` is injected.

### B. Security & Preload Architecture (`desktop/preload.ts`)
1. **Secure Sandbox Isolation**:
   - `nodeIntegration: false`, `contextIsolation: true`, `sandbox: true` are correctly configured in `BrowserWindow` webPreferences.
2. **Missing IPC Bridge Capabilities**:
   - The preload script exposes only static properties (`isDesktop: true`, `platform`, `version`).
   - It omits IPC mechanisms for:
     - Opening native OS directory pickers for workspace selection.
     - Sending OS native desktop notifications for test failure alerts.
     - Window control actions (minimize, maximize, focus).

### C. Cross-Platform Packaging & Dependencies (`desktop/electron-builder.json`)
1. **Missing DevDependencies in `package.json`**:
   - Neither `root/package.json` nor `desktop/package.json` includes `electron` or `electron-builder` under `devDependencies`.
   - Running `npm install` in a clean checkout leaves `npx electron desktop/main.js` and `npm run build:desktop` broken.
2. **Native C++ Module Rebuilding (`node-pty` & `sqlite3`)**:
   - Both `node-pty` and `sqlite3` rely on native C++ addons (`.node` files).
   - Electron uses a different Node ABI version than system Node.js.
   - `electron-builder.json` lacks `asarUnpack` directives for `*.node` files and lacks `electron-rebuild` scripts, which causes native binding load failures in packaged desktop installers (`.AppImage`, `.exe`, `.dmg`).
3. **Icon Format Compatibility**:
   - `electron-builder.json` references raw `logo.png`.
   - macOS requires `.icns`, Windows requires `.ico`, and Linux requires multi-resolution PNGs. Using raw PNG files generates builder warnings and broken desktop application icons on Windows/macOS.

---

## 4. Summary of Identified Desktop Gaps

- **GAP D-01 (CRITICAL)**: Fixed 1500ms `setTimeout` server startup race condition.
- **GAP D-02 (CRITICAL)**: Missing `.act-token` query parameter in `mainWindow.loadURL()`.
- **GAP D-03 (HIGH)**: Missing process group tree-kill on exit, leaving orphaned PTY terminal processes.
- **GAP D-04 (HIGH)**: Missing `app.requestSingleInstanceLock()` causing duplicate server collisions.
- **GAP D-05 (HIGH)**: Missing `electron` and `electron-builder` in `package.json` dependencies.
- **GAP D-06 (HIGH)**: Native C++ module packaging issues (`asarUnpack` missing for `node-pty.node` and `sqlite3.node`).
- **GAP D-07 (MEDIUM)**: Missing desktop IPC bridge for native directory picker dialogs and OS notifications.
- **GAP D-08 (MEDIUM)**: System tray icon formatting on macOS light/dark menu bars.
- **GAP D-09 (MEDIUM)**: Missing platform-specific icon formats (`.icns` for macOS, `.ico` for Windows).
- **GAP D-10 (LOW)**: Lack of configurable global hotkey settings and single unified dev desktop start script.

---

*Prepared by Quality Assurance & Product Review Team for BigCode Desktop.*
