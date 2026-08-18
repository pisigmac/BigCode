# Phase 2 Implementation Plan: Session Vault & Auto-Discovery Engine

## 🎯 Goal
Implement the hierarchical PuTTY session vault (`sessions/`) and build automatic discovery parsers for local system SSH configs (`~/.ssh/config`), Kubernetes configs (`~/.kube/config`), Docker sockets, and `$PATH` AI binaries.

---

## 🛠️ Step-by-Step Implementation Steps

### Step 2.1: Session Vault Directory & Schema (`sessions/`)
1. Create `sessions/` root directory structure:
   - `sessions/Production_Datacenter/`
   - `sessions/Staging_Environment/`
   - `sessions/Docker_Containers/`
   - `sessions/Local_Workspaces/`
2. Define TypeScript `SessionProfile` interface:
   ```typescript
   export interface SessionProfile {
     id: string;
     displayName: string;
     type: 'local' | 'ssh' | 'docker' | 'k8s';
     host?: string;
     user?: string;
     port?: number;
     keyPath?: string;
     containerName?: string;
     podName?: string;
     namespace?: string;
     environment: 'LOCAL' | 'STAGING' | 'PROD';
     badgeColor: string;
     icon: string;
     defaultAgent?: string;
     defaultPersona?: string;
     enabled: boolean;
   }
   ```

### Step 2.2: Server Session Vault Loader (`src/server/sessionVault.ts`)
1. Build `SessionVault` class scanning `sessions/` recursively for `session.json` profile files.
2. Implement CRUD methods: `listSessions()`, `getSession(id)`, `createSession(profile)`, `deleteSession(id)`.
3. Expose REST endpoints in `src/server/index.ts`:
   - `GET /api/sessions` ➔ Returns hierarchical tree of host categories and sessions.
   - `POST /api/sessions` ➔ Creates a new session profile.
   - `DELETE /api/sessions/:id` ➔ Deletes a session profile.

### Step 2.3: Auto-Discovery Engine (`src/server/autoDiscovery.ts`)
1. **SSH Config Parser**: Parse `~/.ssh/config` for `Host`, `HostName`, `User`, `Port`, and `IdentityFile` declarations, automatically registering discovered SSH targets under `sessions/Discovered_SSH/`.
2. **Kubernetes Context Parser**: Parse `~/.kube/config` (or run `kubectl config get-contexts`) to register available Kubernetes cluster contexts under `sessions/Discovered_K8s/`.
3. **Docker Daemon Inspector**: Query local Docker UNIX socket (`/var/run/docker.sock`) to auto-populate running container sessions under `sessions/Discovered_Docker/`.
4. **AI Binary Detector**: Query `$PATH` via `which` to register installed AI CLIs (`agy`, `grok`, `claude`, `kimi`, `codex`, `gemini`).

### Step 2.4: Verification Checkpoint
- Write unit tests in `tests/sessionVault.test.ts` verifying parsing, creation, and auto-discovery algorithms.
- Run `npm test` to ensure zero regressions.
