import React, { useState, useEffect } from 'react';
import { TerminalPane } from './components/TerminalPane.tsx';
import { ContextPins } from './components/ContextPins.tsx';
import { CollaborationLoop } from './components/CollaborationLoop.tsx';
import { HandoffHud } from './components/HandoffHud.tsx';
import { TimeTravelScrubber } from './components/TimeTravelScrubber.tsx';
import { AgentArena } from './components/AgentArena.tsx';
import { QrModal } from './components/QrModal.tsx';
import { RelationshipMap } from './components/RelationshipMap.tsx';
import { ShowreelRecorder } from './components/ShowreelRecorder.tsx';
import { CommandPalette } from './components/CommandPalette.tsx';
import { TerminalSettingsModal, TerminalPreferences } from './components/TerminalSettingsModal.tsx';
import { GitDiffModal } from './components/GitDiffModal.tsx';
import { RoiAnalyticsModal } from './components/RoiAnalyticsModal.tsx';
import { SsoBar } from './components/SsoBar.tsx';
import { LogsModal } from './components/LogsModal.tsx';
import { HistoryPalette } from './components/HistoryPalette.tsx';
import { sendTaskNotification } from './utils/notification.ts';
import { broadcastToPanes } from './utils/bus.ts';
import { authFetch, bootstrapSession } from './utils/auth.ts';
import { MultiHostModal } from './components/MultiHostModal.tsx';
import type { SessionTarget } from '../server/hostTarget.ts';
import { targetLabel } from '../server/hostTarget.ts';

interface ActivePane {
  id: string;
  sessionId: string;
  agent: string;
  title: string;
  target?: SessionTarget;
}

export interface RegisteredAgent {
  id: string;
  displayName: string;
  command: string;
  badgeColor: string;
  icon: string;
  description: string;
  available?: boolean;
}

export interface Tab {
  id: string;
  name: string;
  panes: ActivePane[];
  paneWidths: number[];
}

const STORAGE_KEY_PANES = '__BIGCODE_PANES_LAYOUT__';
const STORAGE_KEY_TABS = '__BIGCODE_TABS_LAYOUT__';
const STORAGE_KEY_ACTIVE_TAB = '__BIGCODE_ACTIVE_TAB__';
const STORAGE_KEY_PREFS = '__BIGCODE_TERMINAL_PREFS__';
const STORAGE_KEY_SIDEBAR = '__BIGCODE_SIDEBAR_COLLAPSED__';
const STORAGE_KEY_TIMELINE = '__BIGCODE_SHOW_TIMELINE__';
const STORAGE_KEY_HONEST = '__BIGCODE_HONEST_V1__';

const DEFAULT_PREFERENCES: TerminalPreferences = {
  fontSize: 14,
  themeName: 'darkplus',
  cursorStyle: 'block',
  cursorBlink: true,
  idleTimeout: 1000,
};

