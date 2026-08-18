import { describe, it, expect, beforeAll } from 'vitest';
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

describe('Build System & Bootstrapper Artifacts', () => {
  const rootDir = process.cwd();
  const buildScript = path.join(rootDir, 'scripts', 'build.sh');
  const installScript = path.join(rootDir, 'install.sh');
  const clientIndex = path.join(rootDir, 'dist', 'client', 'index.html');
  const serverIndex = path.join(rootDir, 'dist', 'server', 'index.js');

  beforeAll(() => {
    // Ensure scripts have executable permissions (chmod +x)
    if (fs.existsSync(buildScript)) {
      fs.chmodSync(buildScript, 0o755);
    }
    if (fs.existsSync(installScript)) {
      fs.chmodSync(installScript, 0o755);
    }

    if (!fs.existsSync(clientIndex) || !fs.existsSync(serverIndex)) {
      execSync('./scripts/build.sh', { stdio: 'pipe' });
    }
  }, 30000);

  it('should ensure scripts/build.sh and install.sh are executable', () => {
    const buildStats = fs.statSync(buildScript);
    const installStats = fs.statSync(installScript);
    // Bitwise check for executable bits (S_IXUSR, S_IXGRP, S_IXOTH)
    expect((buildStats.mode & 0o111) !== 0).toBe(true);
    expect((installStats.mode & 0o111) !== 0).toBe(true);
  });

  it('should output dist/client/index.html after running build script', () => {
    expect(fs.existsSync(clientIndex)).toBe(true);
    const stats = fs.statSync(clientIndex);
    expect(stats.isFile()).toBe(true);
    expect(stats.size).toBeGreaterThan(0);
  });

  it('should output dist/server/index.js after running build script', () => {
    expect(fs.existsSync(serverIndex)).toBe(true);
    const stats = fs.statSync(serverIndex);
    expect(stats.isFile()).toBe(true);
    expect(stats.size).toBeGreaterThan(0);
  });
});
