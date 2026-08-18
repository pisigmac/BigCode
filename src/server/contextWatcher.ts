import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export interface ContextPackage {
  cwd: string;
  timestamp: string;
  files: string[];
  gitStatus: string;
  gitDiff: string;
  lastError: string;
  errorLogs: string[];
}

interface CachedResult<T> {
  data: T;
  timestamp: number;
}

export class ContextWatcher {
  private static errorBuffer: string[] = [];
  private static maxErrorBuffer = 20;
  private static cache = new Map<string, CachedResult<ContextPackage>>();
  private static CACHE_TTL_MS = 2000;

  /**
   * Record a terminal output chunk or error log message into the context buffer
   */
  public static recordError(log: string): void {
    if (!log || typeof log !== 'string') return;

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
   * Non-blocking asynchronous workspace state extractor with result caching
   */
  public static async getWorkspaceStateAsync(cwd: string): Promise<ContextPackage> {
    const validCwd = fs.existsSync(cwd) ? cwd : process.cwd();
    const now = Date.now();

    const cached = this.cache.get(validCwd);
    if (cached && now - cached.timestamp < this.CACHE_TTL_MS) {
      const errorLogs = ContextWatcher.getErrorLogs();
      const lastError = errorLogs.length > 0 ? errorLogs[errorLogs.length - 1] : '';
      return {
        ...cached.data,
        timestamp: new Date().toISOString(),
        errorLogs,
        lastError,
      };
    }

    const [files, gitStatus, gitDiff] = await Promise.all([
      ContextWatcher.getDirectoryStateAsync(validCwd),
      ContextWatcher.getGitStatusAsync(validCwd),
      ContextWatcher.getGitDiffAsync(validCwd),
    ]);

    const errorLogs = ContextWatcher.getErrorLogs();
    const lastError = errorLogs.length > 0 ? errorLogs[errorLogs.length - 1] : '';

    const pkg: ContextPackage = {
      cwd: validCwd,
      timestamp: new Date().toISOString(),
      files,
      gitStatus,
      gitDiff,
      lastError,
      errorLogs,
    };

    this.cache.set(validCwd, { data: pkg, timestamp: now });
    return pkg;
  }

  /**
   * Synchronous fallback wrapper for getWorkspaceState
   */
  public static getWorkspaceState(cwd: string): ContextPackage {
    const validCwd = fs.existsSync(cwd) ? cwd : process.cwd();
    const cached = this.cache.get(validCwd);
    if (cached) {
      const errorLogs = ContextWatcher.getErrorLogs();
      const lastError = errorLogs.length > 0 ? errorLogs[errorLogs.length - 1] : '';
      return {
        ...cached.data,
        timestamp: new Date().toISOString(),
        errorLogs,
        lastError,
      };
    }

    const files = ContextWatcher.getDirectoryStateSync(validCwd);
    const gitStatus = 'Git status pending (Async background execution enabled)';
    const gitDiff = 'Git diff pending (Async background execution enabled)';
    const errorLogs = ContextWatcher.getErrorLogs();
    const lastError = errorLogs.length > 0 ? errorLogs[errorLogs.length - 1] : '';

    // Trigger async population in background
    ContextWatcher.getWorkspaceStateAsync(validCwd).catch(() => {});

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

  public async getWorkspaceStateAsync(cwd: string): Promise<ContextPackage> {
    return ContextWatcher.getWorkspaceStateAsync(cwd);
  }

  private static getDirectoryStateSync(cwd: string): string[] {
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

  private static async getDirectoryStateAsync(cwd: string): Promise<string[]> {
    try {
      const entries = await fs.promises.readdir(cwd, { withFileTypes: true });
      return entries
        .filter((entry) => !entry.name.startsWith('.') && entry.name !== 'node_modules' && entry.name !== 'dist')
        .map((entry) => (entry.isDirectory() ? `${entry.name}/` : entry.name))
        .slice(0, 30);
    } catch (err: any) {
      return [`Error reading directory: ${err?.message || String(err)}`];
    }
  }

  private static async getGitStatusAsync(cwd: string): Promise<string> {
    try {
      const gitDir = path.join(cwd, '.git');
      if (!fs.existsSync(gitDir)) {
        return 'Not a git repository';
      }
      const { stdout } = await execAsync('git status --short', {
        cwd,
        encoding: 'utf-8',
        timeout: 3000,
      });
      return stdout.trim() || 'Clean working tree';
    } catch (err: any) {
      return `Git status error: ${err?.message || String(err)}`;
    }
  }

  private static async getGitDiffAsync(cwd: string): Promise<string> {
    try {
      const gitDir = path.join(cwd, '.git');
      if (!fs.existsSync(gitDir)) {
        return '';
      }
      const { stdout } = await execAsync('git diff --stat', {
        cwd,
        encoding: 'utf-8',
        timeout: 3000,
      });
      return stdout.trim() || 'No uncommitted changes';
    } catch (err: any) {
      return `Git diff error: ${err?.message || String(err)}`;
    }
  }
}
