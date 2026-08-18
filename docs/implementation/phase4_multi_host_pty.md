# Phase 4 Implementation Plan: Multi-Host PTY Spawner Adapters

## 🎯 Goal
Extend `PtyManager` in `src/server/ptyManager.ts` to support interactive SSH, Docker Container Exec, and Kubernetes Pod Exec process adapters with 5-minute detachment buffer recovery.

---

## 🛠️ Step-by-Step Implementation Steps

### Step 4.1: Target Host Spawner Adapters (`src/server/ptyManager.ts`)
Extend `PtyManager.createSession(agentId, sessionId, hostProfile)`:
1. **Local Adapter (`type: 'local'`)**:
   ```typescript
   pty.spawn(command, args, { cwd, env });
   ```
2. **SSH Adapter (`type: 'ssh'`)**:
   ```typescript
   const sshArgs = ['-t', '-o', 'StrictHostKeyChecking=no', `-p${port}`, `${user}@${host}`];
   if (keyPath) sshArgs.unshift('-i', keyPath);
   pty.spawn('ssh', sshArgs, { cols, rows });
   ```
3. **Docker Exec Adapter (`type: 'docker'`)**:
   ```typescript
   pty.spawn('docker', ['exec', '-it', containerName, '/bin/bash'], { cols, rows });
   ```
4. **Kubernetes Exec Adapter (`type: 'k8s'`)**:
   ```typescript
   pty.spawn('kubectl', ['exec', '-it', podName, '-n', namespace, '--', '/bin/sh'], { cols, rows });
   ```

### Step 4.2: Terminal Resizing & Window Sync
1. Wire WebSocket `resize` frames directly to target PTY session window dimension calculation (`ptySession.resize(cols, rows)`).
2. Ensure SSH/Docker/K8s remote shells re-calculate `stty` window dimensions accurately.

### Step 4.3: Detachment & Recovery Engine
1. On WebSocket client disconnection, retain `ptySession` process alive for 5 minutes (`detachSession`).
2. Maintain rolling 500-line ring buffer.
3. On WebSocket client reconnection (`reattachSession`), replay un-acknowledged scrollback bytes to restore terminal state seamlessly.

### Step 4.4: Verification Checkpoint
- Write unit tests in `tests/ptyManagerHost.test.ts` verifying command array construction for local, ssh, docker, and k8s adapters.
- Verify session detachment and scrollback replay logic.
- Run `npm test` to confirm clean test execution.
