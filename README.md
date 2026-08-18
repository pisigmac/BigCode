# 🚀 BigCode — The Split-Pane Multi-Agent Terminal Cockpit

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Build Status](https://img.shields.io/badge/Build-Passing-brightgreen.svg)](npm%20test)
[![Desktop Software](https://img.shields.io/badge/Desktop-macOS%20%7C%20Windows%20%7C%20Linux-orange.svg)](docs/installation.md)

**BigCode** is a state-of-the-art, multi-agent AI terminal cockpit designed for software engineers, DevOps architects, and team leads. Inspired by classic split-pane session layouts and modern AI IDEs, BigCode orchestrates concurrent CLI AI agents (`Google Antigravity`, `Anthropic Claude Code`, `xAI Grok Code`, `Kimi Code`, `OpenAI Codex`, `Google Gemini`) across split terminal grids with real-time safety command interception, automated session handoffs, interactive git diff inspection, and executive ROI productivity analytics.

![BigCode Logo](logo.png)

![BigCode Interface](Big_Code.png)

---

## 🔥 Complete Feature Overview (All 22 Pillars)

### 🎛️ 1. Multi-Agent Dockable Terminal Grid
- **Multi-CLI Agent Support:** Run `Google Antigravity AI` (`agy`), `Anthropic Claude Code` (`claude`), `xAI Grok Code` (`grok`), `Kimi Code` (`kimi`), `OpenAI Codex` (`codex`), `Google Gemini` (`gemini`), or native shell (`bash`/`zsh`/`powershell`) side-by-side in custom split arrangements.
- **1-Click Fullscreen Zoom & Fit (`USER-01`):** Expand any terminal split pane to 100% fullscreen width/height with one click on the `🔍` button. Automatically recalculates PTY `cols` and `rows` dimensions.
- **Terminal Header Quick-Actions Toolbar (`ENH-02`):**
  - 📋 **Copy Scrollback:** 1-click copy of 500 lines of scrollback to system clipboard with a visual check toast (`✓ Copied!`).
  - 💾 **Download Log:** Save session output as a `.log` text file (`bigcode-pane-1-timestamp.log`).
  - 🧹 **Clear Screen:** Clear terminal buffer screen (`xterm.clear()`).
- **Terminal Layout Session Persistence (`ENH-01`):** Automatically saves open split arrangements and active CLI agent selections to `localStorage` and restores them upon browser refresh or desktop software restart.
- **Terminal Customization & Preferences Suite (`ENH-05`):** Customize terminal font size (12–24px), cursor styles (`block`, `underline`, `bar`), cursor blinking, and color themes (`Dark+`, `Dracula`, `Monokai`, `Solarized Dark`).

---

### ⌨️ 2. Global Productivity & Command Broadcasting
- **Global Command Palette (`Cmd+K` / `Ctrl+K`) (`ENH-03`):** Keyboard-first action launcher for splitting terminals, opening tools, or issuing prompts.
- **Multi-Terminal Prompt Broadcasting:** Press **`Shift+Enter`** in the Command Palette to broadcast prompt text directly to all open split terminal panes simultaneously.
- **Up/Down Arrow Prompt History Buffer (`USER-04`):** Cycle through previously executed prompt instructions with `Up Arrow` (`↑`) and `Down Arrow` (`↓`).
- **Active Git Branch Badge (`USER-02`):** Topbar badge displaying the current workspace git branch (`🌿 main`).
- **Background Task Audio Chime & OS Alerts (`USER-03`):** Synthesized Web Audio API chime (sine wave D5➔A5 frequency ramp) and native OS/desktop notifications when background AI tasks complete or fail.

---

### 🛡️ 3. Safety Guardrails & SIEM Enterprise Compliance
- **Real-Time Safety Command Interceptor (`GAP-01`):** Server-side line-buffer keystroke interceptor for dangerous operations (`rm -rf`, DB drops, force pushes). On deny, sends `\x03` (`Ctrl+C`) to safely cancel without shell execution.
- **Custom Interceptor Regex Rules (`ENH-06`):** Define custom forbidden command patterns (e.g. `npm publish`, `git push --force`) via the Preferences drawer.
- **Audit log:** Commands, intercepts, handoffs, and SSO sign-in write redacted NDJSON (`~/.bigcode/.act-audit.jsonl`) and SQLite. UI: **Logs**. API: `GET /api/logs`, `GET /api/logs/stats`.

---

### 🔍 4. Code Inspection, Collaboration & ROI Analytics
- **Side-by-Side Interactive Git Diff Viewer (`ENH-04`):** Visual side-by-side file diff modal (`🔍 Git Diff`) comparing working directory additions (`+`) and deletions (`-`).
- **Executive AI Productivity & ROI Analytics Dashboard (`BIZ-03`):** Management dashboard (`📊 ROI Analytics`) measuring total AI commands run, developer hours saved, intercepted destructive commands, and agent workload distribution.
- **Agent Arena (A/B Test Mode) (`GAP-09`):** Broadcast prompts concurrently to multiple AI agents with live stopwatch benchmarking and win-rate selection.
- **Session Handoff HUD (`GAP-04`):** Seamless session state transfer between agents (e.g. `Antigravity` ➔ `Claude` ➔ `Grok`) with 500-line scrollback context injection.
- **Time-Travel Scrubber (`GAP-08`):** Timeline scrubber allowing backward/forward playback of executed shell commands from SQLite history (`act.db`).
- **Global Context Pins (`GAP-07` / `BIZ-02`):** Categorized context pin library (`All`, `Snippet`, `Trace`, `Snapshot`) persisted in SQLite database.
- **Workspace Relationship Map:** Live import graph + git hunk + pin/log mentions (`GET /api/graph`).
- **Showreel Action Recorder (`GAP-12`):** Records developer terminal steps and exports formatted markdown PR walkthroughs.
- **Cross-Device QR Code Mobile Sync (`GAP-10`):** Instant QR code generation for secondary screen terminal monitoring over LAN/WLAN.

---

### 🖥️ 5. Standalone Desktop Software Package (`desktop/`)
- **Native Installers for All Operating Systems:** Standalone desktop installers for **Windows** (`.exe` NSIS installer), **macOS** (`.dmg` Universal binary), and **Linux** (`.AppImage` / `.deb`).
- **Global Shortcut:** Register `Cmd+Shift+B` (macOS) / `Ctrl+Alt+B` (Windows/Linux) to toggle app window visibility from anywhere in the OS.
- **System Tray Integration:** System tray menu bar icon for quick status checks and workspace launching.

---

## 📦 Installation Guide

Read our comprehensive **[Universal Installation Guide](docs/installation.md)**:

- **[Windows Installation Guide](docs/installation.md#-windows-installation-exe--zip)** (`.exe` NSIS Installer & Portable)
- **[macOS Installation Guide](docs/installation.md#-macos-installation-dmg--zip)** (`.dmg` Universal Binary for M-Series & Intel)
- **[Linux Installation Guide](docs/installation.md#-linux-installation-appimage--deb)** (`.AppImage` & `.deb` Ubuntu/Debian)
- **[One-Line Curl Installer](docs/installation.md#-3-automated-shell-installer-script-method-b)** (`curl | bash`)
- **[Building from Source](docs/installation.md#-4-building--running-from-source-code-method-c)**

---

## ⚡ Quick Start (Source Code)

```bash
# Clone repository
git clone https://github.com/pisigmac/BigCode.git
cd BigCode

# Install dependencies
npm install

# Run automated test suite (64/64 passing)
npm test

# Launch dev server
npm run dev
```

### GitHub SSO (optional)

Create a GitHub OAuth App (Device Flow + callback `http://localhost:8080/api/sso/github/callback`) and start with:

```bash
export GITHUB_CLIENT_ID=...
export GITHUB_CLIENT_SECRET=...   # required for browser callback; device poll works better with it
npm run dev
```

Sign in from the top bar (device code or browser login). Sessions are HttpOnly cookies (`bigcode_sso`). Local machine token (`X-ACT-Token`) still works for the desktop/API.

Audit log: **Logs** in the top bar, or `GET /api/logs` / `~/.bigcode/.act-audit.jsonl` (secrets redacted). Relationship map reads live imports + git + pins/logs.

---

## 📚 Documentation Sitemap

- 📖 **[Installation Guide](docs/installation.md)** — Step-by-step setup for Windows, macOS, and Linux.
- 🧪 **[Quality Assurance & Testing Protocol](testing.md)** — Step-by-step test execution guide across unit, UI, security, and desktop installers.
- ⚡ **[Features Matrix](features.md)** — Exhaustive feature pillar documentation.
- 🏗️ **[Master Terminal Cockpit Architecture](terminal_cockpit_architecture.md)** — Architectural design blueprint.
- 🛠️ **[Desktop Software Module](desktop/README.md)** — Developer guide for Electron packaging.
- 📋 **[Multi-Perspective Audit Review](.run/gaps_review.md)** — Grounded End-User, Business, and Competitor analysis.

---

*BigCode — The Split-Pane Multi-Agent Terminal Cockpit.*
