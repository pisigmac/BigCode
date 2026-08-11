# Agent Collaboration Terminal (ACT) - Design Specification

**Date:** 2026-08-11  
**Status:** Approved  
**Author:** Antigravity AI  
**Scope:** New product implementation inside `/home/oh20210736-ud/Documents/WorkSpace/bigcode`

---

## 1. Goal Description

### The Problem
Modern developers frequently switch between multiple terminal sessions running different agent clients (e.g., Codex, Claude CLI, Xcode tools, Antigravity/AGY). This causes significant friction:
1. **Context Fragmentation**: Switching terminals loses local variables, shell state, and screen history.
2. **Session Handoff Barriers**: Copying outputs, stack traces, and uncommitted code from one terminal to feed into another agent is manual and tedious.
3. **Lack of Multi-Agent Collaboration**: Running an agent as a Coder in one shell and another as a Reviewer in a separate shell requires manual copy-pasting of diffs and test results.
4. **Environment Drift**: Separate terminal instances drift in directory scope, active environment configuration, and context.

### The Solution
The **Agent Collaboration Terminal (ACT)** is a beautiful, web-based local dashboard that serves as a unified terminal workspace. It wraps native shells (PTYs) running local agent CLIs, tracks scrollback, diffs, and workspace modifications, and enables one-click context handoffs, cooperative multi-agent loops, time-travel debugging, and safety gating.

---

## 2. System Architecture & Component Mapping

```mermaid
graph TD
    UI[React/Vite Frontend Dashboard] <-->|WebSockets| BE[Node.js Hono Backend]
    BE <-->|node-pty| PTY[Host Shell Processes: bash/zsh]
    PTY -->|Local Agent CLI processes| AG[agy / claude / xcode-select / copilot]
    BE -->|Context Watcher| DB[(Local SQLite DB)]
    BE -->|Workspace Watcher| GIT[Git / File System]
```

### Component Breakdown
1. **Frontend (React + Vite + TypeScript)**:
   - Renders terminals using `xterm.js` and `@xterm/addon-fit` for responsive resizing.
   - Communicates with the backend using WebSockets to send keystrokes and receive real-time stdout streams.
   - Displays sidebar for global context pins, splits, collaboration pipelines, and the visual timeline.
2. **Backend (Node.js + Hono + node-pty)**:
   - Spawns and manages native PTY processes using `node-pty`.
   - Monitors terminal screen buffers and extracts code context, logs, and errors.
   - Watches directory status (git diffs, active files) via a file-system monitoring module.
   - Hosts a local SQLite database for session persistence, timeline indexing, and event history.
3. **One-Script Bootstrapper (`install.sh`)**:
   - Downloads precompiled frontend assets and backend files.
   - Audits Node.js/npm environment and installs dependencies, compiling native `node-pty` for the host platform.
   - Auto-opens the terminal in the browser.

---

## 3. Product Feature Specifications

### F1. Split Terminals & Agent Swap Header
- Spawns multiple side-by-side terminal panes.
- Each pane has a header showing the active agent CLI running inside the shell (e.g. `agy`, `claude`, `xcode-select`, `codex`).
- Focus switches dynamically; standard inputs can be sent directly to the active terminal.

### F2. Session Handoff & Global Context Pins
- **Global Context Pins**: A sidebar "clipboard" drawer. Allows users to "pin" specific command outputs, error traces, file paths, or markdown snippets.
- **Visual Handoff**: A button linking Terminal A to Terminal B. It automatically compiles Terminal A's last N scrollback commands, outputs, active path, and git changes into a structured context bundle, injecting it as initial keyboard input into Terminal B.

### F3. Cooperative Multi-Agent Loops
- Links a **Coder shell** (e.g. `agy`) with a **Reviewer shell** (e.g. `claude`).
- The dashboard automatically listens to test command runs in the Coder shell. 
- If a test fails, the dashboard automatically gathers the git diff and error, pipes them as an instruction to the Reviewer shell, fetches the Reviewer's feedback, and feeds it back to the Coder.
- Includes a toggle to run this loop with or without human approval gates.

### F4. Visual Time-Travel Scrubbing
- A visual history slider bar above the workspace.
- Each mark represents a command execution or file modification event.
- Clicking a mark displays terminal scrollback screenshots, uncommitted diffs, and variables at that specific time.
- Users can click "Branch Tab" to open a new terminal pane starting from that historical state.

### F5. Agent Arena (A/B Test) Mode
- Run a single input or prompt concurrently across multiple agent terminals.
- Shows side-by-side code diffs, outputs, and speed comparisons.
- The user can select the winning agent's output, merging those changes into the workspace.

### F6. Destructive Command Interceptor
- Security layer monitoring PTY stdin.
- If an agent issues risky commands (e.g. `rm -rf`, raw DB drops, package installs), the PTY execution pauses.
- Renders an interactive confirmation modal in the dashboard for the user to Approve, Deny, or Edit the command before execution.

### F7. Cross-Device Secondary Screen
- Generates a local QR code inside the dashboard.
- Scanning the QR code loads the UI on a mobile device or tablet (e.g., iPad).
- The secondary screen becomes a dedicated console for context pins, session switches, and handoffs, preserving main screen estate.

### F8. Interactive Relationship Map
- Renders a graph visualization of workspace directories and files.
- Visualizes files read or written by active agent processes in real-time, showing heatmaps of file touches.

### F9. "Showreel" Action Recorder
- Captures terminal frames, edits, and collaboration steps.
- Compiles sessions into a markdown page with animations, providing a detailed PR walkthrough for teams.

---

## 4. Verification Plan

### Automated Testing Strategy
- **Unit Tests**:
  - PTY process manager (`node-pty` integration tests).
  - Context packet serialization & compression helpers.
  - SQLite session log indexing and timeline parser.
- **E2E Tests**:
  - WebSocket connection lifecycle, frame validation, and reconnection resilience.
  - Tab split management and input broadcasting.
  - Multi-agent collaboration loop (simulated Coder failing tests -> Reviewer suggesting fixes -> Coder succeeding).
- **Test Commands**:
  - Run all Vitest suites: `npm run test` or `vitest run` in project folder.

### Manual Verification
- **One-Script Install**: Execute `curl -fsSL ... | bash` on clean system and confirm dashboard opens.
- **Shell Splitting**: Confirm standard typing and resize behaviour in `xterm.js` splits.
- **Handoff**: Execute a command on Left pane, click Handoff, and verify Right pane receives the context block.
- **Command Interceptor**: Run a command like `rm -rf` inside an agent terminal and check that the browser prompts for validation.
- **QR Code setup**: Scan local URL via tablet/phone and verify tab context syncing.

---

## 5. User Review Required

> [!IMPORTANT]
> **Native Compilation Requirement**: The package relies on `node-pty` which requires compilation tools (`g++`, `make`, `python3`) on the host system to build native bindings. The installer will include a check and prompt users to install build-essential if needed.

> [!WARNING]
> **WebSocket Security**: Since this runs as a local web terminal, the WebSocket interface can execute shell commands. We MUST secure the WebSocket connection with a local token generated on startup, passed via query string (e.g., `ws://localhost:8080/?token=abc`), to prevent malicious local websites from hijacking the terminal.
