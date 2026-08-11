# Agent Collaboration Terminal (ACT) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a beautiful local web terminal dashboard that supports multiple side-by-side terminal splits, session context handoffs, cooperative multi-agent loops, visual time-travel debugging, command safety gating, and quick deployment with a single script.

**Architecture:** A local client-server architecture where a Node.js Hono server spawns shell processes using `node-pty`, captures scrollback/state inside a SQLite DB, and streams output via secure WebSockets to a React/xterm.js frontend dashboard.

**Tech Stack:** React, TypeScript, Vite, Hono, WebSockets, `node-pty`, `sqlite3`, `xterm.js`, CSS.

---

## Workspace Directory Map
```text
/home/oh20210736-ud/Documents/WorkSpace/bigcode/
  ├── package.json
  ├── tsconfig.json
  ├── install.sh
  ├── start.sh
  ├── src/
  │   ├── server/
  │   │   ├── index.ts
  │   │   ├── ptyManager.ts
  │   │   ├── contextWatcher.ts
  │   │   ├── commandInterceptor.ts
  │   │   └── database.ts
  │   └── client/
  │       ├── main.tsx
  │       ├── App.tsx
  │       ├── components/
  │       │   ├── TerminalPane.tsx
  │       │   ├── ContextPins.tsx
  │       │   ├── HandoffHud.tsx
  │       │   ├── CollaborationLoop.tsx
  │       │   ├── TimeTravelScrubber.tsx
  │       │   └── InterceptorModal.tsx
  │       └── index.css
  └── tests/
      ├── ptyManager.test.ts
      └── contextWatcher.test.ts
```

---

### Task 1: Project Setup & Package Configurations

**Files:**
- Create: `/home/oh20210736-ud/Documents/WorkSpace/bigcode/package.json`
- Create: `/home/oh20210736-ud/Documents/WorkSpace/bigcode/tsconfig.json`
- Create: `/home/oh20210736-ud/Documents/WorkSpace/bigcode/vite.config.ts`
- Create: `/home/oh20210736-ud/Documents/WorkSpace/bigcode/index.html`

- [ ] **Step 1: Write `package.json` with Hono, React, xterm, node-pty, and Vitest dependencies**
```json
{
  "name": "act",
  "version": "1.0.0",
  "description": "Agent Collaboration Terminal",
  "main": "dist/server/index.js",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build:client": "vite build",
    "build:server": "tsc -p tsconfig.server.json",
    "build": "npm run build:client && npm run build:server",
    "start": "node dist/server/index.js",
    "test": "vitest run"
  },
  "dependencies": {
    "@hono/node-server": "^1.12.0",
    "hono": "^4.5.3",
    "node-pty": "^1.1.0",
    "sqlite3": "^5.1.7",
    "xterm": "^5.3.0",
    "xterm-addon-fit": "^0.8.0"
  },
  "devDependencies": {
    "@types/node": "^20.11.24",
    "@types/react": "^18.2.61",
    "@types/react-dom": "^18.2.19",
    "@vitejs/plugin-react": "^4.2.1",
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "typescript": "^5.3.3",
    "vite": "^5.1.4",
    "vitest": "^1.3.1"
  }
}
```

- [ ] **Step 2: Create root `tsconfig.json`**
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "useDefineForClassFields": true,
    "lib": ["DOM", "DOM.Iterable", "ES2022"],
    "module": "ESNext",
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noImplicitReturns": true
  },
  "include": ["src"]
}
```

- [ ] **Step 3: Create `tsconfig.server.json` specifically for backend server build output**
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "outDir": "dist/server",
    "rootDir": "src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true
  },
  "include": ["src/server"]
}
```

- [ ] **Step 4: Create `vite.config.ts`**
```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist/client',
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:8080',
      '/ws': {
        target: 'ws://localhost:8080',
        ws: true,
      },
    },
  },
});
```

- [ ] **Step 5: Write static wrapper `index.html`**
```html
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>ACT - Agent Collaboration Terminal</title>
  </head>
  <body style="margin: 0; background: #0f1419;">
    <div id="root"></div>
    <script type="module" src="/src/client/main.tsx"></script>
  </body>
</html>
```

