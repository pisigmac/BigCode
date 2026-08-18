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

const getAuthToken = (): string =>
  (window as any).__ACT_TOKEN__ || new URLSearchParams(window.location.search).get('token') || '';

export const ContextPins: React.FC = () => {
  const [pins, setPins] = useState<ContextPin[]>([]);

  const fetchPins = async () => {
    try {
      const token = getAuthToken();
      const res = await fetch('/api/pins', {
        headers: token ? { 'X-ACT-Token': token } : {},
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.pins)) {
          setPins(data.pins);
        }
      }
    } catch (e) {
      console.error('Failed to fetch context pins:', e);
    }
  };

  React.useEffect(() => {
    fetchPins();
  }, []);

  const [expandedPinId, setExpandedPinId] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [newTitle, setNewTitle] = useState<string>('');
  const [newType, setNewType] = useState<'trace' | 'snippet' | 'snapshot'>('snippet');
  const [newContent, setNewContent] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleAddPin = async (e: React.FormEvent) => {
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

    try {
      const token = getAuthToken();
      await fetch('/api/pins', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'X-ACT-Token': token } : {}),
        },
        body: JSON.stringify(pin),
      });
    } catch (e) {
      console.error('Failed to persist pin:', e);
    }
  };

  const handlePinSnapshot = async () => {
    const snapshotPin: ContextPin = {
      id: `pin-snap-${Date.now()}`,
      title: `Workspace Snapshot`,
      type: 'snapshot',
      content: `CWD: ${window.location.host || 'localhost:8080'}\nCaptured: ${new Date().toLocaleString()}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      metadata: { agent: 'system' },
    };
    setPins((prev) => [snapshotPin, ...prev]);
    try {
      const token = getAuthToken();
      await fetch('/api/pins', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'X-ACT-Token': token } : {}),
        },
        body: JSON.stringify(snapshotPin),
      });
    } catch (e) {
      console.error('Failed to persist snapshot pin:', e);
    }
  };

  const handleDeletePin = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setPins((prev) => prev.filter((p) => p.id !== id));
    if (expandedPinId === id) setExpandedPinId(null);
    try {
      const token = getAuthToken();
      await fetch(`/api/pins/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: token ? { 'X-ACT-Token': token } : {},
      });
    } catch (e) {
      console.error('Failed to delete pin:', e);
    }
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

  const [activeCategory, setActiveCategory] = useState<string>('All');

  const categories = ['All', 'Snippet', 'Trace', 'Snapshot'];

  const filteredPins = pins.filter((p) => {
    if (activeCategory === 'All') return true;
    return p.type.toLowerCase() === activeCategory.toLowerCase();
  });

  return (
    <div className="sidebar-section context-pins-section">
      <div className="context-pins-header">
        <div className="sidebar-section-title" style={{ margin: 0 }}>
          Team Pins ({filteredPins.length})
        </div>
        <button
          className="btn-icon-add"
          onClick={() => setShowAddModal(!showAddModal)}
          title="Add Custom Pin"
        >
          {showAddModal ? '✕' : '+'}
        </button>
      </div>

      {/* Category Filter Pills (BIZ-02) */}
      <div style={{ display: 'flex', gap: '4px', margin: '8px 0', flexWrap: 'wrap' }}>
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            style={{
              background: activeCategory === cat ? 'rgba(56, 139, 253, 0.2)' : 'var(--bg-card)',
              border: `1px solid ${activeCategory === cat ? '#58a6ff' : 'var(--border-color)'}`,
              color: activeCategory === cat ? '#58a6ff' : 'var(--text-muted)',
              padding: '2px 8px',
              borderRadius: '12px',
              fontSize: '11px',
              cursor: 'pointer',
            }}
          >
            {cat}
          </button>
        ))}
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
        {filteredPins.length === 0 ? (
          <div className="empty-pins-msg">No context items in this category.</div>
        ) : (
          filteredPins.map((pin) => {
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
