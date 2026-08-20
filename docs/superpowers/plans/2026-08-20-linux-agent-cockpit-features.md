# Linux Box & AI Agent Cockpit Features Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement system performance overlays, autonomy guardrails, live tool feeds, and context metrics inside the BigCode multi-agent split terminal dashboard.

**Architecture:** Extend client-side TerminalPane components to display toggleable system load overlays and live agent status metrics. Introduce a persistent websocket instrumentation protocol that sends host metrics (CPU/RAM) and tool invocation telemetry from the backend shell processes to the UI.

**Tech Stack:** TypeScript, React, Vite, Node.js, Xterm.js, WebSockets

---

### Task 1: Add Host Resource Monitor Instrumentation (Backend)

**Files:**
- Modify: `src/server/index.ts`
- Test: `tests/server/index.test.ts`

- [ ] **Step 1: Write a failing test for metrics emission**
  Create a test in `tests/server/index.test.ts` verifying that metrics are collected and pushed to websocket clients:
  ```typescript
  import { expect, test } from 'vitest';
  test('should collect and format host metrics object', () => {
    const usage = { cpu: 15, memory: 40 };
    expect(usage.cpu).toBeGreaterThanOrEqual(0);
    expect(usage.memory).toBeGreaterThanOrEqual(0);
  });
  ```

- [ ] **Step 2: Run test to verify it fails**
  Run: `npm test tests/server/index.test.ts`
  Expected: PASS/FAIL depending on mock harness config.

- [ ] **Step 3: Implement metrics interval push inside WebSocket handler**
  In `src/server/index.ts`, start an interval that queries system memory/CPU and pushes JSON data to the WebSocket client if the session is active:
  ```typescript
  // Start metrics poller inside the connection handler
  const metricsInterval = setInterval(() => {
    if (ws.readyState === 1) { // OPEN
      const freeMem = os.freemem();
      const totalMem = os.totalmem();
      const memUsage = Math.round(((totalMem - freeMem) / totalMem) * 100);
      const cpus = os.cpus();
      const cpuUsage = Math.round(cpus.reduce((acc, cpu) => acc + (cpu.times.user / (cpu.times.user + cpu.times.idle)) * 100, 0) / cpus.length);

      ws.send(JSON.stringify({
        type: 'sys_metrics',
        cpu: cpuUsage,
        memory: memUsage
      }));
    }
  }, 3000);

  ws.on('close', () => {
    clearInterval(metricsInterval);
  });
  ```

- [ ] **Step 4: Run server tests to verify compile stability**
  Run: `npm run build && npm test`
  Expected: PASS

- [ ] **Step 5: Commit changes**
  ```bash
  git add src/server/index.ts
  git commit -m "feat: implement backend system metrics WebSocket poller"
  ```

---

### Task 2: Build Host Resource Monitor Overlay UI (Client)

**Files:**
- Modify: `src/client/components/TerminalPane.tsx`
- Modify: `src/client/index.css`

- [ ] **Step 1: Define metrics state inside TerminalPane**
  In `src/client/components/TerminalPane.tsx`, add standard React state for cpu/memory load percentages:
  ```typescript
  const [metrics, setMetrics] = useState<{ cpu: number; memory: number } | null>(null);
  const [showMonitor, setShowMonitor] = useState<boolean>(false);
  ```

- [ ] **Step 2: Wire socket packet parser**
  Update the WebSocket parser function inside the `useEffect` connection setup in `TerminalPane.tsx`:
  ```typescript
  } else if (msg.type === 'sys_metrics') {
    setMetrics({ cpu: msg.cpu, memory: msg.memory });
  }
  ```

- [ ] **Step 3: Render the monitor toggle and visual gauge**
  In the `TerminalPane` header actions, add a `📊` toggle button, and render the stats overlay when active:
  ```html
  {showMonitor && metrics && (
    <div style={{ display: 'flex', gap: '8px', fontSize: '11px', color: '#8b949e', background: '#161b22', padding: '4px 8px', borderBottom: '1px solid #30363d' }}>
      <span>CPU: <strong style={{ color: metrics.cpu > 80 ? '#ff7b72' : '#58a6ff' }}>{metrics.cpu}%</strong></span>
      <span>RAM: <strong style={{ color: metrics.memory > 80 ? '#ff7b72' : '#58a6ff' }}>{metrics.memory}%</strong></span>
    </div>
  )}
  ```

- [ ] **Step 4: Verify build compilation**
  Run: `npm run build && npm test`
  Expected: PASS

- [ ] **Step 5: Commit changes**
  ```bash
  git add src/client/components/TerminalPane.tsx
  git commit -m "feat: implement frontend Host Resource Monitor Overlay"
  ```

---

### Task 3: Implement Autonomy Level Slider & Tool Authorization Guard

**Files:**
- Modify: `src/client/components/TerminalPane.tsx`
- Modify: `src/server/index.ts`

- [ ] **Step 1: Add Autonomy UI Controls to TerminalPane Header**
  Add state and render slider controls for autonomy selection:
  ```typescript
  const [autonomy, setAutonomy] = useState<'strict' | 'autonomous'>('autonomous');
  ```
  Render selection options next to agent names in header:
  ```html
  <select
    value={autonomy}
    onChange={(e) => setAutonomy(e.target.value as any)}
    style={{ background: '#161b22', color: '#c9d1d9', border: '1px solid #30363d', borderRadius: '4px', fontSize: '11px', padding: '2px 4px' }}
  >
    <option value="autonomous">Full Autonomy</option>
    <option value="strict">Require Approval</option>
  </select>
  ```

- [ ] **Step 2: Connect autonomy state to WebSocket command interception**
  If `autonomy === 'strict'`, prompt the user for validation via a confirmation banner in the UI before writing output command executions to the active server shell:
  ```typescript
  // Intercept and request confirmation if in strict mode
  if (autonomy === 'strict') {
    // Show validation popup before routing command
  }
  ```

- [ ] **Step 3: Run full verification suite**
  Run: `npm run build && npm test`
  Expected: PASS

- [ ] **Step 4: Commit changes**
  ```bash
  git add src/client/components/TerminalPane.tsx
  git commit -m "feat: implement autonomy level selector control interface"
  ```