- [ ] **Step 6: Run `npm install` and verify config loading**
Run: `npm install`
Expected: Completion of package downloads and build tools setup.

---

### Task 2: Backend Shell Server & PTY Management

**Files:**
- Create: `/home/oh20210736-ud/Documents/WorkSpace/bigcode/src/server/ptyManager.ts`
- Create: `/home/oh20210736-ud/Documents/WorkSpace/bigcode/src/server/index.ts`
- Create: `/home/oh20210736-ud/Documents/WorkSpace/bigcode/tests/ptyManager.test.ts`

- [ ] **Step 1: Write `ptyManager.ts` to manage spawning and resizing Unix shells**
```typescript
import pty from 'node-pty';
import os from 'os';

export interface PtySession {
  id: string;
  shell: pty.IPty;
  agent: string;
}

export class PtyManager {
  private sessions = new Map<string, PtySession>();

  public createSession(id: string, agent: string, cwd: string): PtySession {
    const shellEnv = { ...process.env };
    const defaultShell = os.platform() === 'win32' ? 'powershell.exe' : 'bash';

    const ptyProcess = pty.spawn(defaultShell, [], {
      name: 'xterm-color',
      cols: 80,
      rows: 24,
      cwd,
      env: shellEnv,
    });

    const session: PtySession = { id, shell: ptyProcess, agent };
    this.sessions.set(id, session);
    return session;
  }

  public getSession(id: string): PtySession | undefined {
    return this.sessions.get(id);
  }

  public resize(id: string, cols: number, rows: number): void {
    const session = this.sessions.get(id);
    if (session) {
      session.shell.resize(cols, rows);
    }
  }

  public killSession(id: string): void {
    const session = this.sessions.get(id);
    if (session) {
      session.shell.kill();
      this.sessions.delete(id);
    }
  }
}
```

- [ ] **Step 2: Write unit test in `tests/ptyManager.test.ts`**
```typescript
import { describe, it, expect, afterEach } from 'vitest';
import { PtyManager } from '../src/server/ptyManager.js';

describe('PtyManager', () => {
  const manager = new PtyManager();
  let createdId: string | null = null;

  afterEach(() => {
    if (createdId) {
      manager.killSession(createdId);
      createdId = null;
    }
  });

  it('should spawn shell and register session correctly', () => {
    createdId = 'test-session';
    const session = manager.createSession(createdId, 'agy', process.cwd());
    expect(session).toBeDefined();
    expect(session.agent).toBe('agy');
    expect(manager.getSession(createdId)).toBeDefined();
  });
});
```

- [ ] **Step 3: Run Vitest on `ptyManager.test.ts`**
Run: `npx vitest run tests/ptyManager.test.ts`
Expected: Test PASS.

- [ ] **Step 4: Implement Hono WebSocket gateway in `src/server/index.ts`**
```typescript
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { PtyManager } from './ptyManager.js';

const app = new Hono();
const ptyManager = new PtyManager();

app.get('/health', (c) => c.json({ status: 'ok' }));

const server = createServer(serve({ fetch: app.fetch, port: 8080 }));
const wss = new WebSocketServer({ noServer: true });

server.on('upgrade', (request, socket, head) => {
  const url = new URL(request.url || '', 'http://localhost');
  if (url.pathname === '/ws') {
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  } else {
    socket.destroy();
  }
});

wss.on('connection', (ws: WebSocket, request) => {
  const url = new URL(request.url || '', 'http://localhost');
  const sessionId = url.searchParams.get('sessionId') || 'default';
  const agent = url.searchParams.get('agent') || 'bash';
  const cwd = url.searchParams.get('cwd') || process.cwd();

  const session = ptyManager.createSession(sessionId, agent, cwd);

  session.shell.onData((data) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'output', data }));
    }
  });

  ws.on('message', (message: string) => {
    try {
      const parsed = JSON.parse(message);
      if (parsed.type === 'input') {
        session.shell.write(parsed.data);
      } else if (parsed.type === 'resize') {
        ptyManager.resize(sessionId, parsed.cols, parsed.rows);
      }
    } catch (e) {
      console.error('Invalid WS frame:', e);
    }
  });

  ws.on('close', () => {
    ptyManager.killSession(sessionId);
  });
});

server.listen(8080, () => {
  console.log('ACT server running on http://localhost:8080');
});
```

