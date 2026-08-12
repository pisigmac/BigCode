import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

export interface ContextPackage {
  cwd: string;
  timestamp: string;
  files: string[];
  gitStatus: string;
  gitDiff: string;
  lastError: string;
  errorLogs: string[];
}

export class ContextWatcher {
  private static errorBuffer: string[] = [];
  private static maxErrorBuffer = 20;

  /**
   * Record a terminal output chunk or error log message into the context buffer
   */
  public static recordError(log: string): void {
    if (!log || typeof log !== 'string') return;
    
    // Check if log contains common error indicators or keep log line
    const isError = /error|fail|exception|fatal|uncaught|warning|err|stack/i.test(log);
    if (isError) {
      const trimmed = log.trim();
      if (trimmed) {
        this.errorBuffer.push(trimmed);
        if (this.errorBuffer.length > this.maxErrorBuffer) {
          this.errorBuffer.shift();
        }
      }
    }
  }

  /**
   * Clear recorded error logs
   */
  public static clearErrors(): void {
    this.errorBuffer = [];
  }

  /**
   * Get recorded error logs
   */
  public static getErrorLogs(): string[] {
    return [...this.errorBuffer];
  }

  /**
   * Extract complete workspace context state including directory contents, git status/diff, and terminal error logs
   */
  public static getWorkspaceState(cwd: string): ContextPackage {
    const validCwd = fs.existsSync(cwd) ? cwd : process.cwd();
    
    const files = ContextWatcher.getDirectoryState(validCwd);
    const gitStatus = ContextWatcher.getGitStatus(validCwd);
    const gitDiff = ContextWatcher.getGitDiff(validCwd);
    const errorLogs = ContextWatcher.getErrorLogs();
    const lastError = errorLogs.length > 0 ? errorLogs[errorLogs.length - 1] : '';

    return {
      cwd: validCwd,
      timestamp: new Date().toISOString(),
      files,
      gitStatus,
      gitDiff,
      lastError,
      errorLogs,
    };
  }

  /**
   * Instance wrapper method for getWorkspaceState
   */
  public getWorkspaceState(cwd: string): ContextPackage {
    return ContextWatcher.getWorkspaceState(cwd);
  }

  private static getDirectoryState(cwd: string): string[] {
    try {
      const entries = fs.readdirSync(cwd, { withFileTypes: true });
      return entries
        .filter((entry) => !entry.name.startsWith('.') && entry.name !== 'node_modules' && entry.name !== 'dist')
        .map((entry) => (entry.isDirectory() ? `${entry.name}/` : entry.name))
        .slice(0, 30);
    } catch (err: any) {
      return [`Error reading directory: ${err?.message || String(err)}`];
    }
  }

  private static getGitStatus(cwd: string): string {
    try {
      const gitDir = path.join(cwd, '.git');
      if (!fs.existsSync(gitDir)) {
        return 'Not a git repository';
      }
      const output = execSync('git status --short', {
        cwd,
        encoding: 'utf-8',
        timeout: 3000,
        stdio: ['ignore', 'pipe', 'ignore'],
      });
      return output.trim() || 'Clean working tree';
    } catch (err: any) {
      return `Git status error: ${err?.message || String(err)}`;
    }
  }

  private static getGitDiff(cwd: string): string {
    try {
      const gitDir = path.join(cwd, '.git');
      if (!fs.existsSync(gitDir)) {
        return '';
      }
      const output = execSync('git diff --stat', {
        cwd,
        encoding: 'utf-8',
        timeout: 3000,
        stdio: ['ignore', 'pipe', 'ignore'],
      });
      return output.trim() || 'No uncommitted changes';
    } catch (err: any) {
      return `Git diff error: ${err?.message || String(err)}`;
    }
  }
}
