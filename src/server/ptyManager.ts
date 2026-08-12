import pty from 'node-pty';
import os from 'os';

export interface PtySession {
  id: string;
  shell: pty.IPty;
  agent: string;
}

export class PtyManager {
  private sessions = new Map<string, PtySession>();

  public createSession(
    id: string,
    agent: string,
    cwd: string,
    onExit?: (exitInfo: { exitCode: number; signal?: number }) => void
  ): PtySession {
    if (this.sessions.has(id)) {
      this.killSession(id);
    }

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
