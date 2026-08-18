# BigCode — The AI-Powered SuperPuTTY Desktop Multi-Session Cockpit

---

## 🎯 Executive Product Vision & Distribution Model

**BigCode** is an installable desktop software application that evolves the classic **SuperPuTTY** multi-session terminal paradigm into the AI era.

SuperPuTTY gave system administrators and developers tabbed terminal windows, hierarchical host session trees, and multi-session command broadcasting. **BigCode merges these exact SuperPuTTY session workflows with cutting-edge AI Capabilities**: specialized AI agents (`antigravity`, `claude`, `grok`, `kimi`), SDLC role personas, automated cross-session failure handoffs, and real-time safety guardrails.

### Downloadable Software Distribution Model

BigCode is distributed as a **100% self-contained desktop software installer**:
- **macOS**: `BigCode-Setup-1.0.0.dmg`
- **Linux**: `BigCode-Setup-1.0.0.AppImage` / `bigcode_1.0.0_amd64.deb`
- **Windows**: `BigCode-Setup-1.0.0.exe`

Double-clicking the installed application launches a 1-click desktop cockpit with embedded PTY process management, native OS system tray controls, global hotkeys (`Cmd+Shift+B` / `Ctrl+Alt+B`), and direct access to system SSH keys (`~/.ssh/`), Kubernetes configs (`~/.kube/config`), and Docker sockets.

---

## 📐 SuperPuTTY Desktop Workspace Anatomy

```
+---------------------------------------------------------------------------------------------------+
| BIGCODE DESKTOP (Native macOS / Linux / Windows Window Frame)                                     |
+---------------------------------------------------------------------------------------------------+
| 🌐 QUICK CONNECT BAR: [ ssh://ubuntu@10.0.1.45:22               ] [ Connect ⚡ ]                  |
| 📢 BROADCAST BAR:    [ Command: uptime                           ] [ Send to Group: WebServers ]  |
+-------------------------+-------------------------------------------------------------------------+
| HIERARCHICAL SESSION    | TABBED & TILED DOCKING WORKSPACE                                        |
| TREE (PuTTY Vault)      | +------------------------------------+--------------------------------+ |
| 🔍 [ Filter sessions ]  | | TAB 1: 🔴 [SSH: prod-db-primary]   | TAB 2: 🟡 [K8S: staging-pod]   | |
|                         | | Agent: Claude (Reviewer Persona)   | Agent: Antigravity (Coder)     | |
| 📁 Production DBs       | | Target: ssh ubuntu@10.0.1.50       | Target: kubectl exec -it       | |
|   ├── 🔴 db-primary     | +------------------------------------+--------------------------------+ |
|   └── 🔴 db-replica     | | xTerm.js Terminal 1 (14px Monospace)                                  | |
|                         | | $ SELECT count(*) FROM users;                                         | |
| 📁 Staging Servers      | |                                                                       | |
|   ├── 🟡 api-staging    | +---------------------------------------------------------------------+ |
|   └── 🟡 worker-01      | | ⚡ CROSS-SESSION AUTOPILOT HANDOFF BUS                               | |
|                         | | Error log in Tab 2 automatically piped to AI Reviewer in Tab 1      | |
| 📁 Microservices        | +---------------------------------------------------------------------+ |
|   ├── 🟣 redis-docker   | | REAL-TIME SAFETY INTERCEPTOR GUARDRAIL (Production Shield)          | |
|   └── 🟢 nginx-local    | | Intercepts 'drop table' / 'rm -rf' before bytes reach remote SSH    | |
+-------------------------+-------------------------------------------------------------------------+
| 🟢 Status: 3 Active Sessions | ⚡ AI Autopilot: ON | 🔒 Guardrails: Active | 🖥️ Memory: 42MB         |
+---------------------------------------------------------------------------------------------------+
```

---

## 🏛️ System Architecture Blueprint

