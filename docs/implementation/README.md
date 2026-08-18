# BigCode — Master Desktop Implementation Guide

This directory contains the detailed, step-by-step implementation specifications for transforming BigCode into **The AI-Powered SuperPuTTY Desktop Cockpit**.

---

## 🗺️ Implementation Phase Map

| Phase Document | Focus Area | Key Deliverables |
| :--- | :--- | :--- |
| **[Phase 1: Desktop Packaging](phase1_desktop_packaging.md)** | Electron Desktop Wrapper & Build Pipeline | Electron main process (`electron/main.ts`), cross-platform installers (`.dmg`, `.AppImage`, `.deb`, `.exe`), system tray icon, global hotkey (`Cmd+Shift+B`). |
| **[Phase 2: Session Vault & Auto-Discovery](phase2_session_vault.md)** | Hierarchical Host Vault (`sessions/`) | Session profiles (`sessions/*/*.json`), auto-discovery engine parsing `~/.ssh/config`, `~/.kube/config`, Docker sockets, and `$PATH` AI binaries. |
| **[Phase 3: SuperPuTTY UI & Controls](phase3_superputty_ui.md)** | Desktop Interface Components | Hierarchical Session Tree Sidebar, Quick Connect Bar (`ssh://`, `docker://`), Multi-Session Command Broadcast Bar, and Tabbed/Tiled Docking Workspace. |
| **[Phase 4: Multi-Host PTY Adapters](phase4_multi_host_pty.md)** | Remote PTY Spawner Engine (`ptyManager.ts`) | Spawner process adapters for Native Local PTY, Interactive SSH (`ssh -t`), Docker Exec (`docker exec`), and Kubernetes Exec (`kubectl exec`) with 5-minute detachment buffer recovery. |
| **[Phase 5: AI Autopilot & Production Shield](phase5_ai_autopilot_safety.md)** | AI Handoff Bus & Safety Guardrails | Real-time cross-session failure log scanner, `/api/handoff` remote log piping into AI Reviewer tabs, and Production Shield Mode enforcing strict modal approval for `PROD` target sessions. |

---

## 🎯 Architecture Standards & Rules

1. **No Breaking Changes to Existing Test Suite**: All existing 64 Vitest unit/integration tests must pass cleanly at every phase.
2. **Zero Hardcoded Paths**: SSH key paths, home directory locations, and `$PATH` resolution must dynamically query the user's host OS (`os.homedir()`, `process.env.PATH`).
3. **High Security Default**: Sessions tagged as `PROD` automatically enable **Production Shield Mode**, preventing un-intercepted destructive shell execution.
