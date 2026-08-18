# Agent Collaboration Terminal (ACT) - Comprehensive Gaps, DX & Business Enhancements

This document unifies all identified **Developer Experience (DX) Enhancements**, **End-User Workflow Gaps (`USER-01` to `USER-05`)**, and **Enterprise Business Roadmap Initiatives (`BIZ-01` to `BIZ-06`)** for **ACT (Agent Collaboration Terminal / BigCode Cockpit)**.

---

## 1. Unified Gaps & Enhancements Summary Matrix

| ID | Category | Enhancement / Gap Title | Priority | Resolution Status | Primary Impacted Files |
| :--- | :--- | :--- | :---: | :---: | :--- |
| **USER-01** | End-User UX | 1-Click Maximize / Zoom Terminal Pane to Fullscreen | **HIGH** | ✅ **RESOLVED** | [`src/client/components/TerminalPane.tsx`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/components/TerminalPane.tsx) |
| **USER-02** | End-User UX | Active Git Branch Badge (`main`, `feature/auth`) in Top Bar | **MEDIUM** | ✅ **RESOLVED** | [`src/client/App.tsx`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/App.tsx) |
| **USER-03** | End-User UX | Background Terminal Task Completion Audio Chime & Alert | **MEDIUM** | ✅ **RESOLVED** | [`src/client/utils/notification.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/utils/notification.ts) |
| **USER-04** | End-User DX | Up/Down Arrow Prompt History Buffer in UI Input Fields | **LOW** | ✅ **RESOLVED** | [`src/client/components/AgentArena.tsx`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/components/AgentArena.tsx) |
| **USER-05** | End-User DX | Right-Click Paste Context Menu for Multi-Line Code Snippets | **LOW** | ✅ **RESOLVED** (wired 2026-08-15) | [`src/client/components/TerminalPane.tsx`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/components/TerminalPane.tsx) |
| **ENH-01** | Developer DX | Terminal Layout Session Persistence (`localStorage` / SQLite) | **HIGH** | ✅ **RESOLVED** | [`src/client/App.tsx`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/App.tsx) |
| **ENH-02** | Developer DX | Terminal Header Quick-Actions Toolbar (Copy, Download Log, Clear, Search) | **HIGH** | ✅ **RESOLVED** (search added 2026-08-15) | [`src/client/components/TerminalPane.tsx`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/components/TerminalPane.tsx) |
| **ENH-03** | Developer DX | Global Command Input Bar & Quick Broadcast Palette (`Cmd+K`) | **HIGH** | ✅ **RESOLVED** | [`src/client/components/CommandPalette.tsx`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/components/CommandPalette.tsx) |
| **ENH-04** | Developer DX | Side-by-Side Interactive Syntax-Highlighted File Diff Viewer | **MEDIUM** | ✅ **RESOLVED** | [`src/client/components/GitDiffModal.tsx`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/components/GitDiffModal.tsx) |
| **ENH-05** | Developer DX | Terminal Customization & Preferences Suite (Font Size 12-24px, Themes) | **MEDIUM** | ✅ **RESOLVED** | [`src/client/components/TerminalSettingsModal.tsx`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/components/TerminalSettingsModal.tsx) |
| **ENH-06** | Developer DX | User-Defined Safety Interceptor Custom Regex Rules | **MEDIUM** | ✅ **RESOLVED** | [`src/server/commandInterceptor.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/server/commandInterceptor.ts) |
| **BIZ-01** | Enterprise | Enterprise Single Sign-On (SSO / SAML / OIDC Integration) | **HIGH** | 🟡 **PARTIAL** — GitHub device + callback SSO shipped. Okta/Azure/SAML not built. | [`src/server/sso.ts`](src/server/sso.ts) |
| **SHIP-01** | Preview | First-run honesty: never label a missing CLI as that agent | **HIGH** | ✅ **RESOLVED** | [`src/server/agentRegistry.ts`](src/server/agentRegistry.ts), [`src/client/App.tsx`](src/client/App.tsx) |
| **SHIP-02** | Preview | Intercept agent/shell exec (`bash -c` / DEBUG trap), not only browser Enter | **HIGH** | ✅ **RESOLVED** (PATH shims + localhost guard; `/bin/rm` still bypasses) | [`src/server/guardBridge.ts`](src/server/guardBridge.ts), [`src/server/guardShims.ts`](src/server/guardShims.ts) |
| **SHIP-03** | Preview | QR pairing without machine token in the URL | **HIGH** | ✅ **RESOLVED** | [`src/server/pairing.ts`](src/server/pairing.ts) |
| **SHIP-04** | Preview | PATH shims for rm/git/npm/kubectl/docker + fail-closed guard | **HIGH** | ✅ **RESOLVED** (`/bin/rm` absolute still bypasses) | [`src/server/guardShims.ts`](src/server/guardShims.ts) |
| **SHIP-05** | Preview | Cookie session; no `__ACT_TOKEN__` in HTML | **HIGH** | ✅ **RESOLVED** | [`src/server/index.ts`](src/server/index.ts), [`src/client/utils/auth.ts`](src/client/utils/auth.ts) |
| **SHIP-06** | Preview | Install: `scripts/install.sh` + Homebrew formula (no signed dmg) | **MEDIUM** | ✅ **RESOLVED** | [`scripts/install.sh`](scripts/install.sh), [`Formula/bigcode.rb`](Formula/bigcode.rb) |
| **SHIP-07** | Preview | SSH / Docker / Kubernetes panes | **HIGH** | ✅ **RESOLVED** (remote host not shim-wrapped) | [`src/server/hostTarget.ts`](src/server/hostTarget.ts) |
| **BIZ-02** | Enterprise | Shared Team Context Pin Library & Snippet Repository | **HIGH** | 🟡 **PARTIAL** — local SQLite pins only, not team-synced. | [`src/server/database.ts`](src/server/database.ts) |
| **BIZ-03** | Enterprise | Executive AI Productivity & ROI Analytics Dashboard | **MEDIUM** | 🟡 **PARTIAL** — UI reads real `/api/logs/stats`. Hours-saved is a heuristic, not measured time. | [`src/client/components/RoiAnalyticsModal.tsx`](src/client/components/RoiAnalyticsModal.tsx) |
| **BIZ-04** | Enterprise | SIEM Compliance Audit Stream Exporter (Datadog / Splunk / S3) | **MEDIUM** | 🟡 **PARTIAL** — redacted local JSONL + `/api/logs`. No Splunk/Datadog/S3 shipper. | [`src/server/logger.ts`](src/server/logger.ts) |

