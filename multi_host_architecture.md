# BigCode — Multi-Terminal & Multi-Host AI Cockpit Architecture Documentation

---

## 🎯 Executive Overview & Product Vision

**BigCode** is an enterprise-grade multi-agent orchestration cockpit designed for next-generation software engineering.

While traditional terminals (Warp, iTerm2, Termius) treat AI as simple autocomplete popups and operate in isolated local windows, BigCode provides a **synchronized multi-terminal and multi-host cockpit**. Developers can connect split-terminal panes to **Local Shells**, **SSH Remote Servers**, **Docker Containers**, or **Kubernetes Pods**—all while maintaining real-time AI Agent assistance (`antigravity`, `claude`, `grok`, `kimi`), cross-host autopilot context handoffs, and remote safety guardrails.

---

## 📐 System Architecture Blueprint

```
                                    BIGCODE MULTI-HOST COCKPIT
                                               │
               ┌───────────────────────────────┼───────────────────────────────┐
               ▼                               ▼                               ▼
      ┌─────────────────┐             ┌─────────────────┐             ┌─────────────────┐
      │  LOCAL SHELL /  │             │   REMOTE SSH    │             │ DOCKER / KUBECTL│
      │  LOCAL AI CLI   │             │  HOST ADAPTER   │             │   CONTAINERS    │
      └────────┬────────┘             └────────┬────────┘             └────────┬────────┘
               │                               │                               │
               │ pty.spawn(cmd)                │ ssh -t user@host              │ docker/kubectl exec
               ▼                               ▼                               ▼
      ┌─────────────────────────────────────────────────────────────────────────────────┐
      │                                PTY MANAGER ENGINE                               │
      │  • 500-Line Scrollback Ring Buffer      • 60 FPS WebSocket Output Throttler    │
      │  • Real-Time Failure Stream Scanner     • Session Detachment & Reattachment     │
      └────────────────────────────────────────┬────────────────────────────────────────┘
                                               │
                                               ▼
      ┌─────────────────────────────────────────────────────────────────────────────────┐
      │                      CROSS-HOST AI AUTOPILOT & HANDOFF BUS                      │
      │  Pipes Remote Error Logs (SSH/K8s) + Local Diffs ➔ Local Reviewer AI Agent    │
      └────────────────────────────────────────┬────────────────────────────────────────┘
                                               │
                                               ▼
      ┌─────────────────────────────────────────────────────────────────────────────────┐
      │                   ENTERPRISE SAFETY INTERCEPTOR & POLICY SHIELD                 │
      │  Strict Guardrails on PROD Hosts: Blocks rm -rf, kubectl delete, drop database │
      └─────────────────────────────────────────────────────────────────────────────────┘
```

---

## 📂 1. Directory-Based Host Registry (`hosts/`)

Every connection target in BigCode is defined inside a dedicated directory under `hosts/`, following the same modular structure used for `agents/` and `personas/`:

```
hosts/
├── local/
│   └── host.json            <-- Local host machine (default)
├── staging_ssh/
│   └── host.json            <-- Remote SSH target (e.g. staging-api.internal)
├── redis_docker/
│   └── host.json            <-- Docker container target
└── prod_k8s/
    └── host.json            <-- Kubernetes cluster pod target
```

### Host Metadata Specification (`host.json`)

```json
{
  "id": "staging_ssh",
  "displayName": "Staging API Server",
  "type": "ssh",
  "host": "staging.domain.com",
  "user": "ubuntu",
  "port": 22,
  "keyPath": "~/.ssh/id_rsa",
  "environment": "STAGING",
  "badgeColor": "#f59e0b",
  "icon": "🌐",
  "enabled": true
}
```

### Supported Host Types (`type`)

| Host Type | Target Platform | Connection Adapter | Example Use Case |
| :--- | :--- | :--- | :--- |
| **`local`** | Local Machine | `pty.spawn(command, args)` | Local development & AI coding |
| **`ssh`** | Remote Server / Cloud VM | `pty.spawn("ssh", ["-t", user@host])` | Staging/Prod cloud server debugging |
| **`docker`** | Docker Container | `pty.spawn("docker", ["exec", "-it", container])` | Microservices container inspection |
| **`k8s`** | Kubernetes Pod | `pty.spawn("kubectl", ["exec", "-it", pod])` | Cluster pod log analysis & shell exec |

---

## ⚡ 2. Multi-Host PTY Spawner Engine (`ptyManager.ts`)

The PTY Manager handles process spawning and terminal stream multiplexing across all host adapters:

