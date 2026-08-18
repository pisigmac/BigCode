# Phase 5 Implementation Plan: AI Autopilot Bus & Production Safety Shield

## 🎯 Goal
Fuse SuperPuTTY multi-session terminal execution with BigCode’s AI Autopilot handoff pipeline (`POST /api/handoff`) and Production Shield safety guardrails.

---

## 🛠️ Step-by-Step Implementation Steps

### Step 5.1: Real-Time Stream Failure Scanner
1. Monitor output streams across all active terminal sessions (Local, SSH, Docker, K8s).
2. Scan for runtime exception patterns (`FAIL`, `Error 500`, `Connection Refused`, `AssertionError`).
3. Extract 100-line error tracebacks and uncommitted local git diffs.

### Step 5.2: Cross-Session Handoff Bus (`src/server/handoffManager.ts`)
1. Extend `POST /api/handoff` to accept `sourceSessionId` and `targetSessionId`.
2. Format cross-session handoff payloads containing remote host metadata + error log + local git diff.
3. Pipe compiled payload directly into the target AI Reviewer session tab (`claude` or `antigravity`).

### Step 5.3: Production Shield Safety Guardrails (`src/server/commandInterceptor.ts`)
1. Extend `CommandInterceptor` to check target session `environment` (`LOCAL`, `STAGING`, `PROD`).
2. Enforce **Production Shield Mode** on `PROD` target sessions:
   - Intercept dangerous commands (`rm`, `kill`, `systemctl stop`, `kubectl delete`, `drop database`, `truncate table`, or broadcast actions).
   - Send `{ type: 'intercept', id, command, environment: 'PROD' }` frame to client.
   - Render high-visibility Red Interceptor Modal requiring explicit human dual-confirmation before sending input bytes to the PTY stream.

### Step 5.4: Final Verification & Test Suite Run
1. Write integration tests in `tests/productionShield.test.ts` verifying `PROD` session interception and handoff routing.
2. Run full test suite (`npm test`) across all 12+ test suites.
3. Run `npm run build` to verify clean production compilation.
