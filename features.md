# BigCode — Comprehensive Features & Capabilities Guide

BigCode is a category-defining multi-agent orchestration cockpit designed for next-generation AI-assisted software engineering. Below is the complete catalog of unique features, supported AI agents, and technical capabilities built into BigCode.

---

## 🤖 Supported AI Agents & CLI Executable Mapping

BigCode natively supports 7 AI agents & shells via its extensible directory registry (`agents/`):

| Agent Identifier (`id`) | Display Name | Target CLI Binary (`command`) | Icon | Badge Color | Description |
| :--- | :--- | :--- | :---: | :---: | :--- |
| **`antigravity`** | Antigravity AI | **`agy`** | ⚡ | `#58a6ff` | Google Antigravity autonomous code generation agent CLI |
| **`xai`** | xAI Grok | **`grok`** | 🚀 | `#f97316` | xAI Grok autonomous engineering agent CLI |
| **`claude`** | Claude Code | **`claude`** | 🟣 | `#a371f7` | Anthropic Claude Code CLI assistant |
| **`codex`** | OpenAI Codex | **`codex`** | 🟢 | `#3fb950` | OpenAI Codex terminal assistant |
| **`gemini`** | Gemini Code | **`gemini`** | ✨ | `#3b82f6` | Google Gemini developer CLI assistant |
| **`kimi`** | Kimi Code | **`kimi`** | 🌙 | `#ec4899` | Moonshot AI Kimi long-context coding agent CLI |
| **`bash`** | Standard Bash Shell | **`bash`** | 💻 | `#8b949e` | Standard interactive bash shell |

* **Extensible Agent Directory**: Add any new agent (e.g. `deepseek`, `llama`) simply by creating a new directory `agents/<agent_name>/config.json`.
* **Automatic PATH Fallback**: Verifies system `$PATH` before spawning. If an AI CLI binary (e.g. `kimi` or `grok`) is not installed on the host machine, BigCode gracefully falls back to `bash` with a clear terminal header notice.

---

## 1. Synchronized Multi-Agent PTY Split Cockpit

* **Multi-Pane Terminal Layout:** Run multiple terminal sessions (`pane-1`, `pane-2`, `pane-N`) side-by-side in a responsive flex grid.
* **Dynamic Agent Swapping:** Switch terminal panes between active CLI agents (`antigravity`, `xai`, `claude`, `codex`, `gemini`, `kimi`, `bash`) instantly without losing session state.
* **1-Click Pane Management:** Add (`+ Split Antigravity`, `+ Split xAI Grok`, `+ Split Claude`, `+ Split Kimi`) or close terminal panes dynamically.
* **Full xTerm.js Fidelity:** Powered by `xterm.js` and `xterm-addon-fit` for crisp 14px monospace rendering, full ANSI color compliance, and automatic terminal resize calculation.

---

## 2. Directory-Based Agent Registry (`agents/`)

* **Extensible Agent Architecture:** Every agent is defined inside its own directory under `agents/`:
  - `agents/antigravity/` ➔ Spawns `agy` CLI (Google Antigravity)
  - `agents/xai/` ➔ Spawns `grok` CLI (xAI Grok)
  - `agents/claude/` ➔ Spawns `claude` CLI (Anthropic Claude Code)
  - `agents/codex/` ➔ Spawns `codex` CLI (OpenAI Codex)
  - `agents/gemini/` ➔ Spawns `gemini` CLI (Google Gemini Code)
  - `agents/kimi/` ➔ Spawns `kimi` CLI (Moonshot AI Kimi)
  - `agents/bash/` ➔ Spawns standard `bash` shell
* **System PATH Inspection & Fallback:** Automatically checks system `$PATH` before spawning. If a specific AI CLI (e.g. `grok`) is not installed locally, it safely falls back to `bash` with a clear terminal warning.
* **Dynamic API (`GET /api/agents`):** Client dynamically fetches active agent profiles to populate top action bars and dropdown selectors.

---

## 3. SDLC Persona Registry (`personas/`)