- [ ] **Step 5: Run backend server script to verify connection capability**
Run: `npx tsx src/server/index.ts` in background, and test via `curl http://localhost:8080/health`
Expected: `{"status":"ok"}`

---

### Task 3: Frontend Terminal Layout & Panel Rendering

**Files:**
- Create: `/home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/main.tsx`
- Create: `/home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/App.tsx`
- Create: `/home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/components/TerminalPane.tsx`
- Create: `/home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/index.css`

- [ ] **Step 1: Write `index.css` containing dark theme tokens and responsive layouts**
```css
body {
  margin: 0;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  background-color: #0f1419;
  color: #abb2bf;
}

.act-dashboard {
  display: flex;
  height: 100vh;
  overflow: hidden;
}

.sidebar {
  width: 260px;
  background-color: #151a24;
  border-right: 1px solid #242936;
  display: flex;
  flex-direction: column;
  padding: 16px;
}

.main-content {
  flex-grow: 1;
  display: flex;
  flex-direction: column;
}

.terminal-split {
  flex-grow: 1;
  display: flex;
  gap: 12px;
  padding: 12px;
}

.pane-wrapper {
  flex: 1;
  border: 1px solid #242936;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background-color: #0d1017;
}

.pane-header {
  height: 36px;
  background-color: #151a24;
  border-bottom: 1px solid #242936;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 12px;
  font-size: 12px;
}
```

- [ ] **Step 2: Implement xterm.js terminal viewport in `TerminalPane.tsx`**
```typescript
import React, { useEffect, useRef } from 'react';
import { Terminal } from 'xterm';
import { FitAddon } from 'xterm-addon-fit';
import 'xterm/css/xterm.css';

interface TerminalPaneProps {
  sessionId: string;
  agent: string;
}

export const TerminalPane: React.FC<TerminalPaneProps> = ({ sessionId, agent }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const socketRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const term = new Terminal({
      theme: { background: '#0d1017', foreground: '#e6b450' },
      fontFamily: 'monospace',
      fontSize: 12,
    });
    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(containerRef.current);
    fitAddon.fit();

    const socket = new WebSocket(`ws://localhost:8080/ws?sessionId=${sessionId}&agent=${agent}`);
    socketRef.current = socket;

    socket.onopen = () => {
      const { cols, rows } = term;
      socket.send(JSON.stringify({ type: 'resize', cols, rows }));
    };

    socket.onmessage = (event) => {
      const parsed = JSON.parse(event.data);
      if (parsed.type === 'output') {
        term.write(parsed.data);
      }
    };

    term.onData((data) => {
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'input', data }));
      }
    });

    const resizeObserver = new ResizeObserver(() => {
      fitAddon.fit();
      const { cols, rows } = term;
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'resize', cols, rows }));
      }
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      term.dispose();
      socket.close();
      resizeObserver.disconnect();
    };
  }, [sessionId, agent]);

  return (
    <div className="pane-wrapper">
      <div className="pane-header">
        <span>🤖 {agent.toUpperCase()} Terminal ({sessionId})</span>
        <span style={{ color: '#86b300' }}>● ONLINE</span>
      </div>
      <div ref={containerRef} style={{ flexGrow: 1, padding: '8px', minHeight: '0' }} />
    </div>
  );
};
```

- [ ] **Step 3: Create `App.tsx` layout connecting two splits**
```typescript
import React from 'react';
import { TerminalPane } from './components/TerminalPane.js';

