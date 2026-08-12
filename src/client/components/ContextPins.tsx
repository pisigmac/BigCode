import React, { useState } from 'react';

export interface ContextPin {
  id: string;
  title: string;
  type: 'trace' | 'snippet' | 'snapshot';
  content: string;
  timestamp: string;
  metadata?: {
    file?: string;
    line?: number;
    agent?: string;
  };
}

export const ContextPins: React.FC = () => {
  const [pins, setPins] = useState<ContextPin[]>([
    {
      id: 'pin-1',
      title: 'auth.ts:42',
      type: 'trace',
      content: 'Error: Connection timeout at AuthClient.connect (auth.ts:42:15)',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      metadata: { file: 'auth.ts', line: 42, agent: 'agy' },
    },
    {
      id: 'pin-2',
      title: 'PtySession spawn helper',
      type: 'snippet',
      content: 'const session = ptyManager.createSession(id, agent, cwd);',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      metadata: { file: 'ptyManager.ts', agent: 'claude' },
    },
  ]);

  const [expandedPinId, setExpandedPinId] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [newTitle, setNewTitle] = useState<string>('');
  const [newType, setNewType] = useState<'trace' | 'snippet' | 'snapshot'>('snippet');
  const [newContent, setNewContent] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleAddPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) return;

    const pin: ContextPin = {
      id: `pin-${Date.now()}`,
      title: newTitle.trim(),
      type: newType,
      content: newContent.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setPins((prev) => [pin, ...prev]);
    setNewTitle('');
    setNewContent('');
    setNewType('snippet');
    setShowAddModal(false);
  };

  const handlePinSnapshot = () => {
    const snapshotPin: ContextPin = {
      id: `pin-snap-${Date.now()}`,
      title: `Workspace Snapshot`,
      type: 'snapshot',
      content: `CWD: ${window.location.host || 'localhost:8080'}\nStatus: Active Sessions (pane-1, pane-2)\nFiles: src/server/contextWatcher.ts, src/client/components/ContextPins.tsx`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      metadata: { agent: 'system' },
    };
    setPins((prev) => [snapshotPin, ...prev]);
  };

  const handleDeletePin = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setPins((prev) => prev.filter((p) => p.id !== id));
    if (expandedPinId === id) setExpandedPinId(null);
  };

  const handleCopy = (pin: ContextPin, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(pin.content);
    setCopiedId(pin.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const toggleExpand = (id: string) => {
    setExpandedPinId(expandedPinId === id ? null : id);
  };

  const getTypeBadge = (type: ContextPin['type']) => {
    switch (type) {
      case 'trace':
        return <span className="pin-type-badge badge-trace">Trace</span>;
      case 'snippet':
        return <span className="pin-type-badge badge-snippet">Snippet</span>;
      case 'snapshot':
        return <span className="pin-type-badge badge-snapshot">Snapshot</span>;
    }
  };

  return (
    <div className="sidebar-section context-pins-section">
      <div className="context-pins-header">
        <div className="sidebar-section-title" style={{ margin: 0 }}>
          Global Context Pins ({pins.length})
        </div>
        <button
          className="btn-icon-add"
          onClick={() => setShowAddModal(!showAddModal)}
          title="Add Custom Pin"
        >
          {showAddModal ? '✕' : '+'}
        </button>
      </div>

      {showAddModal && (
        <form className="pin-add-form" onSubmit={handleAddPin}>
          <input
            type="text"
            className="pin-input"
            placeholder="Pin Title (e.g. auth.ts:42)"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            required
          />
          <select
            className="pin-select"
            value={newType}
            onChange={(e) => setNewType(e.target.value as any)}
          >
            <option value="snippet">Snippet</option>
            <option value="trace">Trace / Error</option>
            <option value="snapshot">Workspace Snapshot</option>
          </select>
          <textarea
            className="pin-textarea"
            placeholder="Paste code trace, snippet, or notes..."
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            rows={3}
            required
          />
          <div className="pin-form-actions">
            <button type="button" className="btn-secondary" onClick={() => setShowAddModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Pin Item
            </button>
          </div>
        </form>
      )}

      <div className="pins-quick-actions">
        <button className="btn-snapshot-pin" onClick={handlePinSnapshot}>
          📸 Pin Workspace Snapshot
        </button>
      </div>

      <div className="pins-list">
        {pins.length === 0 ? (
          <div className="empty-pins-msg">No context items pinned yet.</div>
        ) : (
          pins.map((pin) => {
            const isExpanded = expandedPinId === pin.id;
            return (
              <div
                key={pin.id}
                className={`pin-card ${isExpanded ? 'expanded' : ''}`}
                onClick={() => toggleExpand(pin.id)}
              >
                <div className="pin-card-header">
                  <div className="pin-title-group">
                    <span className="pin-icon">📌</span>
                    <span className="pin-title">{pin.title}</span>
                  </div>
                  <div className="pin-header-right">
                    {getTypeBadge(pin.type)}
                    <button
                      className="btn-pin-action"
                      onClick={(e) => handleCopy(pin, e)}
                      title="Copy content"
                    >
                      {copiedId === pin.id ? '✓' : '📋'}
                    </button>
                    <button
                      className="btn-pin-action btn-delete"
                      onClick={(e) => handleDeletePin(pin.id, e)}
                      title="Delete pin"
                    >
                      ✕
                    </button>
                  </div>
                </div>

                <div className={`pin-content-preview ${isExpanded ? 'full' : 'truncated'}`}>
                  <code>{pin.content}</code>
                </div>

                <div className="pin-footer">
                  <span className="pin-timestamp">{pin.timestamp}</span>
                  <span className="pin-expand-toggle">
                    {isExpanded ? 'Collapse ▲' : 'Expand ▼'}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default ContextPins;
