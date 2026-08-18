# ACT (Agent Collaboration Terminal) - Multi-Perspective Gap Analysis

**Product Target:** ACT (Agent Collaboration Terminal / BigCode Cockpit)  
**Auditor Perspectives:** End User (Developer), Business Owner (CTO / Founder), Competitor (Warp, Cursor, Zed)  
**Date:** 2026-08-12  

---

## 1. Executive Summary & Review Scope

This document provides a grounded, multi-perspective gap analysis of **ACT (Agent Collaboration Terminal)**, evaluating the platform across three distinct operational lenses based on the actual codebase (`src/server/`, `src/client/`, `desktop/`).

```
+-----------------------------------------------------------------------------------+
| THREE-PERSPECTIVE AUDIT FRAMEWORK                                                 |
+-----------------------------------------------------------------------------------+
| 1. END USER (Developer)     | Friction, UX gaps, terminal ergonomics, workflow |
| 2. BUSINESS OWNER (CTO)     | ROI, enterprise security, compliance, scalability|
| 3. COMPETITOR (Warp/Cursor) | Market gaps, LSP integration, performance, diffs |
+-----------------------------------------------------------------------------------+
```

---

## 2. Comprehensive Multi-Perspective Gap Matrix

| Gap ID | Perspective | Category | Gap Description & Code Impact | Priority |
| :--- | :--- | :--- | :--- | :---: |
| **GAP-EU01** | **End User** | Terminal UX | Absence of 1-click terminal pane maximize / zoom in split grid ([`TerminalPane.tsx`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/components/TerminalPane.tsx)) | **HIGH** |
| **GAP-EU02** | **End User** | Workspace UX | Missing active Git branch badge (`main`) in top bar ([`App.tsx`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/App.tsx)) | **MEDIUM** |
| **GAP-EU03** | **End User** | Reliability | Hardcoded `:8080` WebSocket port in `TerminalPane.tsx` line 78 breaks on port fallback | **HIGH** |
| **GAP-EU04** | **End User** | Notifications | Absence of audio chime or OS alert when long background AI agent tasks exit | **MEDIUM** |
| **GAP-EU05** | **End User** | Persistence | Layout pane arrangement resets on browser refresh (lacks `localStorage` restore) | **HIGH** |
| **GAP-BO01** | **Business Owner** | Scalability | Single-developer local machine deployment model (`localhost:8080`) lacking team pair programming | **HIGH** |
| **GAP-BO02** | **Business Owner** | Security | Reliance on local `.act-token` file instead of Enterprise SSO/SAML (Okta, Azure AD) | **HIGH** |
| **GAP-BO03** | **Business Owner** | Compliance | Missing SIEM audit log stream export (Datadog, Splunk, S3) for SOC2 compliance | **MEDIUM** |
| **GAP-BO04** | **Business Owner** | Analytics | Absence of executive ROI dashboard measuring developer velocity & token cost savings | **MEDIUM** |
| **GAP-BO05** | **Business Owner** | Commercial | Single-tier MIT open-source setup lacking commercial Pro/Enterprise licensing tier | **MEDIUM** |
| **GAP-CP01** | **Competitor** | Diff Editing | Lacks visual side-by-side syntax-highlighted code diff editor modal (vs. Cursor / VS Code) | **HIGH** |
| **GAP-CP02** | **Competitor** | Rendering | Web-based xterm.js Canvas rendering vs. GPU-accelerated native Rust rendering (vs. Warp) | **MEDIUM** |
| **GAP-CP03** | **Competitor** | Intelligence | Lacks native LSP (Language Server Protocol) symbol indexing bridge for agent context | **HIGH** |
| **GAP-CP04** | **Competitor** | Terminal UX | Lacks Warp-style AI command block selection, output filtering, and block bookmarking | **MEDIUM** |

---

## 3. Grounded Perspective Deep-Dives

### Perspective 1: End User (Software Engineer / Pair Programmer)

#### Current Code Grounding
The developer interacts with xterm.js terminal split panes in [`TerminalPane.tsx`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/components/TerminalPane.tsx), issue commands to local CLI processes (`node-pty`), pin logs in [`ContextPins.tsx`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/components/ContextPins.tsx), and benchmark prompts in [`AgentArena.tsx`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/components/AgentArena.tsx).

#### Key Gaps Identified
1. **Screen Real Estate Friction (`GAP-EU01`)**: In a 4-pane grid, reading a 100-line error trace in one quarter-screen pane causes eye strain. There is no 1-click **🔍 Maximize / Zoom** button to temporarily expand a pane to full screen.
2. **Hardcoded WebSocket Port Risk (`GAP-EU03`)**: In `TerminalPane.tsx` line 78, `wsUrl` hardcodes `ws://${host}:8080/ws`. If port 8080 is in use, server fallback binds to 8081 (`startServerWithPortFallback` in `src/server/index.ts`), causing WebSockets to fail with connection refused.
3. **Volatile Layout State (`GAP-EU05`)**: Refreshing the browser resets the open pane layout back to default 2 panes (`pane-1`, `pane-2`), forcing the developer to re-add split panes and re-assign agent CLIs.

---

### Perspective 2: Business Owner (CTO / VP of Engineering / Founder)

#### Current Code Grounding
The backend server ([`src/server/index.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/server/index.ts)) generates a single random `.act-token` saved on disk and enforces IP rate limiting. SQLite database ([`src/server/database.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/server/database.ts)) logs `timeline_events` locally.

#### Key Gaps Identified
1. **Single-User Isolation (`GAP-BO01`)**: The application is built for single-developer local execution. There is no multi-tenant proxy layer allowing senior engineers to pair-program remotely or join a junior engineer's live AI agent session.
2. **Enterprise Identity & Access Management (`GAP-BO02`)**: Lacks integration with corporate identity providers (Okta, Azure Active Directory, GitHub Org OIDC) required by Enterprise Security teams.
3. **Compliance & Audit Stream Omission (`GAP-BO03`)**: `timeline_events` reside inside local `act.db` SQLite files. Enterprise SOC2 Type II compliance requires streaming AI command execution logs to centralized SIEM platforms (Datadog, Splunk, AWS S3).
4. **Monetization Engine Absence (`GAP-BO05`)**: Lacks software license enforcement, feature gating, or cloud subscription billing.

---

### Perspective 3: Competitor (Warp, Cursor, Zed, Supermaven)

#### Current Code Grounding
ACT combines web-based `xterm.js` terminals with custom React overlays (`AgentArena.tsx`, `RelationshipMap.tsx`, `ShowreelRecorder.tsx`).

#### Key Gaps Identified
1. **Vs. Cursor & VS Code (`GAP-CP01`, `GAP-CP03`)**: Cursor provides inline syntax-highlighted side-by-side file diffs and deep Language Server Protocol (LSP) symbol indexing. ACT relies on text git diffs and terminal scrollback snippets without native LSP code symbol graphs.
2. **Vs. Warp Terminal (`GAP-CP02`, `GAP-CP04`)**: Warp uses native Rust rendering with Metal/Vulkan GPU acceleration and structured command block selection. ACT uses web Canvas rendering inside xterm.js without individual command block boundaries.

---

*Multi-Perspective Gap Analysis for ACT Platform.*
