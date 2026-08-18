# Agent Collaboration Terminal (ACT) - Next Steps & Action Plan

This document outlines the prioritized execution roadmap to transition ACT from its current prototype state into an enterprise-ready, production-grade agent collaboration environment.

---

## Roadmap Overview

```
+-----------------------------------------------------------------------------------+
| SPRINT 1: Critical Security & Infrastructure Hardening (Immediate)                |
| - Line-buffered Command Interceptor (Fix GAP-01)                                |
| - WebSocket Token Auth & Security Gateway (Fix GAP-02)                           |
| - Production Static File Serving in Hono (Fix GAP-03)                            |
+-----------------------------------------------------------------------------------+
                                         |
                                         v
+-----------------------------------------------------------------------------------+
| SPRINT 2: Data Pipeline Realization & Dynamic UI (Short-Term)                     |
| - Real PTY Scrollback & Context Handoff Pipeline (Fix GAP-04)                     |
| - Automated Multi-Agent Autopilot Loop (Fix GAP-05)                              |
| - Dynamic Terminal Splitting & Agent CLI Swapping (Fix GAP-06)                   |
| - SQLite Persistence for Context Pins & Timeline Events (Fix GAP-07, GAP-08)     |
+-----------------------------------------------------------------------------------+
                                         |
                                         v
+-----------------------------------------------------------------------------------+
| SPRINT 3: Visual Superpowers & Feature Completion (Medium-Term)                   |
| - Agent Arena (A/B Test Mode) Implementation (Fix GAP-09)                       |
| - Secondary Screen QR Code & Mobile Dashboard (Fix GAP-10)                        |
| - Interactive File Touch Relationship Map (Fix GAP-11)                            |
| - "Showreel" Action Recorder & PR Walkthrough Generator (Fix GAP-12)              |
+-----------------------------------------------------------------------------------+
                                         |
                                         v
+-----------------------------------------------------------------------------------+
| SPRINT 4: Performance Optimization & Testing (Long-Term)                          |
| - Non-blocking Async Git Context Extractor (Fix GAP-13)                          |
| - Full E2E Vitest Test Suite & React Component Testing (Fix GAP-14)              |
| - Single-Executable Distribution & Installer Polish                               |
+-----------------------------------------------------------------------------------+
```

---

## Phase 1: Critical Security & Core Infrastructure (Sprint 1 - Immediate)

> **Objective:** Secure shell access, fix dangerous command interception, and ensure `npm start` serves the full web interface.

