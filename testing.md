# 🧪 BigCode — Rigorous Quality Assurance & Testing Protocol (`testing.md`)

This document outlines the complete, step-by-step testing protocol required to verify **BigCode** (the AI-Powered SuperPuTTY Multi-Agent Cockpit) for production release. Follow these systematic phases to test backend services, React UI components, safety interceptors, security compliance, and standalone desktop software installers across **Windows**, **macOS**, and **Linux**.

---

## 📑 Test Phase Execution Overview

```
+-----------------------------------------------------------------------------------+
| RIGOROUS QA TESTING PIPELINE MATRIX                                               |
+-----------------------------------------------------------------------------------+
| Phase 1: Automated Unit & Integration Suite | 64/64 Vitest test files passing     |
| Phase 2: Interactive Web UI Functional Test | Split grid, Cmd+K, Diff, ROI, Zoom|
| Phase 3: Security & Interceptor Guardrails  | Command blocking, Ctrl+C teardown |
| Phase 4: Native Desktop Software Validation | Electron daemon, Tray, Hotkeys    |
| Phase 5: Cross-Platform Installer QA        | Windows .exe, Mac .dmg, Linux .deb|
+-----------------------------------------------------------------------------------+
```

---

## 🤖 Phase 1: Automated Unit & Integration Test Suite Execution

### Step 1.1: Run Full Vitest Test Suite
Execute the automated integration test suite from the workspace root:

```bash
npm test
```

### Step 1.2: Verify Pass Criteria Across All 12 Test Files

| Test File | Verified Subsystem | Required Pass Criteria |
| :--- | :--- | :--- |
| `tests/api.test.ts` | REST Endpoints | Pins CRUD, timeline event fetching, and session handoffs return HTTP 200/400. |
| `tests/auth.test.ts` | Security Authentication | Enforces `X-ACT-Token` / `?token=` header authentication; rejects invalid tokens with HTTP 401. |
| `tests/database.test.ts` | SQLite Persistence | Database schema initializes tables (`timeline_events`, `pins`) in `act.db`. |
| `tests/interceptor.test.ts` | Safety Interceptor | Matches dangerous regex patterns (`rm -rf`, `drop database`, `git push --force`) and sends `\x03` (`Ctrl+C`) on deny frame. |
| `tests/ptyManager.test.ts` | Terminal PTY Engine | Maintains 500-item scrollback ring buffer, strips ANSI codes, and throttles output at 60 FPS. |
| `tests/contextWatcher.test.ts` | Async Workspace Watcher | Executes non-blocking async Promises for git status/diff with 2000ms TTL caching. |
| `tests/collaboration.test.ts` | Multi-Agent Sync | Synchronizes multi-agent state across WebSockets. |
| `tests/build.test.ts` | Production Bundler | Verifies Vite client bundling and TypeScript server compilation. |

**Success Criteria:** **64 / 64 Tests Passed** with exit code 0 in under 3.0 seconds.

---

## 🖥️ Phase 2: Interactive Web UI Functional Testing

Launch the local development environment:
```bash
npm run dev
```
Open your browser at `http://localhost:8080`.

---

### Test 2.1: Multi-Agent Split Grid & CLI Swapping
- **Step 1:** Click **`+ Split Antigravity`**, **`+ Split Claude`**, and **`+ Split Grok`** in the top bar.
- **Expected Result:** 3 terminal panes open side-by-side in a responsive split layout. Each pane displays a green `connected` status dot.
- **Step 2:** Click the agent dropdown in Pane 1 header and change `ANTIGRAVITY` to **`KIMI CODE`**.
- **Expected Result:** Pane 1 reconnects instantly with the Kimi Code agent profile.

---

### Test 2.2: 1-Click Fullscreen Zoom (`USER-01`)
- **Step 1:** Click the **`🔍`** (Maximize) button on the header of Pane 2.
- **Expected Result:** Pane 2 expands to 100% full screen width and height, hiding sibling panes. The header button icon changes to **`🗗`** (Restore).
- **Step 2:** Click the **`🗗`** button.
- **Expected Result:** Restores the 3-pane split grid arrangement with automatic xterm viewport recalculation.

---

### Test 2.3: Terminal Header Quick-Actions Toolbar (`ENH-02`)
- **Step 1 (Copy Scrollback):** Click the **`📋`** Copy button on Pane 1 header.
- **Expected Result:** Copies 500 lines of terminal scrollback to system clipboard and displays a **`✓ Copied!`** green toast notice.
- **Step 2 (Download Log):** Click the **`💾`** Download button.
- **Expected Result:** Triggers browser file download for `bigcode-pane-1-timestamp.log`.
- **Step 3 (Clear Screen):** Click the **`🧹`** Clear button.
- **Expected Result:** Clears the xterm.js terminal buffer canvas instantly.

---

### Test 2.4: Global Command Palette & Prompt Broadcast (`Cmd+K`) (`ENH-03`)
- **Step 1:** Press **`Cmd+K`** (macOS) or **`Ctrl+K`** (Windows/Linux).
- **Expected Result:** Command Palette modal pops up over the workspace with search focus.
- **Step 2:** Type `"Refactor authentication middleware"` and press **`Shift+Enter`**.
- **Expected Result:** Broadcasts the prompt text to all open split terminal panes simultaneously and closes the palette.

---

