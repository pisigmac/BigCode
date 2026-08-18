import fs from 'fs';
import { getBigCodeFilePath } from './paths.js';

export class CommandInterceptor {
  private static dangerousPatterns: RegExp[] = [
    /\brm\s+(-[a-zA-Z]*[rf][a-zA-Z]*|--recursive|--force)\b/i,
    /\brm\s+-[a-zA-Z]*r/i,
    /\bdrop\s+(database|table|schema)\b/i,
    /\btruncate\s+table\b/i,
    /\bnpm\s+(install|i)\b/i,
    /\byarn\s+(add|install)\b/i,
    /\bpnpm\s+(add|install)\b/i,
    /\bpip\s+install\b/i,
    /\bsudo\b/i,
    /\bmkfs\b/i,
    /\bdd\s+if=/i,
    /\bgit\s+reset\s+--hard\b/i,
    /\bgit\s+push\s+.*(--force|-f)\b/i,
    /\bgit\s+clean\s+-[a-zA-Z]*f/i,
    /\bchmod\s+.*-R\b/i,
  ];

  private static customRules: string[] = [];

  public static rulesPath(): string {
    return getBigCodeFilePath('interceptor-rules.json');
  }

  public static loadCustomRules(): string[] {
    try {
      const raw = fs.readFileSync(this.rulesPath(), 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        this.customRules = parsed.filter((r) => typeof r === 'string' && r.trim());
      }
    } catch {
      // missing file is fine
    }
    return this.getCustomRules();
  }

  private static saveCustomRules(): void {
    if (process.env.VITEST || process.env.NODE_ENV === 'test') return;
    try {
      fs.writeFileSync(this.rulesPath(), JSON.stringify(this.customRules, null, 2), { mode: 0o600 });
    } catch {
      // ignore unwritable data dir
    }
  }

  public static addCustomRule(patternStr: string): boolean {
    if (!patternStr || typeof patternStr !== 'string') return false;
    const trimmed = patternStr.trim();
    if (!trimmed || this.customRules.includes(trimmed)) return false;
    try {
      new RegExp(trimmed, 'i');
      this.customRules.push(trimmed);
      this.saveCustomRules();
      return true;
    } catch (e) {
      return false;
    }
  }

  public static removeCustomRule(patternStr: string): boolean {
    const idx = this.customRules.indexOf(patternStr);
    if (idx !== -1) {
      this.customRules.splice(idx, 1);
      this.saveCustomRules();
      return true;
    }
    return false;
  }

  public static getCustomRules(): string[] {
    return [...this.customRules];
  }

  public static isDangerous(input: string): boolean {
    if (!input || typeof input !== 'string') {
      return false;
    }
    const cleanInput = input.trim();
    const defaultMatch = this.dangerousPatterns.some((pattern) => pattern.test(cleanInput));
    if (defaultMatch) return true;

    return this.customRules.some((rule) => {
      try {
        return new RegExp(rule, 'i').test(cleanInput);
      } catch (e) {
        return false;
      }
    });
  }

  public isDangerous(input: string): boolean {
    return CommandInterceptor.isDangerous(input);
  }
}

export default CommandInterceptor;