```
                               BIGCODE DESKTOP INSTALLER (.dmg / .exe / .AppImage)
                                                        │
                                                        ▼
                        ┌────────────────────────────────────────────────────────┐
                        │             ELECTRON MAIN PROCESS (Node.js)            │
                        │  • Native OS Window & Menu Management                  │
                        │  • System Tray Icon & Global Hotkey (Cmd+Shift+B)      │
                        │  • Auto-Detects ~/.ssh/config, ~/.kube/config          │
                        │  • Auto-Detects System $PATH AI Binaries (agy, grok)   │
                        └───────────────────────────┬────────────────────────────┘
                                                    │
                                                    ▼
                        ┌────────────────────────────────────────────────────────┐
                        │             EMBEDDED LOCAL BACKEND SERVER              │
                        │  • node-pty Spawner (Local PTY, SSH -t, Docker, K8s)   │
                        │  • Session Vault Manager (sessions/*/session.json)     │
                        │  • 500-Line Scrollback Ring Buffer & Failure Scanner   │
                        │  • Enterprise Safety Interceptor Guardrails            │
                        │  • SQLite Persistence Engine                           │
                        └───────────────────────────┬────────────────────────────┘
                                                    │ WebSocket (localhost)
                                                    ▼
                        ┌────────────────────────────────────────────────────────┐
                        │            CHROMIUM RENDERER WINDOW (UI)               │
                        │  • SuperPuTTY Hierarchical Session Tree Sidebar        │
                        │  • Tabbed & Tiled Docking Workspace                    │
                        │  • Multi-Session Command Broadcast Bar                 │
                        │  • AI Agent & SDLC Persona Tab Selectors               │
                        └───────────────────────────┘
```

---

## 📂 1. Hierarchical Session Tree & Auto-Discovery Vault (`sessions/`)

BigCode organizes host connections into a hierarchical PuTTY session vault stored under `sessions/`:

```
sessions/
├── Production_Datacenter/
│   ├── db_primary.json        <-- SSH session target (PROD)
│   └── web_cluster_01.json    <-- SSH session target (PROD)
├── Staging_Environment/
│   └── api_server.json        <-- SSH session target (STAGING)
├── Docker_Containers/
│   └── redis_cache.json       <-- Docker exec session
└── Local_Workspaces/
    └── main_dev.json          <-- Local shell / AI agent session
```

### Session Profile Metadata (`session.json`)

```json
{
  "id": "db_primary",
  "displayName": "Production DB Primary",
  "type": "ssh",
  "host": "db1.prod.internal",
  "user": "postgres",
  "port": 22,
  "keyPath": "~/.ssh/prod_id_rsa",
  "environment": "PROD",
  "badgeColor": "#ef4444",
  "icon": "🔴",
  "defaultAgent": "claude",
  "defaultPersona": "reviewer",
  "enabled": true
}
```

### Auto-Discovery Engine
Upon initial desktop application launch, BigCode automatically scans:
1. `~/.ssh/config` ➔ Auto-populates known SSH host targets.
2. `~/.kube/config` ➔ Auto-populates Kubernetes cluster pods.
3. Local Docker Sockets ➔ Auto-populates active container instances.
4. System `$PATH` AI Binaries ➔ Auto-detects installed AI CLIs (`agy`, `grok`, `claude`, `kimi`, `codex`, `gemini`).

---

## ⚡ 2. Multi-Host PTY Spawner Engine (`ptyManager.ts`)

The PTY Spawner Engine multiplexes terminal streams across 4 target connection adapters:

| Host Type | Platform Target | Spawner Command | Use Case |
| :--- | :--- | :--- | :--- |
| **`local`** | Local Machine | `pty.spawn(command, args, { cwd })` | Local coding & CLI execution |
| **`ssh`** | Remote SSH Server | `pty.spawn("ssh", ["-t", user@host], { cols, rows })` | Remote cloud server management |
| **`docker`** | Docker Container | `pty.spawn("docker", ["exec", "-it", container, "/bin/bash"])` | Containerized app debugging |
| **`k8s`** | Kubernetes Pod | `pty.spawn("kubectl", ["exec", "-it", pod, "-n", ns, "--", "/bin/sh"])` | Cluster pod log & shell exec |

- **Session Detachment & Recovery**: Retains 500-line scrollback buffers for 5 minutes during unexpected network disconnections and automatically re-attaches upon reconnection.

---

## 🪟 3. Tabbed & Tiled Docking Workspace Engine

The UI workspace provides complete docking flexibility modeled after SuperPuTTY:

