import React, { useState } from 'react';
import { type SessionTarget } from '../../server/hostTarget.ts';

export interface MultiHostModalProps {
  onClose: () => void;
  onConnect: (target: SessionTarget, title: string, agent: string) => void;
  availableAgents: Array<{ id: string; displayName: string }>;
}

export const MultiHostModal: React.FC<MultiHostModalProps> = ({
  onClose,
  onConnect,
  availableAgents,
}) => {
  const [kind, setKind] = useState<'local' | 'ssh' | 'docker' | 'k8s'>('ssh');
  const [title, setTitle] = useState('');
  const [agent, setAgent] = useState('bash');

  // SSH Fields
  const [sshHost, setSshHost] = useState('');
  const [sshUser, setSshUser] = useState('ubuntu');
  const [sshPort, setSshPort] = useState('22');
  const [sshShell, setSshShell] = useState('bash');

  // Docker Fields
  const [dockerContainer, setDockerContainer] = useState('');
  const [dockerShell, setDockerShell] = useState('bash');

  // K8s Fields
  const [k8sPod, setK8sPod] = useState('');
  const [k8sNamespace, setK8sNamespace] = useState('default');
  const [k8sContainer, setK8sContainer] = useState('');
  const [k8sShell, setK8sShell] = useState('bash');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    let target: SessionTarget = { kind: 'local' };
    let calculatedTitle = title;

    if (kind === 'ssh') {
      target = {
        kind: 'ssh',
        host: sshHost,
        user: sshUser || undefined,
        port: sshPort ? Number(sshPort) : undefined,
        remoteShell: sshShell || undefined,
      };
      if (!calculatedTitle) {
        calculatedTitle = `SSH: ${sshUser || 'user'}@${sshHost}`;
      }
    } else if (kind === 'docker') {
      target = {
        kind: 'docker',
        container: dockerContainer,
        remoteShell: dockerShell || undefined,
      };
      if (!calculatedTitle) {
        calculatedTitle = `Docker: ${dockerContainer}`;
      }
    } else if (kind === 'k8s') {
      target = {
        kind: 'k8s',
        pod: k8sPod,
        namespace: k8sNamespace || 'default',
        k8sContainer: k8sContainer || undefined,
        remoteShell: k8sShell || undefined,
      };
      if (!calculatedTitle) {
        calculatedTitle = `K8s: ${k8sNamespace}/${k8sPod}`;
      }
    } else {
      if (!calculatedTitle) {
        calculatedTitle = `Local Terminal`;
      }
    }

    onConnect(target, calculatedTitle, agent);
    onClose();
  };

  return (
    <div className="modal-backdrop" style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.65)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      backdropFilter: 'blur(3px)',
    }}>
      <div className="modal-content" style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-color)',
        borderRadius: '8px',
        padding: '24px',
        width: '520px',
        maxHeight: '90vh',
        overflowY: 'auto',
        boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
      }}>
        <h2 style={{ margin: '0 0 16px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
          🌐 Multi-Host Connection Manager
        </h2>

        <form onSubmit={handleSubmit}>
          {/* Connection Type Tabs */}
          <div style={{
            display: 'flex',
            borderBottom: '1px solid var(--border-color)',
            marginBottom: '20px',
            gap: '8px',
          }}>
            {(['local', 'ssh', 'docker', 'k8s'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setKind(t)}
                style={{
                  padding: '8px 16px',
                  background: kind === t ? 'rgba(56, 139, 253, 0.15)' : 'transparent',
                  border: 'none',
                  borderBottom: kind === t ? '2px solid var(--accent-blue)' : 'none',
                  color: kind === t ? 'var(--accent-blue)' : 'var(--text-muted)',
                  cursor: 'pointer',
                  fontWeight: kind === t ? 'bold' : 'normal',
                  textTransform: 'uppercase',
                  fontSize: '12px',
                }}
              >
                {t === 'k8s' ? 'Kubernetes' : t}
              </button>
            ))}
          </div>

          {/* Title and Agent Selector */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '6px' }}>
                Session Label (Optional)
              </label>
              <input
                type="text"
                className="modal-input"
                placeholder="e.g. Production DB"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '6px' }}>
                Default AI Agent
              </label>
              <select
                className="modal-input"
                value={agent}
                onChange={(e) => setAgent(e.target.value)}
                style={{ width: '100%', padding: '8px', boxSizing: 'border-box', background: 'var(--bg-card)', color: 'var(--text-color)' }}
              >
                {availableAgents.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.displayName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* SSH Configuration */}
          {kind === 'ssh' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '20px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '16px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                    SSH Host / IP *
                  </label>
                  <input
                    type="text"
                    required
                    className="modal-input"
                    placeholder="192.168.1.100 or myserver.com"
                    value={sshHost}
                    onChange={(e) => setSshHost(e.target.value)}
                    style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                    Port
                  </label>
                  <input
                    type="number"
                    className="modal-input"
                    value={sshPort}
                    onChange={(e) => setSshPort(e.target.value)}
                    style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }}
                  />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                    Username
                  </label>
                  <input
                    type="text"
                    className="modal-input"
                    value={sshUser}
                    onChange={(e) => setSshUser(e.target.value)}
                    style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                    Remote Shell
                  </label>
                  <input
                    type="text"
                    className="modal-input"
                    placeholder="bash"
                    value={sshShell}
                    onChange={(e) => setSshShell(e.target.value)}
                    style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Docker Configuration */}
          {kind === 'docker' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '20px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                  Container Name or ID *
                </label>
                <input
                  type="text"
                  required
                  className="modal-input"
                  placeholder="e.g. redis-prod or a4c5d8e9"
                  value={dockerContainer}
                  onChange={(e) => setDockerContainer(e.target.value)}
                  style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                  Shell Command
                </label>
                <input
                  type="text"
                  className="modal-input"
                  placeholder="bash"
                  value={dockerShell}
                  onChange={(e) => setDockerShell(e.target.value)}
                  style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }}
                />
              </div>
            </div>
          )}

          {/* Kubernetes Configuration */}
          {kind === 'k8s' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '20px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                    Pod Name *
                  </label>
                  <input
                    type="text"
                    required
                    className="modal-input"
                    placeholder="e.g. api-deployment-7fbdf"
                    value={k8sPod}
                    onChange={(e) => setK8sPod(e.target.value)}
                    style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                    Namespace
                  </label>
                  <input
                    type="text"
                    className="modal-input"
                    value={k8sNamespace}
                    onChange={(e) => setK8sNamespace(e.target.value)}
                    style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }}
                  />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                    Container (Optional)
                  </label>
                  <input
                    type="text"
                    className="modal-input"
                    placeholder="e.g. sidecar"
                    value={k8sContainer}
                    onChange={(e) => setK8sContainer(e.target.value)}
                    style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                    Pod Shell
                  </label>
                  <input
                    type="text"
                    className="modal-input"
                    placeholder="sh"
                    value={k8sShell}
                    onChange={(e) => setK8sShell(e.target.value)}
                    style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '8px 16px',
                background: 'transparent',
                border: '1px solid var(--border-color)',
                color: 'var(--text-color)',
                borderRadius: '4px',
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              style={{
                padding: '8px 16px',
                background: 'var(--accent-blue)',
                border: 'none',
                color: '#fff',
                borderRadius: '4px',
                cursor: 'pointer',
                fontWeight: 'bold',
              }}
            >
              Launch Session ⚡
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
