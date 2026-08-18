import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

const SKIP_DIRS = new Set([
  'node_modules', 'dist', 'build', '.git', '.next', 'coverage',
  'vendor', '__pycache__', '.venv', 'venv', 'target',
]);

const CODE_EXTS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs',
  '.py', '.go', '.rs', '.java',
]);

const MAX_FILES = 400;
const MAX_FILE_BYTES = 200_000;

export type GitFileStatus = 'modified' | 'added' | 'untracked' | 'deleted' | 'clean';

export interface GraphNode {
  path: string;
  name: string;
  ext: string;
  status: GitFileStatus;
  imports: string[];
  importers: string[];
  mentions: Mention[];
}

export interface Mention {
  kind: string;
  source: string;
  excerpt: string;
}

export interface RelationshipGraph {
  cwd: string;
  branch: string;
  nodes: GraphNode[];
  generatedAt: string;
  truncated: boolean;
}

export interface FileContext {
  file: GraphNode | null;
  imports: GraphNode[];
  importers: GraphNode[];
  gitHunk: string;
  mentions: Mention[];
}

function shouldSkipDir(name: string): boolean {
  return name.startsWith('.') || SKIP_DIRS.has(name);
}

export function walkCodeFiles(root: string, maxFiles = MAX_FILES): string[] {
  const out: string[] = [];
  const stack = [root];
  while (stack.length && out.length < maxFiles) {
    const dir = stack.pop() as string;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (out.length >= maxFiles) break;
      if (entry.isDirectory()) {
        if (!shouldSkipDir(entry.name)) stack.push(path.join(dir, entry.name));
        continue;
      }
      if (!entry.isFile()) continue;
      const ext = path.extname(entry.name).toLowerCase();
      if (!CODE_EXTS.has(ext)) continue;
      out.push(path.join(dir, entry.name));
    }
  }
  return out;
}

export function parseImports(source: string, ext: string): string[] {
  const specs = new Set<string>();
  if (['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'].includes(ext)) {
    const re = /(?:import|export)\s+(?:type\s+)?(?:[\w*\s{},]+from\s+)?['"]([^'"]+)['"]|require\(\s*['"]([^'"]+)['"]\s*\)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(source))) {
      const spec = m[1] || m[2];
      if (spec) specs.add(spec);
    }
  } else if (ext === '.py') {
    const re = /^\s*(?:from\s+([\w.]+)\s+import|import\s+([\w.]+))/gm;
    let m: RegExpExecArray | null;
    while ((m = re.exec(source))) {
      const spec = m[1] || m[2];
      if (spec) specs.add(spec);
    }
  } else if (ext === '.go') {
    const block = source.match(/import\s*\(([\s\S]*?)\)/);
    if (block) {
      for (const line of block[1].split('\n')) {
        const q = line.match(/"([^"]+)"/);
        if (q) specs.add(q[1]);
      }
    }
    const single = source.matchAll(/import\s+(?:[\w.]+\s+)?"([^"]+)"/g);
    for (const m of single) specs.add(m[1]);
  }
  return [...specs];
}

export function resolveImport(fromFile: string, spec: string, index: Map<string, string>, root: string): string | null {
  if (!spec.startsWith('.') && !spec.startsWith('/')) return null;
  const base = path.resolve(path.dirname(fromFile), spec);
  const candidates = [
    base,
    base + '.ts',
    base + '.tsx',
    base + '.js',
    base + '.jsx',
    base + '.mjs',
    path.join(base, 'index.ts'),
    path.join(base, 'index.tsx'),
    path.join(base, 'index.js'),
    base + '.py',
    base + '.go',
  ];
  for (const c of candidates) {
    const rel = toPosix(path.relative(root, c));
    if (index.has(rel)) return rel;
  }
  return null;
}

export function parseGitStatus(short: string): Map<string, GitFileStatus> {
  const map = new Map<string, GitFileStatus>();
  for (const raw of short.split('\n')) {
    const line = raw.trimEnd();
    if (line.length < 4) continue;
    const code = line.slice(0, 2);
    const file = line.slice(3).replace(/ -> .*$/, '').trim();
    if (!file) continue;
    let status: GitFileStatus = 'modified';
    if (code.includes('?')) status = 'untracked';
    else if (code.includes('A')) status = 'added';
    else if (code.includes('D')) status = 'deleted';
    else if (code.includes('M') || code.includes('R') || code.includes('U')) status = 'modified';
    map.set(toPosix(file), status);
  }
  return map;
}

export function collectMentions(
  relPath: string,
  items: Array<{ kind: string; source: string; text: string }>
): Mention[] {
  const name = path.basename(relPath);
  const hits: Mention[] = [];
  for (const item of items) {
    if (!item.text) continue;
    if (item.text.includes(relPath) || item.text.includes(name)) {
      hits.push({
        kind: item.kind,
        source: item.source,
        excerpt: item.text.slice(0, 240),
      });
    }
  }
  return hits.slice(0, 12);
}