1. **Local Host Spawning**: Spawns local shells or AI CLI binaries (`agy`, `grok`, `claude`, `kimi`).
2. **SSH Remote Spawning**: Opens an interactive SSH session with ANSI PTY window sizing (`cols`, `rows`) passed directly to the remote shell.
3. **Docker Container Exec**: Attaches directly to running Docker container shells (`/bin/bash` or `/bin/sh`).
4. **Kubernetes Exec**: Establishes interactive `kubectl exec` streams into active cluster pods.
5. **Connection Recovery**: If a remote connection drops, PTY Manager holds the buffer state for 5 minutes (`detachSession`) and automatically attempts re-attachment (`reattachSession`).

---

## 🎭 3. Visual Multi-Host Cockpit UI

Each terminal split pane in BigCode renders header badges indicating its host connection target:

- 🔵 `[LOCAL HOST]` — Native local terminal.
- 🟡 `[SSH: staging-api]` — Remote staging server.
- 🔴 `[PROD SSH: prod-db-01]` — **Production Target** (triggers red visual border glow and elevated safety mode).
- 🟣 `[DOCKER: redis-cache]` — Microservice container shell.
- 🟢 `[K8S: api-gateway-pod]` — Active Kubernetes pod shell.

---

## 🔄 4. Cross-Host AI Autopilot & Context Handoff Protocol

BigCode’s **Context Handoff Bus** operates seamlessly across host boundaries:

```
[ Local Pane 1: Antigravity Coder ] ➔ Local Git Code Modification
               │
               ▼
[ Remote Pane 2: SSH Staging Server ] ➔ Execution Failure / Exception Log
               │
               ▼ (Automated Autopilot Trigger)
[ Local Pane 3: Claude Reviewer ] ➔ Receives Remote Log + Local Git Diff ➔ Generates Fix
```

1. **Failure Scanner**: Scans output streams of remote SSH and Kubernetes panes for runtime errors (`FAIL`, `Exception`, `Error 500`).
2. **Context Aggregator**: Combines uncommitted local git diffs with remote server stack traces.
3. **Automated Handoff (`POST /api/handoff`)**: Pipes the compiled cross-host context into the target AI Reviewer session.

---

## 🛡️ 5. Remote Safety Interceptor & Production Shield

The `CommandInterceptor` checks target host environment metadata before allowing command execution:

```
                          COMMAND TYPED BY USER OR AGENT
                                        │
                                        ▼
                      Host Environment = "PROD"?
                                      │
                     ┌────────────────┴────────────────┐
                     YES                               NO
                     ▼                                 ▼
      High-Security Guardrail Active        Standard Warnings Only
     Interceptors Block Destructive Syntax        Executes Stream Directly
     (rm -rf, kubectl delete, drop)
                     │
                     ▼
       User Prompted for Explicit Dual-Confirmation
```

- **`LOCAL` / `STAGING`**: Standard safety warnings for destructive shell syntax.
- **`PROD` Hosts**: Enforces **Production Shield Mode**. Automatically intercepts destructive syntax (`rm`, `kill`, `systemctl stop`, `kubectl delete`, `drop database`, `truncate table`) requiring explicit human authorization modal confirmation before sending input bytes to the remote PTY.

---

## 📊 6. Multi-Host Command Broadcasting

Developers can use the **Multi-Host Broadcast Action Bar** to send a single command across multiple host split panes simultaneously:

- **Cluster Diagnostics**: Broadcast `uptime`, `df -h`, or `free -m` to 5 remote SSH servers at once.
- **Container Health Check**: Broadcast `docker ps` across local and staging environments.
- **Side-by-Side Comparison**: Output streams update concurrently in respective terminal split panes.

---

## 🗺️ 7. Implementation Roadmap

### Phase 1: Host Directory Registry (`hosts/`)
- Implement `src/server/hostRegistry.ts` scanning `hosts/*/host.json`.
- Expose `GET /api/hosts` REST API endpoint.

### Phase 2: Multi-Host Spawner Engine (`ptyManager.ts`)
- Extend `PtyManager.createSession(agentId, hostId)` with SSH, Docker, and K8s process adapters.

### Phase 3: Cockpit UI Integration
- Add host target selector dropdowns and status badges to `TerminalPane.tsx`.
- Implement `PROD` visual glow styling in `src/client/index.css`.

### Phase 4: Cross-Host Handoff & Safety Shield
- Update `/api/handoff` payload to include `sourceHostId` and `targetHostId`.
- Update `CommandInterceptor` with host environment security policies.
