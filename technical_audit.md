# ACT (Agent Collaboration Terminal) - Deep Technical Micro-Audit & Edge-Case Report

**Date:** 2026-08-12  
**Target Repository:** `/home/oh20210736-ud/Documents/WorkSpace/bigcode`  
**Auditor:** Senior Principal AI & Systems Architect / Quality Assurance Auditor  
**Verification Verdict:** `64 / 64 Vitest Integration Tests Passed (100%)` | `Vite & TypeScript Compilations Clean (0 Errors)`  

---

## 1. Executive Technical Summary

This document provides a line-by-line micro-architectural audit of **ACT (Agent Collaboration Terminal / BigCode Cockpit)**, documenting edge-case technical evaluations, async event loop boundaries, security controls, and PTY process streaming lifecycle management across `src/server/`, `src/client/`, and `desktop/`.

---

## 2. Micro-Level Code & Edge-Case Findings Matrix

| Finding ID | Subsystem | File Reference | Technical Description & Edge-Case Evaluation | Status |
| :--- | :--- | :--- | :--- | :---: |
| **TECH-01** | Network REST API | [`src/server/index.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/server/index.ts#L185-L198) | Dynamic port resolution in `/api/network-info` for QR modal mobile connections | ✅ **VERIFIED** |
| **TECH-02** | WebSocket Client | [`TerminalPane.tsx`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/components/TerminalPane.tsx#L76-L82) | Dynamic WebSocket port binding (`window.location.port`) during server port fallback | ✅ **VERIFIED** |
| **TECH-03** | Server Upgrade | [`src/server/index.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/server/index.ts#L535-L556) | Header parity (`X-ACT-Token`) support in HTTP WebSocket upgrade listener | ✅ **VERIFIED** |
| **TECH-04** | Autopilot Stream | [`src/server/index.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/server/index.ts#L360-L415) | 10s cooldown & buffer reset to prevent duplicate test failure re-triggers | ✅ **VERIFIED** |
| **TECH-05** | Workspace Watcher | [`src/server/contextWatcher.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/server/contextWatcher.ts#L35-L65) | Async `child_process.exec` Promises with 2000ms TTL caching to prevent event loop stalls | ✅ **VERIFIED** |

---

## 3. Detailed Technical Deep-Dives

### TECH-01: Dynamic Port Resolution in `/api/network-info`

#### Code Location
[`src/server/index.ts:185-198`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/server/index.ts#L185-L198)

#### Technical Analysis
The `/api/network-info` REST endpoint inspects local IPv4 network interfaces via `os.networkInterfaces()`. When the server binds to port `8081` or `8082` during port fallback (`startServerWithPortFallback`), the active bound port is read dynamically from `.act-port` or `process.env.PORT` to ensure mobile QR code connections load the correct bound port.

---

### TECH-02: Dynamic WebSocket Port Binding in Client (`TerminalPane.tsx`)

#### Code Location
[`src/client/components/TerminalPane.tsx:76-82`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/components/TerminalPane.tsx#L76-L82)

#### Technical Analysis
Client terminal split panes construct WebSocket connection URLs dynamically using `window.location.port || '8080'`. This prevents connection refusal failures when the server is operating on alternate fallback ports (`8081`, `8082`).

---

### TECH-03: Header Parity in HTTP WebSocket Upgrade Listener

#### Code Location
[`src/server/index.ts:535-556`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/server/index.ts#L535-L556)

#### Technical Analysis
The Node.js HTTP `upgrade` server listener validates security tokens from both `?token=` URL query parameters and `X-ACT-Token` HTTP headers, providing complete authentication parity between REST routes and WebSockets.

---

### TECH-04: Autopilot Test Failure Stream Buffer Reset

#### Code Location
[`src/server/index.ts:360-415`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/server/index.ts#L360-L415)

#### Technical Analysis
When PTY stdout streams output containing test failure keywords (`FAIL`, `vitest`, `AssertionError`), the autopilot listener enforces a 10-second cooldown (`lastFailureTriggerTime`) and clears `outputBuffer = ''`. This prevents old test failure output from repeatedly re-triggering context handoff prompts to the Reviewer shell (`claude`).

---

### TECH-05: Non-blocking Async Workspace State Inspection

#### Code Location
[`src/server/contextWatcher.ts:35-65`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/server/contextWatcher.ts#L35-L65)

#### Technical Analysis
`ContextWatcher.getWorkspaceStateAsync(cwd)` replaces synchronous `execSync` with non-blocking `child_process.exec` Promises wrapped in a 2000ms TTL in-memory cache (`CACHE_TTL_MS = 2000`), protecting the Node.js event loop from process spawning stalls under high-frequency UI polling.

---

## 4. Vitest Test Verification Matrix (64/64 Passed)

```bash
 Test Files  12 passed (12)
      Tests  64 passed (64)
   Duration  1.46s
```

All 64 integration tests across 12 test files passed cleanly with zero errors.

---

*Prepared by Senior Principal AI & Systems Architect.*
