import React, { useEffect, useMemo, useState } from 'react';
import { authFetch } from '../utils/auth.ts';

export interface FileNode {
  path: string;
  name: string;
  type: 'file' | 'dir';
  status?: 'modified' | 'added' | 'untracked' | 'clean';
  children?: FileNode[];
}

interface GraphNode {
  path: string;
  name: string;
  ext: string;
  status: string;
  imports: string[];
  importers: string[];
  mentions: Array<{ kind: string; source: string; excerpt: string }>;
}

interface GraphPayload {
  cwd: string;
  branch: string;
  nodes: GraphNode[];
  truncated: boolean;
}

interface FileContext {
  file: GraphNode | null;
  imports: GraphNode[];
  importers: GraphNode[];
  gitHunk: string;
  mentions: Array<{ kind: string; source: string; excerpt: string }>;
}

interface RelationshipMapProps {
  onClose: () => void;
}

const statusColor = (status?: string) => {
  switch (status) {
    case 'modified':
      return '#e3b341';
    case 'added':
      return '#3fb950';
    case 'untracked':
      return '#a371f7';
    case 'deleted':
      return '#f85149';
    default:
      return '#8b949e';
  }
};

export const RelationshipMap: React.FC<RelationshipMapProps> = ({ onClose }) => {
  const [graph, setGraph] = useState<GraphPayload | null>(null);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [ctx, setCtx] = useState<FileContext | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await authFetch('/api/graph');
        const data = await res.json();
        if (!data.success) {
          setError(data.error || 'Failed to build graph');
          return;
        }
        setGraph(data.graph);
        const firstDirty = (data.graph.nodes as GraphNode[]).find((n) => n.status !== 'clean');
        const first = firstDirty || data.graph.nodes[0];
        if (first) setSelected(first.path);
      } catch (e: any) {
        setError(e?.message || 'Failed to build graph');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  useEffect(() => {
    if (!selected) {
      setCtx(null);
      return;
    }
    let cancelled = false;
    authFetch(`/api/graph/file?path=${encodeURIComponent(selected)}`)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && data.success) setCtx(data.context);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [selected]);

  const filtered = useMemo(() => {
    const nodes = graph?.nodes || [];
    const q = query.trim().toLowerCase();
    if (!q) return nodes.slice(0, 200);
    return nodes.filter((n) => n.path.toLowerCase().includes(q)).slice(0, 200);
  }, [graph, query]);

  return (
    <div
      className="relationship-map-overlay"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(10, 13, 20, 0.85)',
        backdropFilter: 'blur(6px)',
        zIndex: 1000,
        display: 'flex',
        flexDirection: 'column',
        padding: 24,
        color: '#e6edf3',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 20, color: '#58a6ff' }}>Relationship map</h2>
          <div style={{ fontSize: 12, color: '#8b949e', marginTop: 4 }}>
            {graph
              ? `${graph.nodes.length} files · ${graph.branch}${graph.truncated ? ' · truncated' : ''} · imports + git + pins/logs`
              : 'Building workspace graph…'}
          </div>
        </div>
        <button
          onClick={onClose}
          style={{
            background: '#21262d',
            border: '1px solid #30363d',
            color: '#c9d1d9',
            padding: '8px 16px',
            borderRadius: 6,
            cursor: 'pointer',
          }}
        >
          Close ✕
        </button>
      </div>

      {error ? <div style={{ color: '#f85149', marginBottom: 12 }}>{error}</div> : null}

      <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr 1fr', gap: 16, flexGrow: 1, minHeight: 0 }}>
        <div style={{ background: '#161b22', border: '1px solid #30363d', borderRadius: 8, padding: 12, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter files…"
            style={{
              background: '#0d1117',
              border: '1px solid #30363d',
              color: '#c9d1d9',
              borderRadius: 6,
              padding: '8px 10px',
              marginBottom: 10,
            }}
          />
          <div style={{ overflow: 'auto', flex: 1 }}>
            {loading && <div style={{ color: '#8b949e', fontSize: 12 }}>Scanning workspace…</div>}
            {filtered.map((node) => (
              <button
                key={node.path}
                onClick={() => setSelected(node.path)}
                style={{
                  display: 'block',
                  width: '100%',
                  textAlign: 'left',
                  background: selected === node.path ? 'rgba(56,139,253,0.15)' : 'transparent',
                  border: 'none',
                  color: '#c9d1d9',
                  padding: '6px 8px',
                  borderRadius: 4,
                  cursor: 'pointer',
                  fontSize: 12,
                }}
              >
                <span style={{ color: statusColor(node.status), marginRight: 6 }}>●</span>
                {node.path}
              </button>
            ))}
          </div>
        </div>

        <div style={{ background: '#161b22', border: '1px solid #30363d', borderRadius: 8, padding: 16, overflow: 'auto' }}>
          <h3 style={{ margin: '0 0 12px', fontSize: 13, color: '#8b949e' }}>IMPORT GRAPH</h3>
          {ctx?.file ? (
            <>
              <div style={{ fontWeight: 600, marginBottom: 12 }}>
                {ctx.file.path}{' '}
                <span style={{ color: statusColor(ctx.file.status), fontSize: 11 }}>{ctx.file.status}</span>
              </div>
              <div style={{ fontSize: 12, color: '#8b949e', marginBottom: 6 }}>Imports ({ctx.imports.length})</div>
              {ctx.imports.length === 0 && <div style={{ fontSize: 12, color: '#8b949e' }}>No local imports resolved.</div>}
              {ctx.imports.map((n) => (
                <div key={n.path} style={{ fontSize: 12, cursor: 'pointer', padding: '3px 0' }} onClick={() => setSelected(n.path)}>
                  → {n.path}
                </div>
              ))}
              <div style={{ fontSize: 12, color: '#8b949e', margin: '14px 0 6px' }}>Imported by ({ctx.importers.length})</div>
              {ctx.importers.length === 0 && <div style={{ fontSize: 12, color: '#8b949e' }}>Nothing in-repo imports this file.</div>}
              {ctx.importers.map((n) => (
                <div key={n.path} style={{ fontSize: 12, cursor: 'pointer', padding: '3px 0' }} onClick={() => setSelected(n.path)}>
                  ← {n.path}
                </div>
              ))}
            </>
          ) : (
            <div style={{ color: '#8b949e', fontSize: 13 }}>Select a file.</div>
          )}
        </div>

        <div style={{ background: '#161b22', border: '1px solid #30363d', borderRadius: 8, padding: 16, overflow: 'auto' }}>
          <h3 style={{ margin: '0 0 12px', fontSize: 13, color: '#8b949e' }}>CONTEXT (git + pins + logs)</h3>
          {ctx?.mentions && ctx.mentions.length > 0 && (
            <div style={{ marginBottom: 12 }}>
              {ctx.mentions.map((m, i) => (
                <div key={i} style={{ fontSize: 12, marginBottom: 8, background: '#0d1117', padding: 8, borderRadius: 6 }}>
                  <div style={{ color: '#58a6ff' }}>{m.kind} · {m.source}</div>
                  <div style={{ color: '#8b949e', whiteSpace: 'pre-wrap' }}>{m.excerpt}</div>
                </div>
              ))}
            </div>
          )}
          <pre
            style={{
              margin: 0,
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              fontSize: 11,
              color: '#8b949e',
              whiteSpace: 'pre-wrap',
            }}
          >
            {ctx?.gitHunk || 'No uncommitted diff for this file.'}
          </pre>
        </div>
      </div>
    </div>
  );
};

export default RelationshipMap;