---

## 2. End-User Workflow Gaps (`USER-01` to `USER-05`)

### USER-01: 1-Click Maximize / Zoom Terminal Pane to Fullscreen (HIGH)
- **Developer Scenario:** In a 4-pane split terminal layout, reading a long stack trace or 100-line code block in one quarter-screen pane causes eye strain and scrolling friction.
- **Proposed Solution:** Add a **🔍 Maximize / Zoom** button on the `TerminalPane` header bar. Clicking expands the selected terminal pane to 100% full screen width/height, hiding sibling panes temporarily. Clicking again restores the 4-pane split grid.

---

### USER-02: Active Git Branch Badge & Branch Switcher in Top Bar (MEDIUM)
- **Developer Scenario:** Developers running AI agents across different branches need instant visual confirmation of which git branch the current workspace is on.
- **Proposed Solution:** Fetch active git branch name (`main`, `feature/auth-sso`) via `/api/workspace/files` and display a styled `🌿 branch-name` badge in the top bar of `App.tsx`.

---

### USER-03: Background Terminal Completion Audio Chime & OS Notification (MEDIUM)
- **Developer Scenario:** When issuing a long prompt to an AI agent (`"Refactor database schema and run tests"`) and switching to another window, developers have no notification when the task completes or fails.
- **Proposed Solution:** Send a native OS notification (`new Notification('Agent Task Completed')`) and play a subtle audio chime when a long-running process exits or triggers an autopilot failure alert while the window is unfocused.

---

### USER-04: Up/Down Arrow Prompt History Buffer in UI Input Fields (LOW)
- **Developer Scenario:** Developers re-issuing similar instructions inside `AgentArena.tsx` or `CollaborationLoop.tsx` currently have to re-type or manually copy-paste earlier prompts.
- **Proposed Solution:** Add an in-memory `promptHistory: string[]` array to input fields, allowing `Up Arrow` (`↑`) and `Down Arrow` (`↓`) keys to cycle through previously submitted prompts.

---

### USER-05: Right-Click Multi-Line Clipboard Paste Context Menu (LOW)
- **Developer Scenario:** Copying complex multi-line JSON or code blocks into xterm.js can occasionally strip formatting or drop newline characters in certain browser setups.
- **Proposed Solution:** Add a right-click context menu to `TerminalPane.tsx` featuring an explicit `📋 Paste Code Snippet` menu action that cleanly writes formatted multi-line text into PTY stdin.

---

## 3. Developer DX Enhancements (`ENH-01` to `ENH-06`)

### ENH-01: Terminal Layout Session Persistence
- Store active `panes` layout array in `localStorage` or `act.db` SQLite store so open terminal splits, assigned agent CLIs, and session titles automatically restore upon browser refresh.

### ENH-02: Terminal Header Quick-Actions Toolbar
- Add 1-click icon buttons to `TerminalPane` headers:
  - 📋 **Copy Scrollback:** One-click copy of 500 lines to clipboard.
  - 💾 **Download Log:** Save session output as a `.log` text file.
  - 🧹 **Clear Screen:** Clear terminal buffer (`Ctrl+L`).
  - 🔍 **Search Output:** Inline search bar for xterm.js.

### ENH-03: Global Command Input Bar & Quick Broadcast (`Cmd+K`)
- Add a top/bottom Command Palette bar in `App.tsx` bound to `Cmd+K` / `Ctrl+K`. `Enter` sends prompt to active focused pane; `Shift+Enter` broadcasts to all open terminal panes simultaneously.

### ENH-04: Side-by-Side Interactive File Diff Viewer
- Add a visual diff viewer modal displaying syntax-highlighted additions (`+`) and deletions (`-`) across uncommitted git files.

### ENH-05: Terminal Customization & Preferences Suite
- Add a settings drawer to customize terminal font size (12-24px), cursor styles, and color themes (Dracula, Monokai, Solarized Dark, GitHub Dark).

### ENH-06: User-Defined Safety Interceptor Rules
- Allow developers to add custom forbidden command regex patterns (`npm publish`, `git push --force`) stored in SQLite database.

---

## 4. Enterprise Business Roadmap (`BIZ-01` to `BIZ-06`)

- **BIZ-01 (SSO):** GitHub SSO is live (`GITHUB_CLIENT_ID`). SAML / Okta / Azure AD are not.
- **BIZ-02 (Pins):** Local SQLite only. Not a team cloud library.
- **BIZ-03 (Analytics):** Counts come from audit logs. Do not treat hours-saved as finance-grade.
- **BIZ-04 (Audit):** Local redacted JSONL + Logs UI. No remote SIEM.
- **BIZ-05 (Multi-Tenant Cloud):** Not started.
- **BIZ-06 (Monetization Tiers):** Not started.

---

*Unified Gaps & Enhancements Specification for ACT (Agent Collaboration Terminal).*