### Test 2.5: Up/Down Arrow Prompt History Buffer (`USER-04`)
- **Step 1:** Click **`⚔️ Agent Arena`** in the top bar.
- **Step 2:** Type prompt `"Run test suite"` and submit.
- **Step 3:** Press **`Up Arrow (↑)`** inside the prompt text input.
- **Expected Result:** Automatically fills the input with the previously submitted prompt `"Run test suite"`. Pressing **`Down Arrow (↓)`** clears back to blank.

---

### Test 2.6: Side-by-Side Interactive Git Diff Viewer (`ENH-04`)
- **Step 1:** Click **`🔍 Git Diff`** in the top bar.
- **Expected Result:** Opens side-by-side git diff viewer modal.
- **Step 2:** Select a modified file from the left sidebar list.
- **Expected Result:** Displays syntax-highlighted additions (**`+`** in green) and deletions (**`-`** in red) for the selected file.

---

### Test 2.7: Executive ROI & Analytics Dashboard (`BIZ-03`)
- **Step 1:** Click **`📊 ROI Analytics`** in the top bar.
- **Expected Result:** Opens executive ROI analytics dashboard displaying total AI commands run, developer hours saved, destructive command blocks, and agent workload breakdown bars.

---

## 🛡️ Phase 3: Safety Guardrails & SIEM Compliance Testing

### Test 3.1: Destructive Command Interception & Teardown (`GAP-01`)
- **Step 1:** In any active terminal pane, type `rm -rf /` and press **Enter**.
- **Expected Result:** Execution is paused server-side. A red **Safety Interceptor Warning Modal** pops up.
- **Step 2:** Click **Deny / Cancel** on the modal.
- **Expected Result:** Server sends `\x03` (`Ctrl+C`) to the PTY shell, canceling the command. The staged `rm -rf /` string is safely cleared without executing.

---

### Test 3.2: Custom Interceptor Safety Rules (`ENH-06`)
- **Step 1:** Click **`⚙️ Preferences`** in the top bar.
- **Step 2:** Under **Custom Safety Interceptor Rules**, type `npm publish` and click **`+ Add Rule`**.
- **Step 3:** In a terminal pane, type `npm publish` and press **Enter**.
- **Expected Result:** Interceptor modal triggers and blocks execution based on your custom rule.

---

### Test 3.3: SIEM Compliance Audit Stream Verification (`BIZ-04`)
- **Step 1:** Run HTTP GET query in terminal:
  ```bash
  curl -H "X-ACT-Token: $(cat .act-token)" http://localhost:8080/api/audit/stream
  ```
- **Expected Result:** Returns NDJSON audit log entries matching `.act-audit.jsonl` file content.

---

## 🖥️ Phase 4: Standalone Desktop Software Application Testing (`desktop/`)

### Test 4.1: Desktop TypeScript Compilation
Run desktop process TypeScript compiler:
```bash
npx tsc -p desktop/tsconfig.json
```
**Pass Criteria:** Exit code 0 with 0 TypeScript compilation errors.

---

### Test 4.2: Single Instance Lock Verification (`GAP-D04`)
- **Step 1:** Launch desktop app: `npx electron desktop/main.js`.
- **Step 2:** While running, attempt to launch a second instance in another terminal.
- **Expected Result:** Second instance detects single instance lock, quits immediately, and brings the primary window into focus.

---

### Test 4.3: Global Hotkey Window Toggle (`GAP-D10`)
- **Step 1:** Press **`Cmd+Shift+B`** (macOS) or **`Ctrl+Alt+B`** (Windows/Linux).
- **Expected Result:** Toggles BigCode desktop window between hidden (in system tray) and foreground focus.

---

### Test 4.4: Process Group Tree Cleanup on Exit (`GAP-D03`)
- **Step 1:** Open 3 terminal split panes.
- **Step 2:** Quit BigCode Desktop application (`Cmd+Q` / Tray Exit).
- **Step 3:** Inspect system process table: `ps aux | grep node-pty` or Task Manager.
- **Expected Result:** All child PTY sub-processes are terminated cleanly without orphan processes.

---

## 📦 Phase 5: Cross-Platform Installer Binary Package QA

Build installers for target operating systems:
```bash
npx electron-builder --config desktop/electron-builder.json
```

### 🪟 Windows (`.exe` NSIS Installer)
- [ ] Installer runs without administrative privilege errors.
- [ ] Desktop icon and Start Menu shortcuts are created.
- [ ] System tray icon initializes on taskbar.
- [ ] Uninstalling cleanly removes files from `C:\Program Files\BigCode`.

### 🍏 macOS (`.dmg` Universal Binary)
- [ ] Disk image mounts cleanly on Intel and Apple Silicon (M1/M2/M3/M4) Macs.
- [ ] Application launches without `ERR_DLOPEN_FAILED` for native modules (`node-pty.node`, `sqlite3.node`).
- [ ] Menu bar tray icon renders in both macOS Light Mode and Dark Mode.

### 🐧 Linux (`.AppImage` / `.deb`)
- [ ] `.AppImage` runs on Ubuntu 20.04+, Debian 11+, Fedora, and Arch.
- [ ] `.deb` installs via `sudo dpkg -i bigcode_1.0.0_amd64.deb` without missing package errors.

---

*BigCode Quality Assurance & Testing Protocol Specification.*
