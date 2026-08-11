# ACT (Agent Collaboration Terminal) - Architecture Specification

This document details the system design, communication protocols, and feature implementation mechanics for the **Agent Collaboration Terminal (ACT)**.

---

## 1. System Topology & Data Flow

```text
+-----------------------------------------------------------------------------+
|                                  CLIENT (React)                             |
|                                                                             |
|  +--------------------+  +-------------------+  +-------------------------+ |
|  |  Terminal Splitting|  | Global Pin Drawer |  | Time-Travel Scrubber    | |
|  |    (xterm.js)      |  |   (Context UI)    |  | (SVG Scrollbar / range) | |
|  +---------+----------+  +---------+---------+  +------------+------------+ |
+------------|-----------------------|-------------------------|--------------+
             | Keyboard / Output     | Pin Capture / CRUD      | Events / Logs
             | WebSocket (ws://)     | REST JSON (/api/pins)   | REST (/api/timeline)
             v                       v                         v
+------------|-----------------------|-------------------------|--------------+
             | WebSocket Server      | REST Controllers        |              |
             | (WS Upgrade Handling) | (Hono Express Endpoints)|              |
             +-----------+-----------+-----------+-------------+              |
                         |                       |                            |
                         v                       v                            |
             +-----------+-----------------------+-------------+              |
             |             Hono API Gateway / Backend          |              |
             +-----------------------+-------------------------+              |
                                     |                                        |
               +---------------------+---------------------+                  |
               |                                           |                  |
               v                                           v                  |
   +-----------+-----------+                   +-----------+-----------+      |
   | PTY Process Manager   |                   | Context Tracker &     |      |
   | (node-pty fork bash)  |                   | Git Watcher Daemon    |      |
   +-----------+-----------+                   +-----------+-----------+      |
               |                                           |                  |
               v                                           v                  |
   +-----------+-----------+                   +-----------+-----------+      |
   |  Local Agent CLIs     |                   |  Timeline Event Logger|----->+
   | (agy / claude / etc.) |                   |  (SQLite Log Indexer) |
   +-----------------------+                   +-----------------------+
|                                                                             |
|                                  SERVER (Node.js)                           |
+-----------------------------------------------------------------------------+
```

---

## 2. API & Communication Protocols

### A. WebSocket Protocol (ws://localhost:8080/ws)
The primary communication layer between the browser terminals and host shells uses raw stringified JSON frames over WebSockets.

#### 1. Keystroke Stream (Client -> Server)
Sent on every key press in the terminal viewport.
```json
{
  "type": "input",
  "data": "ls -la\r"
}
```

#### 2. Screen Data Stream (Server -> Client)
Sent when the active shell outputs raw text (including ANSI escape codes).
```json
{
  "type": "output",
  "data": "\u001b[34m.\u001b[0m  \u001b[34m..\u001b[0m  \u001b[34msrc\u001b[0m\r\n"
}
```

#### 3. Viewport Resized Event (Client -> Server)
Sent when split panes change size or window dimensions update.
```json
{
  "type": "resize",
  "cols": 92,
  "rows": 30
}
```

#### 4. Dangerous Command Intercept Alert (Server -> Client)
Sent when the backend parsing engine matches a blocked pattern on stdin before writing to PTY.
```json
{
  "type": "intercept",
  "command": "rm -rf docs/"
}
```

---

### B. REST API Endpoint Mapping (HTTP / JSON)

| Path | Method | Payload | Description |
|---|---|---|---|
| `/health` | GET | None | Health check endpoint returning status. |
| `/api/handoff` | POST | `{ targetId: string, cwd: string, gitDiff: string, lastError: string }` | Packages context bundle and writes it to the target terminal PTY stdin. |
| `/api/timeline` | GET | None | Retrieves list of chronological timeline events from SQLite. |
| `/api/timeline/log` | POST | `{ eventType: string, details: string }` | Appends a custom timeline entry to the SQLite database. |
| `/api/pins` | GET | None | Fetches all pinned code blocks and error logs. |
| `/api/pins` | POST | `{ title: string, content: string }` | Adds a new item to the pinned drawer. |

---

## 3. Key Feature Mechanics

### Feature 1: Session Handoff Pipeline
When transferring state between shells:
1. User clicks **"Handoff Session"**.
2. Frontend queries backend `/api/handoff` with the source and target panel IDs.
3. Backend fetches the current directory (`cwd`) and Git index differences of the active workspace.
4. Backend formats this info into a clear Markdown block.
5. Backend invokes `session.shell.write(payload)` on the target PTY, automatically outputting the workspace details directly into the destination shell input.

### Feature 2: Cooperative Multi-Agent Autopilot Loop
```mermaid
stateClass fail fill:#ff8888,stroke:#333,stroke-width:2px;
stateClass success fill:#88ff88,stroke:#333,stroke-width:2px;

stateDiagram-v2
    [*] --> CoderRun : User starts Cooperative Loop
    
    state CoderRun {
        [*] --> ExecutingTests : Coder (agy) edits and runs tests
        ExecutingTests --> TestFail : Tests fail (Error code > 0)
        ExecutingTests --> TestPass : Tests pass (Zero exit code)
    }
    
    TestFail --> ExtractState : Trigger autopilot webhook
    ExtractState --> ReviewerRun : Pipe git diff + console log
    
    state ReviewerRun {
        [*] --> Reviewing : Reviewer (claude) runs review script
        Reviewing --> EmitFeedback : Generates fix description
    }
    
    EmitFeedback --> CoderRun : Pipe feedback as agy shell input
    TestPass --> [*] : Terminate loop & notify user
```

### Feature 3: Visual Time-Travel Debugging
1. Every command executed by a shell is recorded in a SQLite table (`timeline_events`) with columns `timestamp`, `event_type`, and `details`.
2. Concurrently, a local folder acts as a backup cache recording text content snapshots of modified workspace files.
3. The frontend rendering layer provides a slider range element corresponding to the row ids of the database.
4. Dragging the slider queries the backend for the specific row, which displays the command list and file changes as a visual diff at that precise historical timestamp.

### Feature 4: Destructive Command Interceptor
1. The WebSocket listener on the backend matches input strings against dangerous regex rules (`rm -rf`, `drop database`, `npm install`).
2. If a match occurs, the write to `node-pty` is held. The server stores the buffered text.
3. An `intercept` socket frame is emitted to the client browser, opening a modal.
4. **Approve**: User clicks approve, browser sends an approval message, backend writes the buffered command to the PTY and resumes.
5. **Deny**: User clicks deny, buffer is cleared, and PTY prompt is refreshed via backspaces/Ctrl+C signals.

---

## 4. Implementation Steps Roadmap

1. **Phase 1: Foundations**: Setup `package.json`, compile node modules, compile typescript server configurations, and verify port binding structure.
2. **Phase 2: Shell Streaming**: Link `node-pty` to Honos WebSocket upgraded socket streams. Implement basic shell resizing capabilities.
3. **Phase 3: GUI Terminals**: Implement double split terminal columns rendering `xterm.js` frames in the browser, bound to persistent web sockets.
4. **Phase 4: Session Sync**: Establish context extraction rules (git monitors) and REST endpoints to package and inject data into other shells.
5. **Phase 5: Out-of-the-Box Features**: Add SQLite database, implement the time-travel slider, build the command interception parser, and add cooperative agent loop toggles.
6. **Phase 6: Deployment**: Package scripts inside executable shell installers (`install.sh`) verifying host package dependencies on-the-fly.