- **Drag-and-Drop Tabs**: Organize session tabs into tabbed groups per project or environment.
- **Responsive Split Panes**: Split any terminal tab horizontally or vertically into side-by-side flex grids.
- **Multi-Monitor Popout Windows**: Drag a tab out to create a standalone native desktop window across multiple physical monitors.
- **SQLite Persistence**: Automatically saves open session tabs, split pane layouts, and terminal scrollback history to local SQLite database (`database.ts`).

---

## 📢 4. Multi-Session Command Broadcast Engine

The top **Broadcast Command Bar** allows developers to type a command once and execute it simultaneously across multiple targets:

- **Targeting Modes**:
  - **All Open Tabs**: Broadcast command to every active tab.
  - **Selected Session Folder**: Broadcast command to all hosts in a specific folder (e.g. `Production_Datacenter`).
  - **Selected Group**: Broadcast command to manually check-marked session tabs.
- **Side-by-Side Response Matrix**: Displays live terminal outputs side-by-side with color-coded success/failure status badges.

---

## 🔄 5. Cross-Session AI Autopilot & Context Handoff Protocol

BigCode fuses SuperPuTTY multi-session terminal management with autonomous AI context handoffs:

```
[ Session Tab 1: Local Antigravity Coder ] ➔ Local Code Modification
                    │
                    ▼
[ Session Tab 2: SSH Staging Server ] ➔ Execution Failure / Exception Log
                    │
                    ▼ (Automated Autopilot Trigger)
[ Session Tab 3: Local Claude Reviewer ] ➔ Receives Staging Error Log + Local Git Diff ➔ Auto-Fixes Code
```

1. **Stream Failure Scanner**: Scans scrollback streams of all active tabs for runtime exceptions (`FAIL`, `Error 500`, `Connection Refused`).
2. **Context Aggregation**: Packages remote server stack traces with local uncommitted git diffs.
3. **Automated Context Piping (`POST /api/handoff`)**: Pipes the compiled context directly into the AI Reviewer session tab for instant root-cause diagnosis.

---

## 🛡️ 6. Enterprise Safety Interceptor & Production Shield

Traditional terminal multiplexers allow accidental destructive commands across remote servers. BigCode enforces **Environment Guardrails**:

- **`LOCAL` / `STAGING` Sessions**: Standard safety warnings for dangerous syntax (`rm -rf`, force push).
- **`PROD` Sessions**: Enforces **Production Shield Mode** (Visual Red Glow). Automatically intercepts destructive shell commands (`rm`, `kill`, `systemctl stop`, `kubectl delete`, `drop database`, `truncate table`, or broadcast commands) and displays a human-in-the-loop modal prompt requiring explicit authorization before sending input bytes to the remote SSH PTY.

---

## 📋 7. Comprehensive Phased Implementation Plan

### Phase 1: Desktop Application Build Architecture
1. Configure Electron main process (`electron/main.ts`) and build pipeline (`electron-builder.json`).
2. Create cross-platform installer scripts producing `.dmg`, `.AppImage`, `.deb`, and `.exe`.

### Phase 2: Hierarchical Session Vault & Auto-Discovery Engine
1. Implement `src/server/sessionVault.ts` managing `sessions/*/session.json` profile trees.
2. Build auto-discovery parsers for `~/.ssh/config`, `~/.kube/config`, Docker sockets, and `$PATH` AI binaries (`agy`, `grok`, `claude`, `kimi`).

### Phase 3: SuperPuTTY UI & Quick Connect Bar
1. Build **Session Tree Sidebar** with folder expansion, quick search filtering, and 1-click connect actions.
2. Build **Quick Connect Bar** (`ssh://`, `docker://`, `k8s://`).
3. Build **Multi-Session Broadcast Bar** with group targeting.

### Phase 4: Docking Workspace & Multi-Host PTY Adapters
1. Implement drag-and-drop tabbed docking layout with horizontal/vertical flex splits and multi-monitor popout window support.
2. Extend `ptyManager.ts` with SSH (`ssh -t`), Docker (`docker exec`), and Kubernetes (`kubectl exec`) spawner adapters.

### Phase 5: AI Autopilot & Production Shield Integration
1. Connect `POST /api/handoff` to pipe error logs across open SuperPuTTY session tabs.
2. Enforce `CommandInterceptor` environment policies (`LOCAL`, `STAGING`, `PROD`).