export const App: React.FC = () => {
  // Tabs Layout State
  const [tabs, setTabs] = useState<Tab[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_TABS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {}
    try {
      const savedPanes = localStorage.getItem(STORAGE_KEY_PANES);
      if (savedPanes) {
        const parsedPanes = JSON.parse(savedPanes);
        if (Array.isArray(parsedPanes) && parsedPanes.length > 0) {
          return [{ id: 'tab-default', name: 'Dashboard', panes: parsedPanes, paneWidths: [] }];
        }
      }
    } catch (e) {}
    return [{ id: 'tab-default', name: 'Dashboard', panes: [], paneWidths: [] }];
  });

  const [activeTabId, setActiveTabId] = useState<string>(() => {
    try {
      const savedActive = localStorage.getItem(STORAGE_KEY_ACTIVE_TAB);
      if (savedActive) return savedActive;
    } catch (e) {}
    return tabs[0]?.id || 'tab-default';
  });

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0] || { id: 'tab-default', name: 'Dashboard', panes: [], paneWidths: [] };
  const panes = activeTab.panes;
  const paneWidths = activeTab.paneWidths;

  const setPanes = (updater: ActivePane[] | ((prev: ActivePane[]) => ActivePane[])) => {
    setTabs((prevTabs) =>
      prevTabs.map((t) => {
        if (t.id !== activeTabId) return t;
        const nextPanes = typeof updater === 'function' ? updater(t.panes) : updater;
        return { ...t, panes: nextPanes };
      })
    );
  };

  const setPaneWidths = (updater: number[] | ((prev: number[]) => number[])) => {
    setTabs((prevTabs) =>
      prevTabs.map((t) => {
        if (t.id !== activeTabId) return t;
        const nextWidths = typeof updater === 'function' ? updater(t.paneWidths) : updater;
        return { ...t, paneWidths: nextWidths };
      })
    );
  };

  const addTab = () => {
    const nextIdx = tabs.length + 1;
    const newId = `tab-${Date.now().toString().slice(-4)}`;
    setTabs((prev) => [
      ...prev,
      { id: newId, name: `Workspace ${nextIdx}`, panes: [{ id: `pane-${Date.now().toString().slice(-4)}`, sessionId: `pane-${Date.now().toString().slice(-4)}`, agent: 'bash', title: 'bash' }], paneWidths: [] }
    ]);
    setActiveTabId(newId);
  };

  const removeTab = (tabId: string) => {
    if (tabs.length <= 1) return;
    const tabIndex = tabs.findIndex(t => t.id === tabId);
    const nextTabs = tabs.filter((t) => t.id !== tabId);
    setTabs(nextTabs);
    if (activeTabId === tabId) {
      const nextActiveIndex = tabIndex > 0 ? tabIndex - 1 : 0;
      setActiveTabId(nextTabs[nextActiveIndex].id);
    }
  };

  const renameTab = (tabId: string, newName: string) => {
    setTabs((prev) =>
      prev.map((t) => (t.id === tabId ? { ...t, name: newName } : t))
    );
  };

  const handleExportLayout = () => {
    const dataStr = JSON.stringify(tabs, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bigcode-layout-${Date.now().toString().slice(-4)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportLayout = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].panes) {
          setTabs(parsed);
          if (parsed[0].id) {
            setActiveTabId(parsed[0].id);
          }
        } else {
          alert('Invalid layout profile structure. Must be an array of workspace tabs.');
        }
      } catch (err) {
        alert('Failed to parse layout file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // ENH-05: Terminal Customization Preferences
  const [preferences, setPreferences] = useState<TerminalPreferences>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_PREFS);
      if (saved) return { ...DEFAULT_PREFERENCES, ...JSON.parse(saved) };
    } catch (e) {}
    return DEFAULT_PREFERENCES;
  });

  const [registeredAgents, setRegisteredAgents] = useState<RegisteredAgent[]>([]);
  const [gitBranch, setGitBranch] = useState<string>('main');
  const [workspaceCwd, setWorkspaceCwd] = useState<string>('');
  const [maximizedPaneId, setMaximizedPaneId] = useState<string | null>(null);
  const [showArena, setShowArena] = useState<boolean>(false);
  const [showQr, setShowQr] = useState<boolean>(false);
  const [showMap, setShowMap] = useState<boolean>(false);
  const [showShowreel, setShowShowreel] = useState<boolean>(false);
  const [showPalette, setShowPalette] = useState<boolean>(false);
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [showDiff, setShowDiff] = useState<boolean>(false);
  const [showRoi, setShowRoi] = useState<boolean>(false);
  const [showLogs, setShowLogs] = useState<boolean>(false);
  const [showHistory, setShowHistory] = useState<boolean>(false);
  const [focusedPaneId, setFocusedPaneId] = useState<string | null>(null);
  const [showMore, setShowMore] = useState<boolean>(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => localStorage.getItem(STORAGE_KEY_SIDEBAR) === '1');
  const [showTimeline, setShowTimeline] = useState<boolean>(() => localStorage.getItem(STORAGE_KEY_TIMELINE) === '1');
  const [honestyNote, setHonestyNote] = useState('');
  const [showTarget, setShowTarget] = useState(false);

  const [paneIdleTimes, setPaneIdleTimes] = useState<Record<string, string>>({});

  useEffect(() => {
    const handlePaneFocus = (e: Event) => {
      const sId = (e as CustomEvent<{ sessionId: string }>).detail?.sessionId;
      if (sId) setFocusedPaneId(sId);
    };
    window.addEventListener('pane-focus', handlePaneFocus);
    return () => window.removeEventListener('pane-focus', handlePaneFocus);
  }, []);

  useEffect(() => {
    const handleIdleUpdate = (e: Event) => {
      const { sessionId, statusText } = (e as CustomEvent<{ sessionId: string; statusText: string }>).detail || {};
      if (sessionId !== undefined && statusText !== undefined) {
        setPaneIdleTimes((prev) => ({ ...prev, [sessionId]: statusText }));
      }
    };
    window.addEventListener('pane-idle-update', handleIdleUpdate);
    return () => window.removeEventListener('pane-idle-update', handleIdleUpdate);
  }, []);

  const startResizing = (index: number, startEvent: React.MouseEvent) => {
    startEvent.preventDefault();
    const container = startEvent.currentTarget.parentElement;
    if (!container) return;

    const containerWidth = container.clientWidth;
    const startX = startEvent.clientX;
    const startWidths = [...paneWidths];

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const deltaPercent = (deltaX / containerWidth) * 100;

      const nextWidths = [...startWidths];
      const leftIndex = index;
      const rightIndex = index + 1;

      const newLeftWidth = startWidths[leftIndex] + deltaPercent;
      const newRightWidth = startWidths[rightIndex] - deltaPercent;

      // Enforce a minimum width of 15% for each pane to prevent collapses
      if (newLeftWidth > 15 && newRightWidth > 15) {
        nextWidths[leftIndex] = newLeftWidth;
        nextWidths[rightIndex] = newRightWidth;
        setPaneWidths(nextWidths);
      }
    };

    const handleMouseUp = () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      // Trigger a resize event to inform xterm instances to refit
      window.dispatchEvent(new Event('resize'));
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  // Save layout persistence whenever tabs or activeTabId changes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_TABS, JSON.stringify(tabs));
    } catch (e) {}
  }, [tabs]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_ACTIVE_TAB, activeTabId);
    } catch (e) {}
  }, [activeTabId]);

  // ENH-05: Save preferences whenever preferences state changes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_PREFS, JSON.stringify(preferences));
    } catch (e) {}
  }, [preferences]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_SIDEBAR, sidebarCollapsed ? '1' : '0');
  }, [sidebarCollapsed]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_TIMELINE, showTimeline ? '1' : '0');
  }, [showTimeline]);

  // Dynamic Workspace status (CWD & Git Branch) poller
  useEffect(() => {
    const activePaneId = focusedPaneId || panes[0]?.id;
    if (!activePaneId) return;

    let isMounted = true;
    const pollStatus = async () => {
      try {
        const res = await authFetch(`/api/workspace-status?sessionId=${activePaneId}`);
        if (!res.ok) return;
        const data = await res.json();
        if (isMounted && data.success) {
          if (data.cwd) setWorkspaceCwd(data.cwd);
          if (data.gitBranch) setGitBranch(data.gitBranch);
        }
      } catch (err) {}
    };

    pollStatus();
    const interval = setInterval(pollStatus, 2000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [focusedPaneId, panes[0]?.id]);

  // ENH-03: Cmd+K / Ctrl+K Global Keyboard Shortcut Listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowPalette((prev) => !prev);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        setShowHistory((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    const start = async () => {
      await bootstrapSession();
      const res = await authFetch('/api/agents');
      const data = await res.json();
      if (!(data.success && Array.isArray(data.agents))) return;
      setRegisteredAgents(data.agents);
      const available = (data.agents as RegisteredAgent[]).filter((a) => a.available && a.id !== 'bash');
      const honestDone = localStorage.getItem(STORAGE_KEY_HONEST) === '1';
      if (!honestDone) {
        setPanes([]);
        localStorage.setItem(STORAGE_KEY_HONEST, '1');
        return;
      }
      setPanes((prev) => {
        let changed = false;
        const remapped = prev.map((p) => {
          if (p.target && p.target.kind !== 'local') return p;
          if (p.agent === 'bash') return p;
          const meta = (data.agents as RegisteredAgent[]).find((a) => a.id === p.agent);
          if (meta && meta.available) return p;
          changed = true;
          return { ...p, agent: 'bash', title: `bash (wanted ${p.agent})` };
        });
        if (changed) {
          setHonestyNote('A saved pane asked for a CLI that is not installed. It is labeled bash.');
        }
        return remapped;
      });
    };
    start().catch(() => {});

    authFetch('/api/workspace/files')
      .then((res) => res.json())
      .then((data) => {
        if (data.gitBranch) setGitBranch(data.gitBranch);
        if (data.workspace && data.workspace.cwd) setWorkspaceCwd(data.workspace.cwd);
      })
      .catch(() => {});
  }, []);

  const addPane = (agent = 'bash', target?: SessionTarget) => {
    const nextIdx = panes.length + 1;
    const id = `pane-${Date.now().toString().slice(-4)}`;
    const regAgent = registeredAgents.find((a) => a.id === agent);
    const titleName = target
      ? `${targetLabel(target)} · ${agent}`
      : regAgent
        ? regAgent.displayName
        : agent.toUpperCase();
    setPanes((prev) => [
      ...prev,
      { id, sessionId: id, agent, title: `${titleName} ${nextIdx}`, target },
    ]);
  };

  const removePane = (id: string) => {
    setPanes((prev) => prev.filter((p) => p.id !== id));
  };

  const renamePane = (id: string, newTitle: string) => {
    setPanes((prev) =>
      prev.map((p) => (p.id === id ? { ...p, title: newTitle } : p))
    );
  };

  const changeAgent = (id: string, newAgent: string) => {
    const regAgent = registeredAgents.find((a) => a.id === newAgent);
    const titleName = regAgent ? regAgent.displayName : newAgent.toUpperCase();
    setPanes((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, agent: newAgent, title: titleName } : p
      )
    );
  };

  const triggerHandoff = async (sourceId: string, targetId: string) => {
    const res = await authFetch('/api/handoff', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sourceId,
        targetId,
      }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || 'Handoff request failed');
    }
  };

  const openTool = (fn: () => void) => {
    setShowMore(false);
    fn();
  };

  return (
    <div className="act-app" data-theme={preferences.themeName}>
      <aside className={`act-sidebar ${sidebarCollapsed ? 'collapsed' : ''}`}>
        <div className="sidebar-header">
          <img src="/logo.png" alt="BigCode" className="sidebar-logo" />
          {!sidebarCollapsed && (
            <div>
              <h1>BigCode</h1>
              <p>Agent cockpit</p>
            </div>
          )}
        </div>

        {!sidebarCollapsed && (
          <>
            <div className="sidebar-section">
              <div className="sidebar-section-title row-between">
                <span>Panes ({panes.length})</span>
                <button className="btn-icon-add" onClick={() => addPane('bash')} title="Add bash pane">+</button>
              </div>
              <div className="agent-list">
                {panes.map((pane) => (
                  <div className={`agent-item ${maximizedPaneId === pane.id ? 'active' : ''}`} key={pane.id}>
                    <div className="agent-info">
                      <span className="status-dot"></span>
                      <span className="agent-name">{pane.agent}</span>
                      <span className="agent-session" style={{ opacity: 0.6, fontSize: '11px', marginLeft: '6px' }}>({pane.sessionId})</span>
                      {pane.agent !== 'bash' && paneIdleTimes[pane.id] !== undefined && (
                        <span
                          className="agent-session"
                          style={{
                            color: paneIdleTimes[pane.id] === 'Active' ? '#58a6ff' : '#ff7b72',
                            fontWeight: 'bold',
                            fontSize: '11px',
                            marginLeft: '6px'
                          }}
                        >
                          ({paneIdleTimes[pane.id]})
                        </span>
                      )}
                    </div>
                    <button className="btn-close-pane" onClick={(e) => { e.stopPropagation(); removePane(pane.id); }} title="Close pane">×</button>
                  </div>
                ))}
              </div>
            </div>

            <ContextPins />
            <CollaborationLoop />

            <div className="sidebar-footer">
              <span>v1.0.0</span>
              <span>{gitBranch}</span>
            </div>
          </>
        )}
      </aside>

      <main className="act-main">
        <header className="top-bar">
          <div className="top-bar-title">
            <button className="pane-icon-btn" onClick={() => setSidebarCollapsed((v) => !v)} title="Toggle sidebar">
              {sidebarCollapsed ? '»' : '«'}
            </button>
            <span className="workspace-name" title={workspaceCwd}>
              {workspaceCwd ? workspaceCwd.split('/').pop() : 'Workspace'}
            </span>
            <span className="workspace-path-subtitle" title={workspaceCwd} style={{ fontSize: '11px', opacity: 0.6, marginLeft: '8px', marginRight: '8px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '300px' }}>
              ({workspaceCwd})
            </span>
            <span className="branch-badge">{gitBranch}</span>
          </div>
          <div className="top-bar-actions">
            <SsoBar />
            <button className="btn-action primary" onClick={() => setShowPalette(true)} title="Command palette (Ctrl+K)">
              ⌘K
            </button>
            <button className="btn-action" onClick={() => setShowDiff(true)}>Diff</button>
            <button className="btn-action" onClick={() => setShowLogs(true)}>Logs</button>
            <button className="btn-action" onClick={() => setShowSettings(true)}>Prefs</button>
            <button className="btn-action" onClick={() => addPane('bash')}>+ Pane</button>
            <div className="more-wrap">
              <button className="btn-action" onClick={() => setShowMore((v) => !v)}>More</button>
              {showMore && (
                <div className="more-menu" onMouseLeave={() => setShowMore(false)}>
                  <button onClick={() => openTool(() => setShowTarget(true))}>SSH / Docker / K8s pane</button>
                  <button onClick={() => openTool(() => setShowArena(true))}>Arena</button>
                  <button onClick={() => openTool(() => setShowMap(true))}>Relationship map</button>
                  <button onClick={() => openTool(() => setShowShowreel(true))}>Showreel</button>
                  <button onClick={() => openTool(() => setShowQr(true))}>QR companion</button>
                  <button onClick={() => openTool(() => setShowRoi(true))}>Analytics</button>
                  <button onClick={() => { setShowTimeline((v) => !v); setShowMore(false); }}>
                    {showTimeline ? 'Hide timeline' : 'Show timeline'}
                  </button>
                  {(registeredAgents.filter((a) => a.available).length
                    ? registeredAgents.filter((a) => a.available)
                    : ([{ id: 'bash', displayName: 'bash', available: true }] as RegisteredAgent[])
                  ).slice(0, 6).map((ag) => (
                    <button key={ag.id} onClick={() => openTool(() => addPane(ag.id))}>
                      Split {ag.displayName.split(' ')[0]}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </header>

        {honestyNote && (
          <div className="honesty-banner">
            <span>{honestyNote}</span>
            <button type="button" onClick={() => setHonestyNote('')}>Dismiss</button>
          </div>
        )}

        {showTimeline && <TimeTravelScrubber />}

        {/* Workspace Tabs Bar */}
        <div className="workspace-tabs-bar" style={{ display: 'flex', background: '#161b22', borderBottom: '1px solid #30363d', overflowX: 'auto', alignItems: 'center' }}>
          {tabs.map((tab) => {
            const isActive = tab.id === activeTabId;
            return (
              <div
                key={tab.id}
                onClick={() => setActiveTabId(tab.id)}
                style={{
                  padding: '10px 16px',
                  background: isActive ? '#0d1117' : 'transparent',
                  borderRight: '1px solid #30363d',
                  borderBottom: isActive ? 'none' : '1px solid #30363d',
                  borderTop: isActive ? '2px solid #58a6ff' : 'none',
                  cursor: 'pointer',
                  fontSize: '13px',
                  color: isActive ? '#ffffff' : '#8b949e',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  userSelect: 'none',
                  fontWeight: isActive ? 600 : 'normal',
                }}
                onDoubleClick={() => {
                  const newName = prompt('Enter new tab name:', tab.name);
                  if (newName && newName.trim()) renameTab(tab.id, newName.trim());
                }}
              >
                <span>{tab.name}</span>
                {tabs.length > 1 && (
                  <button
                    onClick={(e) => { e.stopPropagation(); removeTab(tab.id); }}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: '#8b949e',
                      cursor: 'pointer',
                      fontSize: '12px',
                      padding: '2px',
                    }}
                    title="Close tab"
                  >
                    ✕
                  </button>
                )}
              </div>
            );
          })}
          <button
            onClick={addTab}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#58a6ff',
              cursor: 'pointer',
              padding: '10px 16px',
              fontSize: '13px',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
            }}
            title="Create a new terminal cockpit tab"
          >
            ➕ Add Tab
          </button>
          
          <div style={{ width: '1px', height: '18px', background: '#30363d', margin: '0 8px' }}></div>

          <button
            onClick={handleExportLayout}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#8b949e',
              cursor: 'pointer',
              padding: '10px 12px',
              fontSize: '12px',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
            }}
            title="Export current workspace profile to a JSON file"
            onMouseEnter={(e) => e.currentTarget.style.color = '#58a6ff'}
            onMouseLeave={(e) => e.currentTarget.style.color = '#8b949e'}
          >
            📤 Export
          </button>

          <label
            style={{
              background: 'transparent',
              border: 'none',
              color: '#8b949e',
              cursor: 'pointer',
              padding: '10px 12px',
              fontSize: '12px',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              userSelect: 'none',
            }}
            title="Import a saved workspace profile JSON file"
            onMouseEnter={(e) => e.currentTarget.style.color = '#58a6ff'}
            onMouseLeave={(e) => e.currentTarget.style.color = '#8b949e'}
          >
            📥 Import
            <input
              type="file"
              accept=".json"
              onChange={handleImportLayout}
              style={{ display: 'none' }}
            />
          </label>
        </div>

        {panes.length === 0 ? (
          <div className="empty-panes-placeholder" style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--text-muted)',
            gap: '16px',
            background: 'var(--bg-main)',
            minHeight: '200px',
          }}>
            <h3 style={{ margin: 0 }}>No active terminal sessions</h3>
            <p style={{ margin: 0, fontSize: '14px' }}>Launch a local agent or configure remote SSH/Docker/Kubernetes connections.</p>
            <div style={{ display: 'flex', gap: '12px' }}>
              <button
                className="btn-primary"
                onClick={() => setShowTarget(true)}
                style={{ padding: '8px 16px', borderRadius: '4px', cursor: 'pointer', background: 'var(--accent-blue)', color: '#fff', border: 'none' }}
              >
                🌐 Connect Multi-Host
              </button>
              <button
                className="btn-secondary"
                onClick={() => addPane('bash')}
                style={{ padding: '8px 16px', borderRadius: '4px', cursor: 'pointer', background: 'var(--bg-card)', color: 'var(--text-color)', border: '1px solid var(--border-color)' }}
              >
                + Local Terminal
              </button>
            </div>
          </div>
        ) : (
          <div className="terminal-split-wrapper" style={{ position: 'relative', display: 'flex', width: '100%', height: '100%' }}>
            {panes.map((pane, index) => (
              <React.Fragment key={pane.id}>
                <div
                  className="terminal-pane-container"
                  style={{
                    flex: paneWidths[index] !== undefined ? `0 0 ${paneWidths[index]}%` : '1 1 0%',
                    minWidth: '150px',
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                  }}
                >
                  <TerminalPane
                    sessionId={pane.sessionId}
                    agent={pane.agent}
                    title={pane.title}
                    isMaximized={maximizedPaneId === pane.id}
                    preferences={preferences}
                    onToggleMaximize={() => setMaximizedPaneId(maximizedPaneId === pane.id ? null : pane.id)}
                    onClose={() => removePane(pane.id)}
                    onRenameTitle={(newTitle) => renamePane(pane.id, newTitle)}
                    onAgentChange={(newAgent) => changeAgent(pane.id, newAgent)}
                    availableAgents={registeredAgents}
                    target={pane.target}
                  />
                </div>
                {index < panes.length - 1 && (
                  <div
                    className="pane-resize-divider"
                    onMouseDown={(e) => startResizing(index, e)}
                    style={{
                      width: '6px',
                      cursor: 'col-resize',
                      background: 'transparent',
                      zIndex: 100,
                      marginLeft: '-3px',
                      marginRight: '-3px',
                      transition: 'background 0.2s',
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'var(--accent-blue, #2188ff)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                  />
                )}
              </React.Fragment>
            ))}
          </div>
        )}

        <HandoffHud
          sessions={panes}
          onTriggerHandoff={triggerHandoff}
        />

        {showArena && <AgentArena sessions={panes} onClose={() => setShowArena(false)} />}
        {showTarget && (
          <MultiHostModal
            availableAgents={registeredAgents}
            onClose={() => setShowTarget(false)}
            onConnect={(target, title, agent) => {
              const id = `pane-${Date.now().toString().slice(-4)}`;
              setPanes((prev) => [
                ...prev,
                { id, sessionId: id, agent, title, target },
              ]);
            }}
          />
        )}
        {showQr && <QrModal onClose={() => setShowQr(false)} />}
        {showMap && <RelationshipMap onClose={() => setShowMap(false)} />}
        {showShowreel && <ShowreelRecorder onClose={() => setShowShowreel(false)} />}
        {showDiff && <GitDiffModal onClose={() => setShowDiff(false)} />}
        {showLogs && <LogsModal onClose={() => setShowLogs(false)} />}
        {showRoi && <RoiAnalyticsModal onClose={() => setShowRoi(false)} />}

        <CommandPalette
          isOpen={showPalette}
          onClose={() => setShowPalette(false)}
          onBroadcast={(promptText) => {
            broadcastToPanes(promptText);
            sendTaskNotification('Broadcast', `Sent to ${panes.length} panes`);
          }}
          onOpenLogs={() => setShowLogs(true)}
          onOpenDiff={() => setShowDiff(true)}
          onAddPane={(agent) => addPane(agent)}
          onOpenArena={() => setShowArena(true)}
          onOpenMap={() => setShowMap(true)}
          onOpenShowreel={() => setShowShowreel(true)}
          onOpenSettings={() => setShowSettings(true)}
        />

        <TerminalSettingsModal
          isOpen={showSettings}
          preferences={preferences}
          onUpdatePreferences={(newPrefs) => setPreferences((prev) => ({ ...prev, ...newPrefs }))}
          onClose={() => setShowSettings(false)}
        />

        <HistoryPalette
          isOpen={showHistory}
          onClose={() => setShowHistory(false)}
          onSelectCommand={(cmd) => {
            const targetPaneId = focusedPaneId || panes[0]?.id;
            if (targetPaneId) {
              window.dispatchEvent(new CustomEvent(`pane-input-${targetPaneId}`, { detail: { text: cmd } }));
            }
          }}
        />
      </main>
    </div>
  );
};

export default App;