function toPosix(p: string): string {
  return p.split(path.sep).join('/');
}

export async function buildRelationshipGraph(
  cwd: string,
  extras: { pins?: Array<{ id: string; title: string; content: string }>; events?: Array<{ eventType: string; details: string }> } = {}
): Promise<RelationshipGraph> {
  const root = fs.existsSync(cwd) ? cwd : process.cwd();
  const absFiles = walkCodeFiles(root);
  const truncated = absFiles.length >= MAX_FILES;

  const relFiles = absFiles.map((abs) => toPosix(path.relative(root, abs)));
  const index = new Map<string, string>();
  absFiles.forEach((abs, i) => index.set(relFiles[i], abs));

  let branch = 'unknown';
  let statusMap = new Map<string, GitFileStatus>();
  try {
    const { stdout: br } = await execAsync('git rev-parse --abbrev-ref HEAD', { cwd: root, timeout: 3000 });
    branch = br.trim() || 'unknown';
  } catch { /* not a git repo */ }
  try {
    const { stdout: st } = await execAsync('git status --short', { cwd: root, timeout: 4000 });
    statusMap = parseGitStatus(st);
  } catch { /* ignore */ }

  const mentionItems: Array<{ kind: string; source: string; text: string }> = [];
  for (const pin of extras.pins || []) {
    mentionItems.push({ kind: 'pin', source: pin.title || pin.id, text: `${pin.title}\n${pin.content}` });
  }
  for (const ev of extras.events || []) {
    mentionItems.push({ kind: ev.eventType || 'event', source: ev.eventType || 'event', text: ev.details || '' });
  }

  const importSpecs = new Map<string, string[]>();
  for (const rel of relFiles) {
    const abs = index.get(rel) as string;
    let source = '';
    try {
      const stat = fs.statSync(abs);
      if (stat.size > MAX_FILE_BYTES) {
        importSpecs.set(rel, []);
        continue;
      }
      source = fs.readFileSync(abs, 'utf-8');
    } catch {
      importSpecs.set(rel, []);
      continue;
    }
    const specs = parseImports(source, path.extname(rel).toLowerCase());
    const resolved: string[] = [];
    for (const spec of specs) {
      const target = resolveImport(abs, spec, index, root);
      if (target && target !== rel) resolved.push(target);
    }
    importSpecs.set(rel, [...new Set(resolved)]);
  }

  const importers = new Map<string, string[]>();
  for (const [from, tos] of importSpecs) {
    for (const to of tos) {
      const list = importers.get(to) || [];
      list.push(from);
      importers.set(to, list);
    }
  }

  const nodes: GraphNode[] = relFiles.map((rel) => ({
    path: rel,
    name: path.basename(rel),
    ext: path.extname(rel),
    status: statusMap.get(rel) || 'clean',
    imports: importSpecs.get(rel) || [],
    importers: importers.get(rel) || [],
    mentions: collectMentions(rel, mentionItems),
  }));

  nodes.sort((a, b) => {
    const rank = (s: GitFileStatus) => (s === 'clean' ? 1 : 0);
    return rank(a.status) - rank(b.status) || a.path.localeCompare(b.path);
  });

  return {
    cwd: root,
    branch,
    nodes,
    generatedAt: new Date().toISOString(),
    truncated,
  };
}

export async function getFileContext(cwd: string, relPath: string, graph: RelationshipGraph): Promise<FileContext> {
  const file = graph.nodes.find((n) => n.path === relPath) || null;
  const byPath = new Map(graph.nodes.map((n) => [n.path, n]));
  const imports = (file?.imports || []).map((p) => byPath.get(p)).filter(Boolean) as GraphNode[];
  const importers = (file?.importers || []).map((p) => byPath.get(p)).filter(Boolean) as GraphNode[];

  let gitHunk = '';
  if (file) {
    try {
      const { stdout } = await execAsync(`git diff --unified=3 -- ${JSON.stringify(relPath)}`, {
        cwd: fs.existsSync(cwd) ? cwd : process.cwd(),
        timeout: 4000,
      });
      gitHunk = stdout.trim();
      if (!gitHunk) {
        const { stdout: cached } = await execAsync(`git diff --cached --unified=3 -- ${JSON.stringify(relPath)}`, {
          cwd: fs.existsSync(cwd) ? cwd : process.cwd(),
          timeout: 4000,
        });
        gitHunk = cached.trim();
      }
    } catch {
      gitHunk = '';
    }
  }

  return {
    file,
    imports,
    importers,
    gitHunk,
    mentions: file?.mentions || [],
  };
}
