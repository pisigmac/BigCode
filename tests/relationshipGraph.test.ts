import { describe, it, expect } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  parseImports,
  parseGitStatus,
  collectMentions,
  resolveImport,
  walkCodeFiles,
  buildRelationshipGraph,
} from '../src/server/relationshipGraph.js';

describe('relationship graph', () => {
  it('parses JS/TS imports and requires', () => {
    const src = `
      import React from 'react';
      import { Foo } from './foo';
      export { Bar } from '../bar';
      const x = require('./legacy');
    `;
    const specs = parseImports(src, '.ts');
    expect(specs).toContain('./foo');
    expect(specs).toContain('../bar');
    expect(specs).toContain('./legacy');
    expect(specs).toContain('react');
  });

  it('parses git status short format', () => {
    const map = parseGitStatus(' M src/a.ts\n?? new.py\nA  added.go\n');
    expect(map.get('src/a.ts')).toBe('modified');
    expect(map.get('new.py')).toBe('untracked');
    expect(map.get('added.go')).toBe('added');
  });

  it('attaches pin and log mentions by filename', () => {
    const mentions = collectMentions('src/server/sso.ts', [
      { kind: 'pin', source: 'note', text: 'Look at sso.ts device flow' },
      { kind: 'HANDOFF', source: 'handoff', text: 'nope' },
    ]);
    expect(mentions.length).toBe(1);
    expect(mentions[0].kind).toBe('pin');
  });

  it('resolves relative imports against an index', () => {
    const root = '/repo';
    const index = new Map([['src/foo.ts', '/repo/src/foo.ts']]);
    const hit = resolveImport('/repo/src/bar.ts', './foo', index, root);
    expect(hit).toBe('src/foo.ts');
  });

  it('walks a temp workspace and links local imports', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bigcode-graph-'));
    fs.mkdirSync(path.join(dir, 'src'));
    fs.writeFileSync(path.join(dir, 'src/a.ts'), `import { b } from './b';\nexport const a = 1;\n`);
    fs.writeFileSync(path.join(dir, 'src/b.ts'), `export const b = 2;\n`);
    const files = walkCodeFiles(dir);
    expect(files.some((f) => f.endsWith('a.ts'))).toBe(true);

    const graph = await buildRelationshipGraph(dir, {
      pins: [{ id: '1', title: 'note', content: 'see src/a.ts' }],
      events: [],
    });
    const a = graph.nodes.find((n) => n.path === 'src/a.ts');
    const b = graph.nodes.find((n) => n.path === 'src/b.ts');
    expect(a?.imports).toContain('src/b.ts');
    expect(b?.importers).toContain('src/a.ts');
    expect(a?.mentions.length).toBeGreaterThan(0);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
