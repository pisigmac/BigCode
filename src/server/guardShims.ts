import fs from 'fs';
import os from 'os';
import path from 'path';
import { guardBridge } from './guardBridge.js';

export const SHIMMED_TOOLS = ['rm', 'git', 'npm', 'npx', 'yarn', 'pnpm', 'pip', 'sudo', 'kubectl', 'docker', 'chmod', 'chown', 'mkfs', 'dd'];

function findReal(name: string): string {
  const extra: Record<string, string[]> = {
    bash: ['/bin/bash', '/usr/bin/bash'],
    zsh: ['/bin/zsh', '/usr/bin/zsh'],
    sh: ['/bin/sh', '/usr/bin/sh', '/bin/bash'],
    rm: ['/bin/rm', '/usr/bin/rm'],
    git: ['/usr/bin/git', '/opt/homebrew/bin/git'],
    npm: ['/usr/bin/npm', '/usr/local/bin/npm'],
    sudo: ['/usr/bin/sudo'],
    kubectl: ['/usr/bin/kubectl', '/usr/local/bin/kubectl'],
    docker: ['/usr/bin/docker', '/usr/local/bin/docker'],
  };
  const candidates = extra[name] || [`/bin/${name}`, `/usr/bin/${name}`, `/usr/local/bin/${name}`];
  for (const c of candidates) {
    try {
      if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
    } catch {
      // skip
    }
  }
  return name;
}

function writeExec(file: string, body: string): void {
  fs.writeFileSync(file, body, { mode: 0o755 });
}

export function ensureGuardDir(): string {
  const dir = path.join(os.tmpdir(), `bigcode-guard-${process.pid}`);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const realBash = findReal('bash');
  const realSh = findReal('sh');
  const realZsh = findReal('zsh');

  writeExec(
    path.join(dir, 'bigcode-allow'),
    `#!/usr/bin/env node
const cmd = process.argv.slice(2).join(' ');
const url = process.env.BIGCODE_GUARD_URL || '';
const secret = process.env.BIGCODE_GUARD_SECRET || '';
const sessionId = process.env.BIGCODE_SESSION_ID || '';
if (!cmd) process.exit(0);
if (!url) { console.error('BigCode guard: not configured'); process.exit(1); }
const ac = new AbortController();
const t = setTimeout(() => ac.abort(), 50000);
fetch(url + '/check', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'X-Guard-Secret': secret },
  body: JSON.stringify({ sessionId, command: cmd }),
  signal: ac.signal,
}).then((r) => r.json()).then((d) => {
  clearTimeout(t);
  process.exit(d && d.allow ? 0 : 1);
}).catch(() => {
  clearTimeout(t);
  console.error('BigCode guard: unreachable (fail closed)');
  process.exit(1);
});
`
  );

  const rc = `shopt -s extdebug 2>/dev/null || true
__bigcode_debug() {
  case "$BASH_COMMAND" in
    __bigcode_*|trap*|shopt*|*bigcode-allow*) return 0 ;;
  esac
  if ! "${path.join(dir, 'bigcode-allow')}" "$BASH_COMMAND"; then
    echo "BigCode blocked: $BASH_COMMAND" >&2
    return 1
  fi
}
trap '__bigcode_debug' DEBUG
`;
  fs.writeFileSync(path.join(dir, 'bashrc'), rc, { mode: 0o644 });
  fs.writeFileSync(path.join(dir, 'bashenv'), rc, { mode: 0o644 });

  const wrap = (real: string) => `#!/bin/sh
REAL="${real}"
ALLOW="$(dirname "$0")/bigcode-allow"
# -c / command string
if [ "$1" = "-c" ] && [ -n "$2" ]; then
  if ! "$ALLOW" "$2"; then
    echo "BigCode blocked: $2" >&2
    exit 126
  fi
fi
if [ "$1" = "-lc" ] && [ -n "$2" ]; then
  if ! "$ALLOW" "$2"; then
    echo "BigCode blocked: $2" >&2
    exit 126
  fi
fi
export PATH="$(echo "$PATH" | tr ':' '\\n' | grep -v "$(dirname "$0")" | tr '\\n' ':' | sed 's/:$//')"
exec "$REAL" "$@"
`;

  writeExec(path.join(dir, 'bash'), wrap(realBash));
  writeExec(path.join(dir, 'sh'), wrap(realSh));
  if (fs.existsSync(realZsh)) writeExec(path.join(dir, 'zsh'), wrap(realZsh));

  const toolWrap = (name: string, real: string) => `#!/bin/sh
REAL="${real}"
ALLOW="$(dirname "$0")/bigcode-allow"
if ! "$ALLOW" "${name} $*"; then
  echo "BigCode blocked: ${name} $*" >&2
  exit 126
fi
export PATH="$(echo "$PATH" | tr ':' '\\n' | grep -v "$(dirname "$0")" | tr '\\n' ':' | sed 's/:$//')"
exec "$REAL" "$@"
`;

  for (const tool of SHIMMED_TOOLS) {
    const real = findReal(tool);
    if (real === tool && !fs.existsSync(real)) continue;
    writeExec(path.join(dir, tool), toolWrap(tool, real));
  }

  return dir;
}

export function applyGuardEnv(
  env: Record<string, string | undefined>,
  sessionId: string
): Record<string, string | undefined> {
  if (process.platform === 'win32') return env;
  if (process.env.VITEST || process.env.NODE_ENV === 'test') return env;
  if (!guardBridge.url) return env;

  const dir = ensureGuardDir();
  const pathEnv = env.PATH || process.env.PATH || '';
  return {
    ...env,
    PATH: `${dir}${path.delimiter}${pathEnv}`,
    SHELL: path.join(dir, 'bash'),
    BASH_ENV: path.join(dir, 'bashenv'),
    ENV: path.join(dir, 'bashenv'),
    BIGCODE_GUARD_URL: guardBridge.url,
    BIGCODE_GUARD_SECRET: guardBridge.secret,
    BIGCODE_SESSION_ID: sessionId,
  };
}