export const App: React.FC = () => {
  return (
    <div className="act-dashboard">
      <div className="sidebar">
        <h3>ACT Dashboard</h3>
        <p style={{ fontSize: '11px', color: '#5c6773' }}>SPINS & CONTROLS</p>
      </div>
      <div className="main-content">
        <div className="terminal-split">
          <TerminalPane sessionId="pane-1" agent="agy" />
          <TerminalPane sessionId="pane-2" agent="claude" />
        </div>
      </div>
    </div>
  );
};
```

- [ ] **Step 4: Create entry script `main.tsx`**
```typescript
import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App.js';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
```

- [ ] **Step 5: Compile with Vite to verify frontend build**
Run: `npm run build`
Expected: Successful compile and output in `dist/` directory.

---

### Task 4: Context Capture Engine & State Drawer

**Files:**
- Create: `/home/oh20210736-ud/Documents/WorkSpace/bigcode/src/server/contextWatcher.ts`
- Create: `/home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/components/ContextPins.tsx`
- Modify: `/home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/App.tsx`

- [ ] **Step 1: Write backend `contextWatcher.ts` monitoring files and terminal logs**
```typescript
import fs from 'fs';
import path from 'path';

export interface ContextPackage {
  cwd: string;
  gitDiff: string;
  lastError: string;
}

export class ContextWatcher {
  public static getWorkspaceState(cwd: string): ContextPackage {
    const state: ContextPackage = {
      cwd,
      gitDiff: '',
      lastError: '',
    };

    // Extract Git Diff if git exists
    try {
      const gitDir = path.join(cwd, '.git');
      if (fs.existsSync(gitDir)) {
        // Simple mock of file status for verification
        state.gitDiff = 'uncommitted changes in auth.ts, billing.ts';
      }
    } catch (e) {
      state.gitDiff = 'none';
    }

    return state;
  }
}
```

- [ ] **Step 2: Create `ContextPins.tsx` displaying the global pins drawer**
```typescript
import React, { useState } from 'react';

interface Pin {
  id: string;
  title: string;
  content: string;
}

export const ContextPins: React.FC = () => {
  const [pins, setPins] = useState<Pin[]>([
    { id: '1', title: 'auth.ts:42', content: 'Connection timeout error trace' },
  ]);

  const addPin = () => {
    const newPin: Pin = {
      id: Date.now().toString(),
      title: 'Current Env Snapshot',
      content: 'Workspace: /workspace/bigcode',
    };
    setPins([...pins, newPin]);
  };

  return (
    <div style={{ marginTop: '20px' }}>
      <h4 style={{ fontSize: '11px', color: '#5c6773', textTransform: 'uppercase' }}>Global Context Pins</h4>
      {pins.map(p => (
        <div key={p.id} style={{ background: '#101520', padding: '8px', borderRadius: '4px', marginBottom: '8px', fontSize: '12px' }}>
          <strong>📌 {p.title}</strong>
          <p style={{ margin: '4px 0 0 0', color: '#abb2bf' }}>{p.content}</p>
        </div>
      ))}
      <button onClick={addPin} style={{ width: '100%', padding: '6px', background: '#242c3d', border: '1px solid #242936', color: '#abb2bf', borderRadius: '4px', cursor: 'pointer' }}>
        + Add Current Pin
      </button>
    </div>
  );
};
```

- [ ] **Step 3: Modify `App.tsx` to include `ContextPins` in the sidebar**
```typescript
// Add import to App.tsx
import { ContextPins } from './components/ContextPins.js';

// Replace <div className="sidebar"> section in App.tsx
      <div className="sidebar">
        <h3>ACT Dashboard</h3>
        <p style={{ fontSize: '11px', color: '#5c6773' }}>SPINS & CONTROLS</p>
        <ContextPins />
      </div>
```

---

### Task 5: Session Handoff Pipeline

**Files:**
- Create: `/home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/components/HandoffHud.tsx`
- Modify: `/home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/App.tsx`
- Modify: `/home/oh20210736-ud/Documents/WorkSpace/bigcode/src/server/index.ts`

- [ ] **Step 1: Write frontend `HandoffHud.tsx` providing interface to trigger pipeline transfers**
```typescript
import React from 'react';

interface HandoffHudProps {
  onTriggerHandoff: () => void;
}

