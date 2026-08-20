import pty from 'node-pty';
import { globalAgentRegistry } from './agentRegistry.js';
import { applyGuardEnv } from './guardShims.js';
import { resolveTargetSpawn, type SessionTarget } from './hostTarget.js';

export interface PtySession {
  id: string;
  shell: pty.IPty;
  agent: string;
  scrollback: string[];
  detachedAt?: number | null;
  detachTimer?: NodeJS.Timeout | null;
  fellBack: boolean;
  resolvedCommand: string;
  requestedCommand: string;
  target: SessionTarget;
  cwd: string;
}

export class PtyManager {
  private sessions = new Map<string, PtySession>();

  public createSession(
    id: string,
    agent: string,
    cwd: string,
    onExit?: (exitInfo: { exitCode: number; signal?: number }) => void,
    reuseExisting: boolean = false,
    target: SessionTarget = { kind: 'local' }
  ): PtySession {
    const existing = this.sessions.get(id);
    if (existing) {
      if (reuseExisting) {
        if (existing.detachTimer) {
          clearTimeout(existing.detachTimer);
          existing.detachTimer = null;
        }
        return existing;
      }
      this.killSession(id);
    }

    const resolved = globalAgentRegistry.resolveCommand(agent);
    const { env, fellBack, requestedCommand } = resolved;
    let command = resolved.command;
    let args = resolved.args;
    if (target.kind !== 'local') {
      const remote = resolveTargetSpawn(target, resolved.fellBack ? 'bash' : resolved.command, resolved.args);
      command = remote.command;
      args = remote.args;
    }
    const shellEnv = applyGuardEnv({ ...process.env, ...env }, id);

    const ptyProcess = pty.spawn(command, args, {
      name: 'xterm-color',
      cols: 80,
      rows: 24,
      cwd,
      env: shellEnv as Record<string, string>,
    });

    const scrollback: string[] = [];

    ptyProcess.onData((data) => {
      scrollback.push(data);
      if (scrollback.length > 500) {
        scrollback.shift();
      }
    });

    const session: PtySession = {
      id,
      shell: ptyProcess,
      agent,
      scrollback,
      fellBack,
      resolvedCommand: command,
      requestedCommand,
      target,
      cwd,
    };

    ptyProcess.onExit((exitInfo) => {
      if (this.sessions.get(id) === session) {
        this.sessions.delete(id);
      }
      if (onExit) {
        onExit(exitInfo);
      }
    });

    this.sessions.set(id, session);
    return session;
  }

  public getSession(id: string): PtySession | undefined {
    return this.sessions.get(id);
  }

  public detachSession(id: string, gracePeriodMs: number = 300000): boolean {
    const session = this.sessions.get(id);
    if (!session) return false;

    if (session.detachTimer) {
      clearTimeout(session.detachTimer);
    }

    session.detachedAt = Date.now();
    session.detachTimer = setTimeout(() => {
      this.killSession(id);
    }, gracePeriodMs);

    return true;
  }

  public reattachSession(id: string): PtySession | undefined {
    const session = this.sessions.get(id);
    if (!session) return undefined;

    if (session.detachTimer) {
      clearTimeout(session.detachTimer);
      session.detachTimer = null;
    }
    session.detachedAt = null;
    return session;
  }

  public getAllSessions(): PtySession[] {
    return Array.from(this.sessions.values());
  }

  public listSessions(): Array<{ id: string; agent: string; fellBack: boolean; resolvedCommand: string }> {
    const list: Array<{ id: string; agent: string; fellBack: boolean; resolvedCommand: string }> = [];
    for (const [id, session] of this.sessions.entries()) {
      list.push({
        id,
        agent: session.agent,
        fellBack: session.fellBack,
        resolvedCommand: session.resolvedCommand,
      });
    }
    return list;
  }

  public getScrollback(id: string, maxItems: number = 50): string {
    const session = this.sessions.get(id);
    if (!session) return '';
    const raw = session.scrollback.slice(-maxItems).join('');
    return raw.replace(/\u001b\[[0-9;]*[a-zA-Z]/g, '');
  }

  public resize(id: string, cols: number, rows: number): void {
    if (cols > 0 && rows > 0) {
      const session = this.sessions.get(id);
      if (session) {
        session.shell.resize(cols, rows);
      }
    }
  }

  public killSession(id: string): void {
    const session = this.sessions.get(id);
    if (session) {
      this.sessions.delete(id);
      try {
        session.shell.kill();
      } catch (e) {
        // ignore if already killed
      }
    }
  }
}
