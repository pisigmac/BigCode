import React, { useEffect, useState } from 'react';
import { authFetch } from '../utils/auth.ts';
import type { SessionTarget, TargetKind } from '../../server/hostTarget.ts';

interface AddTargetModalProps {
  onClose: () => void;
  onAdd: (target: SessionTarget, agent: string) => void;
  agents: Array<{ id: string; displayName: string; available?: boolean }>;
}

export const AddTargetModal: React.FC<AddTargetModalProps> = ({ onClose, onAdd, agents }) => {
  const [kind, setKind] = useState<TargetKind>('ssh');
  const [host, setHost] = useState('');
  const [user, setUser] = useState('');
  const [port, setPort] = useState('22');
  const [container, setContainer] = useState('');
  const [namespace, setNamespace] = useState('default');
  const [pod, setPod] = useState('');
  const [agent, setAgent] = useState('bash');
  const [containers, setContainers] = useState<Array<{ name: string; image: string; status: string }>>([]);
  const [pods, setPods] = useState<Array<{ name: string; status: string }>>([]);
  const [hint, setHint] = useState('');

  useEffect(() => {
    if (kind === 'docker') {
      authFetch('/api/targets/docker')
        .then((r) => r.json())
        .then((d) => {
          setContainers(d.containers || []);
          if (d.error) setHint(d.error);
        })
        .catch(() => setHint('docker list failed'));
    }
    if (kind === 'k8s') {
      authFetch(`/api/targets/k8s?namespace=${encodeURIComponent(namespace)}`)
        .then((r) => r.json())
        .then((d) => {
          setPods(d.pods || []);
          if (d.error) setHint(d.error);
        })
        .catch(() => setHint('kubectl list failed'));
    }
  }, [kind, namespace]);

  const submit = () => {
    if (kind === 'ssh' && !host.trim()) return setHint('Host is required');
    if (kind === 'docker' && !container.trim()) return setHint('Container is required');
    if (kind === 'k8s' && !pod.trim()) return setHint('Pod is required');
    const target: SessionTarget = {
      kind,
      host: host.trim() || undefined,
      user: user.trim() || undefined,
      port: kind === 'ssh' ? Number(port) || 22 : undefined,
      container: container.trim() || undefined,
      namespace: namespace.trim() || 'default',
      pod: pod.trim() || undefined,
    };
    onAdd(target, agent);
  };

  return (
    <div className="interceptor-modal-overlay" onClick={onClose}>
      <div className="interceptor-modal-container" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
        <div className="interceptor-modal-header">
          <h3 style={{ color: 'var(--text-heading)' }}>Remote pane</h3>
          <button type="button" className="pane-icon-btn" onClick={onClose}>✕</button>
        </div>
        <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
          Spawns ssh / docker exec / kubectl exec in a real PTY. Guard shims stay on this machine — remote hosts are not wrapped.
        </p>
        <div style={{ display: 'flex', gap: 8, margin: '8px 0' }}>
          {(['ssh', 'docker', 'k8s'] as TargetKind[]).map((k) => (
            <button key={k} type="button" className={`btn-action ${kind === k ? 'primary' : ''}`} onClick={() => setKind(k)}>
              {k}
            </button>
          ))}
        </div>
        {kind === 'ssh' && (
          <>
            <label className="target-label">user@host</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input className="pin-input" placeholder="user" value={user} onChange={(e) => setUser(e.target.value)} />
              <input className="pin-input" placeholder="host" value={host} onChange={(e) => setHost(e.target.value)} />
              <input className="pin-input" placeholder="22" value={port} onChange={(e) => setPort(e.target.value)} style={{ width: 72 }} />
            </div>
          </>
        )}
        {kind === 'docker' && (
          <>
            <label className="target-label">container</label>
            <input className="pin-input" placeholder="name or id" value={container} onChange={(e) => setContainer(e.target.value)} />
            {containers.length > 0 && (
              <select className="pin-select" value={container} onChange={(e) => setContainer(e.target.value)}>
                <option value="">Select running container…</option>
                {containers.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name} · {c.image} · {c.status}
                  </option>
                ))}
              </select>
            )}
          </>
        )}
        {kind === 'k8s' && (
          <>
            <label className="target-label">namespace / pod</label>
            <input className="pin-input" placeholder="default" value={namespace} onChange={(e) => setNamespace(e.target.value)} />
            <input className="pin-input" placeholder="pod name" value={pod} onChange={(e) => setPod(e.target.value)} />
            {pods.length > 0 && (
              <select className="pin-select" value={pod} onChange={(e) => setPod(e.target.value)}>
                <option value="">Select pod…</option>
                {pods.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.name} · {p.status}
                  </option>
                ))}
              </select>
            )}
          </>
        )}
        <label className="target-label">remote command</label>
        <select className="pin-select" value={agent} onChange={(e) => setAgent(e.target.value)}>
          <option value="bash">login shell</option>
          {agents.filter((a) => a.id !== 'bash').map((a) => (
            <option key={a.id} value={a.id}>
              {a.id}
            </option>
          ))}
        </select>
        {hint && <div style={{ color: 'var(--accent-amber)', fontSize: 12 }}>{hint}</div>}
        <div className="interceptor-modal-actions">
          <button type="button" className="btn-deny" onClick={onClose}>Cancel</button>
          <button type="button" className="btn-primary" onClick={submit}>Open pane</button>
        </div>
      </div>
    </div>
  );
};