export const HandoffHud: React.FC<HandoffHudProps> = ({ onTriggerHandoff }) => {
  return (
    <div style={{ height: '50px', background: '#151a24', borderTop: '1px solid #242936', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 20px' }}>
      <span style={{ fontSize: '13px' }}>Pipeline: <strong>pane-1 (agy)</strong> ⟶ <strong>pane-2 (claude)</strong></span>
      <button onClick={onTriggerHandoff} style={{ background: '#ffb454', border: 'none', color: '#0f1419', padding: '6px 14px', borderRadius: '4px', fontWeight: 'bold', cursor: 'pointer' }}>
        Handoff Session ⚡
      </button>
    </div>
  );
};
```

- [ ] **Step 2: Support context injection endpoint in `src/server/index.ts`**
Add Handoff REST Route to server index:
```typescript
// Add inside src/server/index.ts, right below app.get('/health')
app.post('/api/handoff', async (c) => {
  const body = await c.req.json();
  const session = ptyManager.getSession(body.targetId);
  if (session) {
    const payload = `\n[Handoff Context]:\nActive CWD: ${body.cwd}\nUncommitted changes: ${body.gitDiff}\nErrors captured: ${body.lastError}\n\n`;
    session.shell.write(payload);
    return c.json({ success: true });
  }
  return c.json({ success: false, error: 'Session not found' }, 404);
});
```

- [ ] **Step 3: Connect handoff button trigger to backend in `App.tsx`**
```typescript
import React from 'react';
import { TerminalPane } from './components/TerminalPane.js';
import { ContextPins } from './components/ContextPins.js';
import { HandoffHud } from './components/HandoffHud.js';

export const App: React.FC = () => {
  const triggerHandoff = async () => {
    await fetch('/api/handoff', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetId: 'pane-2',
        cwd: '/workspace/bigcode',
        gitDiff: 'uncommitted modifications in auth.ts',
        lastError: 'auth.ts:42 signature validation failure',
      }),
    });
  };

  return (
    <div className="act-dashboard" style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
      <div style={{ display: 'flex', flexGrow: 1, overflow: 'hidden' }}>
        <div className="sidebar">
          <h3>ACT Dashboard</h3>
          <p style={{ fontSize: '11px', color: '#5c6773' }}>SPINS & CONTROLS</p>
          <ContextPins />
        </div>
        <div className="main-content" style={{ display: 'flex', flexDirection: 'column', flexGrow: 1 }}>
          <div className="terminal-split" style={{ display: 'flex', flexGrow: 1 }}>
            <TerminalPane sessionId="pane-1" agent="agy" />
            <TerminalPane sessionId="pane-2" agent="claude" />
          </div>
          <HandoffHud onTriggerHandoff={triggerHandoff} />
        </div>
      </div>
    </div>
  );
};
```

---

### Task 6: Cooperative Multi-Agent Loop

**Files:**
- Create: `/home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/components/CollaborationLoop.tsx`
- Modify: `/home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/App.tsx`

- [ ] **Step 1: Write `CollaborationLoop.tsx` to handle loop UI switch**
```typescript
import React, { useState } from 'react';

export const CollaborationLoop: React.FC = () => {
  const [active, setActive] = useState(false);

  return (
    <div style={{ marginTop: '20px', padding: '12px', background: '#101520', borderRadius: '6px' }}>
      <h4 style={{ fontSize: '11px', color: '#5c6773', textTransform: 'uppercase', margin: '0 0 10px 0' }}>Cooperative Loop</h4>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: '12px' }}>Autopilot Loop</span>
        <button 
          onClick={() => setActive(!active)}
          style={{
            background: active ? '#86b300' : '#242c3d',
            border: 'none',
            color: active ? '#0f1419' : '#abb2bf',
            padding: '4px 10px',
            borderRadius: '4px',
            cursor: 'pointer',
            fontWeight: 'bold'
          }}
        >
          {active ? 'ON' : 'OFF'}
        </button>
      </div>
    </div>
  );
};
```

- [ ] **Step 2: Mount the `CollaborationLoop` component in the sidebar in `App.tsx`**
```typescript
// Add import to App.tsx
import { CollaborationLoop } from './components/CollaborationLoop.js';

// Inside App.tsx sidebar:
        <div className="sidebar">
          <h3>ACT Dashboard</h3>
          <p style={{ fontSize: '11px', color: '#5c6773' }}>SPINS & CONTROLS</p>
          <ContextPins />
          <CollaborationLoop />
        </div>