- [x] **Task 1.1: Implement Server-Side Stdin Line Buffering (GAP-01)** — *Completed & Verified*
  - Updated [`src/server/index.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/server/index.ts) WebSocket input handler to stream interactive characters to PTY and evaluate `CommandInterceptor.isDangerous()` on Enter (`\r`).
  - Added clean authorization execution (`\r`) and denial cancellation (`\x03` Ctrl+C).
  - Updated `tests/interceptor.test.ts` to test streaming, line interception, and Ctrl+C cancellation on deny.

- [x] **Task 1.2: Implement WebSocket Authentication & Token Protection (GAP-02)** — *Completed & Verified*
  - Generated secure 32-character hex token on server launch using `crypto.randomBytes(16).toString('hex')` and saved to `.act-token`.
  - Required valid `token` query/header parameter in WebSocket upgrade requests and `/api/*` REST routes.
  - Added HTML token injection `<script>window.__ACT_TOKEN__ = "...";</script>` in server root response so React client (`TerminalPane.tsx`) authenticates seamlessly.

- [x] **Task 1.3: Enable Production Static File Serving in Hono Backend (GAP-03)** — *Completed & Verified*
  - Configured `serveStatic` middleware in `src/server/index.ts` pointing to `dist/client/`.
  - Verified that `install.sh` followed by `npm start` launches a fully working browser terminal on `http://localhost:8080`.

---

## Phase 2: Data Pipeline Realization & Dynamic UI (Sprint 2 - Short-Term)

> **Objective:** Replace mocked data placeholders with live PTY buffers, real workspace inspection, persistent storage, and dynamic UI pane management.

- [x] **Task 2.1: Real PTY Scrollback & Context Handoff (GAP-04)** — *Completed & Verified*
  - Added 500-line scrollback buffer ring to `PtySession` in [`ptyManager.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/server/ptyManager.ts).
  - Updated POST `/api/handoff` in `src/server/index.ts` to fetch actual PTY scrollback, live git diffs, and workspace errors, injecting them cleanly into target PTY stdin.

- [x] **Task 2.2: Live Multi-Agent Autopilot Loop (GAP-05)** — *Completed & Verified*
  - Added backend PTY output stream listener to scan output streams for test command failures (`FAIL`, `Tests failed`, `vitest`, `npm ERR!`).
  - Automated context extraction and piping to Reviewer shell (`claude`) upon failure detection, returning reviewer suggestions to Coder shell. Added session fallback resolver for agent names.

- [x] **Task 2.3: Dynamic Terminal Splitting & Agent Selection (GAP-06)** — *Completed & Verified*
  - Updated [`App.tsx`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/App.tsx) state to support dynamic pane addition (`+ Split AGY`, `+ Split Claude`, `+`) and removal (`✕ Close`).
  - Added Agent CLI selection dropdown in [`TerminalPane.tsx`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/components/TerminalPane.tsx) (`agy`, `claude`, `codex`, `bash`).

- [x] **Task 2.4: SQLite Persistence for Pins & Automatic Timeline Logging (GAP-07, GAP-08)** — *Completed & Verified*
  - Added `pins` table schema to [`database.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/server/database.ts) and built `/api/pins` REST endpoints (GET, POST, DELETE) integrated into `ContextPins.tsx`.
  - Added automatic shell command execution logging into `timeline_events` upon Enter (`\r`) in `src/server/index.ts` to drive `TimeTravelScrubber.tsx`.

---

## Phase 3: Visual Superpowers & Missing Modules (Sprint 3 - Medium-Term)

> **Objective:** Deliver remaining specification features (F5, F7, F8, F9).

- [x] **Task 3.1: Build Agent Arena (A/B Test Mode) (GAP-09)** — *Completed & Verified*
  - Built [`AgentArena.tsx`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/components/AgentArena.tsx) component to broadcast single prompt payload concurrently to selected competitor agent sessions.
  - Displayed side-by-side agent execution panels, timers, and 1-click winner selection logging `ARENA_WINNER` to timeline.

- [x] **Task 3.2: Secondary Screen & QR Code Interface (GAP-10)** — *Completed & Verified*
  - Added QR code generator modal in [`QrModal.tsx`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/components/QrModal.tsx) using `qrcode` npm package.
  - Built `/api/network-info` REST endpoint returning local IPv4 network address and authentication token for mobile console sync.

- [x] **Task 3.3: Interactive Relationship Map (GAP-11)** — *Completed & Verified*
  - Built [`RelationshipMap.tsx`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/components/RelationshipMap.tsx) tree visualizer component.
  - Built `/api/workspace/files` REST endpoint retrieving live `git status` and `git diff` file modification heatmaps.

- [x] **Task 3.4: "Showreel" Action Recorder (GAP-12)** — *Completed & Verified*
  - Built [`ShowreelRecorder.tsx`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/components/ShowreelRecorder.tsx) session action recorder modal.
  - Captured time-stamped interaction frames and enabled downloadable Markdown PR walkthrough generation (`PR_Walkthrough_*.md`).

---

## Phase 4: Performance & Enterprise Hardening (Sprint 4 - Long-Term)

- [x] **Task 4.1: Non-blocking Async Git & Context Extractor (GAP-13)** — *Completed & Verified*
  - Refactored [`contextWatcher.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/server/contextWatcher.ts) from `execSync` to non-blocking asynchronous `exec` Promises with 2-second in-memory result caching.

- [x] **Task 4.2: Comprehensive E2E and UI Test Suite (GAP-14)** — *Completed & Verified*
  - Added [`tests/api.test.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/tests/api.test.ts) and [`tests/auth.test.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/tests/auth.test.ts) testing all REST API endpoints, token authentication, WebSocket authorization, and failure states (`64/64 vitest tests passing`).

---

## Summary Checklist for Next Developer Session

1. Run `npm test` to verify baseline functionality.
2. Execute **Phase 1** tasks to resolve Critical security risks and static asset routing.
3. Verify fixes by executing `./scripts/build.sh` and running `npm start`.
