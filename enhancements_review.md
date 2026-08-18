# ACT (Agent Collaboration Terminal) - Multi-Perspective Enhancements & Strategic Roadmap

**Product Target:** ACT (Agent Collaboration Terminal / BigCode Cockpit)  
**Auditor Perspectives:** End User (Developer), Business Owner (CTO / Founder), Competitor (Warp, Cursor, Zed)  
**Date:** 2026-08-12  

---

## 1. Executive Summary & Strategic Scope

This document provides a grounded, multi-perspective enhancement guide for **ACT (Agent Collaboration Terminal)**, outlining strategic opportunities and technical feature implementations across three key operational lenses.

```
+-----------------------------------------------------------------------------------+
| THREE-PERSPECTIVE ENHANCEMENT FRAMEWORK                                           |
+-----------------------------------------------------------------------------------+
| 1. END USER (Developer)     | Productivity toolbars, session persistence, zoom  |
| 2. BUSINESS OWNER (CTO)     | Enterprise SSO, team pin libraries, SIEM exports  |
| 3. COMPETITOR (Warp/Cursor) | Monaco diff editor, LSP symbol indexing, AI blocks |
+-----------------------------------------------------------------------------------+
```

---

## 2. Comprehensive Multi-Perspective Enhancement Matrix

| Enhancement ID | Perspective | Category | Feature Description & Architectural Impact | Target Value |
| :--- | :--- | :--- | :--- | :---: |
| **ENH-EU01** | **End User** | Terminal Ergonomics | Terminal Pane Action Toolbar (1-click Copy, Download `.log`, Clear `Ctrl+L`, Inline Search) | **HIGH** |
| **ENH-EU02** | **End User** | UX Productivity | Global Command Bar & Quick Broadcast Palette (`Cmd+K` / `Ctrl+K`) in [`App.tsx`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/App.tsx) | **HIGH** |
| **ENH-EU03** | **End User** | Personalization | Terminal Customization Suite (Font size 12-24px, Dracula/Solarized themes, ligatures) | **MEDIUM** |
| **ENH-EU04** | **End User** | Security DX | User-Defined Safety Interceptor Rules stored in SQLite (`commandInterceptor.ts`) | **MEDIUM** |
| **ENH-EU05** | **End User** | Persistence | Automatic Layout & Active Agent Session Restore via `localStorage` / SQLite | **HIGH** |
| **ENH-BO01** | **Business Owner** | Identity | Enterprise Single Sign-On (Okta, Azure AD, GitHub Org OIDC) authentication middleware | **HIGH** |
| **ENH-BO02** | **Business Owner** | Collaboration | Cloud-Synchronized Team Context Pin Library & Shared Knowledge Repository | **HIGH** |
| **ENH-BO03** | **Business Owner** | Executive ROI | Executive AI Productivity Analytics Dashboard tracking developer velocity & model win rates | **MEDIUM** |
| **ENH-BO04** | **Business Owner** | Security / SIEM | Automated SIEM Compliance Audit Stream Exporter (Datadog, Splunk, AWS S3) | **MEDIUM** |
| **ENH-BO05** | **Business Owner** | Monetization | Tiered Licensing Packaging: Community (Free), Pro ($19/mo), Enterprise ($49/mo) | **HIGH** |
| **ENH-CP01** | **Competitor** | Code Editing | Integrated Side-by-Side Syntax-Highlighted Code & Diff Editor Modal (`Monaco Editor`) | **HIGH** |
| **ENH-CP02** | **Competitor** | Context Engine | Native LSP (Language Server Protocol) Symbol Indexing Bridge for AI agent context | **HIGH** |
| **ENH-CP03** | **Competitor** | Terminal UX | Warp-Style Structured AI Command Block Selection & Output Filtering | **MEDIUM** |
| **ENH-CP04** | **Competitor** | Extensibility | Plugin Architecture & Extension API for third-party CLI agents (`agy`, `claude`, `codex`) | **MEDIUM** |

---

## 3. Grounded Perspective Deep-Dives & Technical Specifications

### Perspective 1: End User (Developer Ergonomics & Productivity)

#### Current Code Grounding
React client components in [`src/client/components/`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/components) provide basic header controls and modal overlays.

#### Key Enhancements
1. **Terminal Pane Action Toolbar (`ENH-EU01`)**:
   - Add a quick action button bar on each `TerminalPane`:
     - 📋 **Copy Scrollback:** `navigator.clipboard.writeText(term.getSelection() || ptyScrollback)`.
     - 💾 **Download Log:** Save session output as a `.log` text file.
     - 🧹 **Clear Screen:** Clear terminal buffer (`term.clear()`) and send `\x0c` (`Ctrl+L`).
     - 🔍 **Search Output:** Inline xterm search bar using `xterm-addon-search`.
2. **Global Command Input Bar (`ENH-EU02`)**:
   - Add a top/bottom Command Palette bar in `App.tsx` bound to `Cmd+K` / `Ctrl+K`.
   - `Enter` -> sends prompt to currently focused terminal pane.
   - `Shift+Enter` -> broadcasts prompt to all open panes concurrently.

---

### Perspective 2: Business Owner (Enterprise Adoption & ROI)

#### Current Code Grounding
The server ([`src/server/index.ts`](file:///home/oh20210736-ud/Documents/WorkSpace/bigcode/src/server/index.ts)) runs on Hono Node.js with SQLite (`act.db`).

#### Key Enhancements
1. **Enterprise SSO & Identity Access (`ENH-BO01`)**:
   - Add OAuth2 / OIDC middleware for Okta, Azure AD, and GitHub Enterprise SAML, enabling centralized IT access control.
2. **Shared Team Context Pin Library (`ENH-BO02`)**:
   - Extend SQLite pins into a cloud-synchronized corporate knowledge base indexed for cross-team search.
3. **Executive AI Productivity Analytics (`ENH-BO03`)**:
   - Build a management dashboard tracking developer speedup, AI model win rates (comparing `claude`, `codex`, `gemini`, `agy`), and prompt token cost optimization.
4. **Commercial Tiering (`ENH-BO05`)**:
   - Package ACT into Community (Free), Pro ($19/user/month), and Enterprise ($49/user/month) tiers.

---

### Perspective 3: Competitor (Warp, Cursor, Zed Market Advantage)

#### Current Code Grounding
ACT uses `xterm.js` terminals paired with React overlays.

#### Key Enhancements
1. **Side-by-Side Monaco Diff Editor (`ENH-CP01`)**:
   - Integrate Microsoft Monaco Editor inside a `DiffViewerModal.tsx` to provide visual syntax-highlighted side-by-side code diff editing (matching Cursor IDE).
2. **Language Server Protocol (LSP) Indexing (`ENH-CP02`)**:
   - Connect an LSP bridge extracting code symbols, definition graphs, and type definitions directly into the agent context pipeline (`ContextWatcher.ts`).
3. **Structured AI Command Blocks (`ENH-CP03`)**:
   - Divide xterm.js stdout into discrete selectable blocks (matching Warp Terminal), enabling 1-click block copying, AI summary generation, and output filtering.

---

*Multi-Perspective Enhancement Specification & Strategic Roadmap for ACT Platform.*