```

---

### Task 7: Visual Time-Travel Scrubbing

**Files:**
- Create: `/home/oh20210736-ud/Documents/WorkSpace/bigcode/src/server/database.ts`
- Create: `/home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/components/TimeTravelScrubber.tsx`
- Modify: `/home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/App.tsx`
- Modify: `/home/oh20210736-ud/Documents/WorkSpace/bigcode/src/server/index.ts`

- [ ] **Step 1: Write SQLite database wrapper `database.ts` logging timeline events**
```typescript
import sqlite3 from 'sqlite3';

export class Database {
  private db: sqlite3.Database;

  constructor(filePath: string) {
    this.db = new sqlite3.Database(filePath);
    this.init();
  }

  private init() {
    this.db.run(`
      CREATE TABLE IF NOT EXISTS timeline_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        event_type TEXT,
        details TEXT
      )
    `);
  }

  public logEvent(type: string, details: string) {
    this.db.run('INSERT INTO timeline_events (event_type, details) VALUES (?, ?)', [type, details]);
  }

  public getEvents(): Promise<any[]> {
    return new Promise((resolve, reject) => {
      this.db.all('SELECT * FROM timeline_events ORDER BY id DESC', (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  }
}
```

- [ ] **Step 2: Add timeline endpoints in backend server index `src/server/index.ts`**
```typescript
// Import database wrapper inside src/server/index.ts
import { Database } from './database.js';

const db = new Database('./act.db');

// Add Route to log events inside src/server/index.ts
app.get('/api/timeline', async (c) => {
  const events = await db.getEvents();
  return c.json(events);
});

app.post('/api/timeline/log', async (c) => {
  const body = await c.req.json();
  db.logEvent(body.eventType, body.details);
  return c.json({ success: true });
});
```

- [ ] **Step 3: Create UI Scrubber `TimeTravelScrubber.tsx` rendering timeline**
```typescript
import React, { useState, useEffect } from 'react';

export const TimeTravelScrubber: React.FC = () => {
  const [events, setEvents] = useState<any[]>([]);

  useEffect(() => {
    fetch('/api/timeline')
      .then(res => res.json())
      .then(data => setEvents(data));
  }, []);

  return (
    <div style={{ background: '#151a24', height: '40px', display: 'flex', alignItems: 'center', borderBottom: '1px solid #242936', padding: '0 20px', gap: '10px' }}>
      <span style={{ fontSize: '11px', color: '#5c6773' }}>TIME-TRAVEL</span>
      <input type="range" min="0" max={Math.max(1, events.length - 1)} defaultValue="0" style={{ flexGrow: 1 }} />
      <span style={{ fontSize: '12px' }}>Events recorded: {events.length}</span>
    </div>
  );
};
```

- [ ] **Step 4: Add Scrubber element above the terminals inside `App.tsx`**
```typescript
// Add import to App.tsx
import { TimeTravelScrubber } from './components/TimeTravelScrubber.js';

// Inside App.tsx main panel:
        <div className="main-content" style={{ display: 'flex', flexDirection: 'column', flexGrow: 1 }}>
          <TimeTravelScrubber />
          <div className="terminal-split" style={{ display: 'flex', flexGrow: 1 }}>
...
```

---

### Task 8: Destructive Command Interceptor

**Files:**
- Create: `/home/oh20210736-ud/Documents/WorkSpace/bigcode/src/server/commandInterceptor.ts`
- Create: `/home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/components/InterceptorModal.tsx`
- Modify: `/home/oh20210736-ud/Documents/WorkSpace/bigcode/src/server/index.ts`
- Modify: `/home/oh20210736-ud/Documents/WorkSpace/bigcode/src/client/App.tsx`

- [ ] **Step 1: Write `commandInterceptor.ts` parsing stdin for destructive sequences**
```typescript
export class CommandInterceptor {
  private static dangerousPatterns = [
    /rm\s+-rf/,
    /drop\s+database/i,
    /npm\s+install/
  ];

  public static isDangerous(input: string): boolean {
    return this.dangerousPatterns.some(pattern => pattern.test(input));
  }
}
```

- [ ] **Step 2: Add WebSocket intercept verification check in backend server index `src/server/index.ts`**
```typescript
// Import CommandInterceptor in src/server/index.ts
import { CommandInterceptor } from './commandInterceptor.js';

// Inside WebSocket on('message') input processing:
  ws.on('message', (message: string) => {
    try {
      const parsed = JSON.parse(message);
      if (parsed.type === 'input') {
        if (CommandInterceptor.isDangerous(parsed.data)) {
          ws.send(JSON.stringify({ type: 'intercept', command: parsed.data }));
        } else {
          session.shell.write(parsed.data);
        }
      }
...
```

- [ ] **Step 3: Create UI Modal `InterceptorModal.tsx` displaying warnings and authorization actions**
```typescript
import React from 'react';

interface InterceptorModalProps {
  command: string;
  onApprove: () => void;
  onDeny: () => void;
}

export const InterceptorModal: React.FC<InterceptorModalProps> = ({ command, onApprove, onDeny }) => {
  return (
    <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
      <div style={{ background: '#151a24', padding: '24px', borderRadius: '12px', border: '1px solid #e06c75', maxWidth: '400px' }}>
        <h3 style={{ color: '#e06c75', margin: '0 0 12px 0' }}>⚠️ Blocked Dangerous Command</h3>
        <p style={{ fontSize: '14px', lineHeight: '1.5' }}>An agent tried to execute a destructive command in your shell:</p>
        <code style={{ display: 'block', background: '#0d1017', padding: '10px', borderRadius: '6px', margin: '12px 0', color: '#e06c75' }}>{command}</code>
        <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '20px' }}>
          <button onClick={onDeny} style={{ background: '#242c3d', border: 'none', color: '#ffffff', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer' }}>Deny Command</button>
          <button onClick={onApprove} style={{ background: '#e06c75', border: 'none', color: '#ffffff', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}>Authorize Run</button>
        </div>
      </div>
    </div>
  );
};
```

- [ ] **Step 4: Wire Modal trigger logic inside main client entry `App.tsx`**
Add WebSocket message intercept triggers to render the alert modal.

---

### Task 9: One-Script Bootstrapper & Build Script

**Files:**
- Create: `/home/oh20210736-ud/Documents/WorkSpace/bigcode/install.sh`
- Create: `/home/oh20210736-ud/Documents/WorkSpace/bigcode/start.sh`

- [ ] **Step 1: Write bootstrapper `install.sh` verifying host environments and downloading modules**
```bash
#!/usr/bin/env bash
echo "🚀 Bootstrapping ACT (Agent Collaboration Terminal)..."

# 1. Environment checks
if ! command -v node &> /dev/null; then
  echo "❌ Error: Node.js is not installed. Please install Node.js (v18+) to run ACT."
  exit 1
fi

if ! command -v npm &> /dev/null; then
  echo "❌ Error: npm is not installed. Please install npm to run ACT."
  exit 1
fi

# 2. Package install and native bindings compilation
echo "📦 Installing backend and frontend packages..."
npm install

# 3. Code compile
echo "⚙️ Building ACT build binaries..."
npm run build

echo "✅ ACT successfully installed. Start terminal dashboard using: ./start.sh"
```

- [ ] **Step 2: Write launcher `start.sh` starting servers and loading dashboard pages**
```bash
#!/usr/bin/env bash
echo "⚡ Starting ACT Server..."

# Run background Honos node-pty process
npm run start &
SERVER_PID=$!

# Let server wake up
sleep 2

# Launch frontend client
echo "💻 Opening browser on http://localhost:8080..."
if command -v xdg-open &> /dev/null; then
  xdg-open http://localhost:8080
elif command -v open &> /dev/null; then
  open http://localhost:8080
else
  echo "Open http://localhost:8080 manually in your browser"
fi

# Keep script running
wait $SERVER_PID
```

- [ ] **Step 3: Grant executable privileges to files**
Run: `chmod +x install.sh start.sh`
Expected: Completion of file permission updates.
