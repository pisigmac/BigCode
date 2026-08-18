# 🚀 BigCode — Universal Cross-Platform Installation Guide

Welcome to **BigCode** (the AI-Powered SuperPuTTY Multi-Agent Terminal Cockpit). This document provides comprehensive step-by-step installation instructions across **Windows**, **macOS**, and **Linux** for both standalone downloadable desktop software binaries and developer source code installations.

---

## 💻 1. System Requirements & Prerequisites

| Operating System | Supported Architecture | Minimum RAM | Recommended Storage | Prerequisites |
| :--- | :--- | :---: | :---: | :--- |
| **Windows** | Windows 10 / 11 (x64 / arm64) | 4 GB | 500 MB | PowerShell / Command Prompt |
| **macOS** | macOS 11.0+ (Big Sur, Monterey, Ventura, Sonoma, Sequoia) (Intel & Apple Silicon M1/M2/M3/M4) | 4 GB | 500 MB | macOS Terminal or iTerm2 |
| **Linux** | Ubuntu 20.04+, Debian 11+, Fedora 36+, Arch Linux (x64 / arm64) | 4 GB | 500 MB | `libx11-dev`, `build-essential` |

### Supported AI CLI Agents (Optional but Recommended)
BigCode automatically auto-discovers and connects to installed CLI agent binaries in your system `$PATH`:
- ⚡ **Google Antigravity AI (`agy`)**
- 🟣 **Anthropic Claude Code (`claude`)**
- 🚀 **xAI Grok Code (`grok`)**
- 🌙 **Kimi Code (`kimi`)**
- 🤖 **OpenAI Codex (`codex`)**
- ♊ **Google Gemini (`gemini`)**
- 🐚 **Native Shell (`bash` / `zsh` / `powershell`)**

---

## 📦 2. Downloadable Desktop Software Installers (Method A)

Download pre-packaged, single-file desktop software installers from the official release page:

### 🪟 Windows Installation (`.exe` / `.zip`)
1. Download **`BigCode-Setup-1.0.0.exe`** (NSIS Standalone Installer).
2. Double-click **`BigCode-Setup-1.0.0.exe`** to run the installation wizard.
3. Choose installation directory (default: `C:\Program Files\BigCode`).
4. Click **Install**. BigCode will automatically:
   - Register desktop shortcut and Start Menu launcher.
   - Configure system tray icon.
   - Register **`Ctrl+Alt+B`** global toggle shortcut.
5. Click **Finish** to launch BigCode Desktop Cockpit.

> **Portable Option:** Download `BigCode-Portable-1.0.0.exe` for zero-install execution from USB flash drives.

---

### 🍏 macOS Installation (`.dmg` / `.zip`)
1. Download **`BigCode-Setup-1.0.0.dmg`** (Universal Binary for Intel & Apple Silicon M-Series).
2. Double-click **`BigCode-Setup-1.0.0.dmg`** to mount the disk image.
3. Drag the **BigCode** icon into your **Applications** folder.
4. Open your **Applications** folder and launch **BigCode**.
5. On first launch, macOS Gatekeeper may prompt for confirmation:
   - Click **Open** (or navigate to *System Settings ➔ Privacy & Security ➔ Open Anyway*).
6. BigCode will register the **`Cmd+Shift+B`** global hotkey and add the system tray menu bar icon.

---

### 🐧 Linux Installation (`.AppImage` / `.deb`)

#### Option 1: Standalone AppImage (Universal Linux)
```bash
# 1. Download AppImage
wget https://github.com/plexapps/bigcode/releases/download/v1.0.0/BigCode-1.0.0.AppImage

# 2. Make executable
chmod +x BigCode-1.0.0.AppImage

# 3. Launch BigCode
./BigCode-1.0.0.AppImage
```

#### Option 2: Debian / Ubuntu Package (`.deb`)
```bash
# 1. Download .deb package
wget https://github.com/plexapps/bigcode/releases/download/v1.0.0/bigcode_1.0.0_amd64.deb

# 2. Install via dpkg
sudo dpkg -i bigcode_1.0.0_amd64.deb

# 3. Resolve dependencies if needed
sudo apt-get install -f

# 4. Launch from terminal or application launcher
bigcode
```

---

## ⚡ 3. Automated Shell Installer Script (Method B)

For headless servers, remote SSH VPS nodes, or automated dev containers, install BigCode using our one-line installer script:

```bash
curl -fsSL https://raw.githubusercontent.com/plexapps/bigcode/main/install.sh | bash
```

The script automatically detects your operating system, builds backend native bindings (`node-pty`, `sqlite3`), generates security tokens, and starts the daemon service on port `8080`.

---

## 🛠️ 4. Building & Running from Source Code (Method C)

If you wish to build BigCode from source or contribute to development:

### Step 1: Clone Repository
```bash
git clone https://github.com/plexapps/bigcode.git
cd bigcode
```

### Step 2: Install Node.js Dependencies
```bash
npm install
```

### Step 3: Run Development Server
```bash
# Start backend server & Vite hot-reloading dev server
npm run dev
```

### Step 4: Run Automated Tests
```bash
npm test
```

### Step 5: Build Production Distributable
```bash
# Build production client bundle & server TypeScript
npm run build

# Compile Electron Desktop main process
npm run build:desktop
```

---

## 🔑 5. Environment Variables & API Key Configuration

Create a `.env` file in the root directory (or configure system environment variables):

```env
# Server Port Configuration
PORT=8080

# AI Agent API Credentials
GEMINI_API_KEY="your-gemini-api-key"
ANTHROPIC_API_KEY="sk-ant-api-key"
XAI_API_KEY="xai-api-key"
KIMI_API_KEY="kimi-api-key"

# Enable Desktop Daemon Mode
DESKTOP_APP=true
```

---

## ⌨️ 6. Keyboard Hotkeys Cheat Sheet

| Action | macOS Shortcut | Windows / Linux Shortcut |
| :--- | :--- | :--- |
| **Toggle Desktop Cockpit Visibility** | `Cmd + Shift + B` | `Ctrl + Alt + B` |
| **Open Global Command Palette Bar** | `Cmd + K` | `Ctrl + K` |
| **Broadcast Prompt to All Split Panes** | `Shift + Enter` (in Palette) | `Shift + Enter` (in Palette) |
| **Toggle Fullscreen Zoom on Pane** | Click `🔍` Icon | Click `🔍` Icon |
| **Cycle Prompt History** | `Up Arrow (↑)` / `Down Arrow (↓)` | `Up Arrow (↑)` / `Down Arrow (↓)` |

---

## ❓ 7. Troubleshooting & Frequently Asked Questions (FAQ)

### Q1: Connection refused on `http://localhost:8080`
- **Solution:** BigCode automatically binds to fallback ports (`8081`, `8082`) if port `8080` is in use. Check `.act-port` in the root folder or inspect the terminal console log to see the active port.

### Q2: 401 Unauthorized API error
- **Solution:** BigCode generates a unique security token in `.act-token` on launch. Pass `?token=<your-token>` in your browser URL or set `X-ACT-Token` in HTTP headers.

### Q3: `node-pty` native build error on Windows
- **Solution:** Install Windows Build Tools via PowerShell:
  ```powershell
  npm install --global --production windows-build-tools
  ```

---

*BigCode Universal Cross-Platform Installation Guide.*