* **Role-Based Agent Guidance:** Configurable SDLC role personas defined in `personas/`:
  - **`coder`**: Lead Full-Stack Engineer focusing on high-precision code generation and bug fixes.
  - **`reviewer`**: Senior Code Reviewer auditing diffs for race conditions, breaking changes, and style consistency.
  - **`quality_tester`**: Test Automation Specialist writing unit/integration tests and analyzing stack traces.
  - **`architect`**: Principal System Architect designing domain boundaries and API contracts.
  - **`security_auditor`**: AppSec Specialist scanning for OWASP vulnerabilities and secret leaks.
  - **`devops`**: SRE Specialist managing build scripts and CI/CD container automation.
* **Dynamic API (`GET /api/personas`):** Exposes personas for terminal role assignment.

---

## 4. Automated Autopilot & Context Handoff Pipeline

* **500-Line Scrollback Ring Buffer:** `ptyManager.ts` maintains a rolling ring buffer of terminal output history per session.
* **Real-Time Test Failure Scanner:** Scans output streams for error patterns (`FAIL`, `Tests failed`, `AssertionError`, `ERR!`).
* **Automated Context Piping (`POST /api/handoff`):** Automatically packages recent scrollback + uncommitted git diffs + error tracebacks and pipes them directly into the target reviewer terminal stdin.
* **Debounced Memory Reset:** Resets `outputBuffer` immediately upon failure trigger to prevent infinite re-trigger loops on historical text.

---

## 5. Real-Time Safety & Destructive Command Interceptor

* **Character-by-Character PTY Streaming:** Typed input streams to PTY in real-time, pausing on Enter (`\r` or `\n`).
* **Deterministic Guardrails (`CommandInterceptor.isDangerous`):** Analyzes pending commands against dangerous shell patterns (`rm -rf`, `git push --force`, `drop database`, secret exposure).
* **Human-in-the-Loop Approval Modal:**
  - **Authorize**: Sends `\r` to execute command.
  - **Deny**: Sends `\x03` (Ctrl+C) to abort execution cleanly.

---

## 6. Agent Arena (A/B Prompt Benchmark Mode)

* **Concurrent Prompt Broadcasting:** Broadcast a single instruction or bug report simultaneously to multiple competitor agents (`antigravity` vs `claude` vs `xai`).
* **Live Benchmarking:** Displays side-by-side output buffers with live execution timers.
* **1-Click Winner Merge:** Select the best agent response and automatically apply code diffs to the workspace.

---

## 7. "Showreel" Action Recorder & PR Walkthrough Exporter

* **Live Timeline Event Subscription:** Subscribes to real-time `/api/timeline` event streams.
* **Automated Event Capture:** Automatically records executed commands (`COMMAND_EXEC`), autopilot triggers (`AUTOPILOT_TRIGGER`), and arena winners (`ARENA_WINNER`).
* **1-Click PR Export:** Generates clean, GitHub-flavored Markdown PR walkthrough files (`.md`) ready to copy-paste directly into pull requests.

---

## 8. Interactive Workspace Relationship Map

* **Infinite-Depth Tree Expansion:** Recursive `TreeNodeComponent` for navigating complex project directory structures.
* **Git Diff Heatmap:** Highlights modified files in real-time based on live workspace git diff status.

---

## 9. Mobile QR Console Synchronization

* **Authenticated Network Sharing (`GET /api/network-info`):** Generates authenticated URL QR code using `qrcode` library.
* **Remote Mobile Access:** Scan QR code on local Wi-Fi to view active agent terminals, inspect context pins, and trigger handoffs from phone or tablet.

---

## 10. Time-Travel Scrubber & Context Pins Persistence

* **SQLite Persistence (`database.ts`):** Stores context pins and timeline events in local SQLite database.
* **Time-Travel Scrubber Bar:** Interactive range slider allowing developers to scrub backward and forward through command history and execution timelines.

---

## 11. Enterprise Performance & Security Hardening

* **Dynamic Port Fallback (`8080..8089`):** Automatically tries next available port on `EADDRINUSE` and writes active port to `.act-port`.
* **60 FPS PTY Output Throttling:** Throttles output WebSocket flushes to 60 FPS (16ms or 16KB buffer cap) for zero lag during heavy console logs.
* **Session Detachment & Recovery:** Retains PTY sessions for 5 minutes after WebSocket disconnect and replays scrollback upon reconnection (`detachSession` / `reattachSession`).
* **Security Rate-Limiting & Audit Logs:** Blocks IP addresses after 10 failed authentication attempts per minute and logs `AUTH_FAILURE` events to SQLite.
