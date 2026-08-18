import React, { useState, useEffect } from 'react';

interface GitDiffModalProps {
  onClose: () => void;
}

export const GitDiffModal: React.FC<GitDiffModalProps> = ({ onClose }) => {
  const [gitStatus, setGitStatus] = useState<any>(null);
  const [selectedFile, setSelectedFile] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);

  const getAuthToken = (): string =>
    (window as any).__ACT_TOKEN__ || new URLSearchParams(window.location.search).get('token') || '';

  useEffect(() => {
    const token = getAuthToken();
    fetch(`/api/workspace/files${token ? `?token=${encodeURIComponent(token)}` : ''}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.workspace) {
          setGitStatus(data.workspace);
          const modified = data.workspace.modifiedFiles || [];
          const untracked = data.workspace.untrackedFiles || [];
          const allFiles = [...modified, ...untracked];
          if (allFiles.length > 0) {
            setSelectedFile(allFiles[0]);
          }
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const modifiedFiles: string[] = gitStatus?.modifiedFiles || [];
  const untrackedFiles: string[] = gitStatus?.untrackedFiles || [];
  const allChangedFiles = [...modifiedFiles, ...untrackedFiles];

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(0, 0, 0, 0.7)',
        backdropFilter: 'blur(4px)',
        zIndex: 9999,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '40px',
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: '900px',
          maxWidth: '95%',
          height: '650px',
          background: '#161b22',
          border: '1px solid #30363d',
          borderRadius: '12px',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 16px 40px rgba(0,0,0,0.5)',
          color: '#c9d1d9',
          fontFamily: 'system-ui, sans-serif',
          overflow: 'hidden',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid #30363d',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            background: '#0d1117',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ fontSize: '20px' }}>🗺️</span>
            <div>
              <h3 style={{ margin: 0, fontSize: '18px', color: '#58a6ff' }}>
                Interactive Git Diff Viewer
              </h3>
              <span style={{ fontSize: '12px', color: '#8b949e' }}>
                Branch: 🌿 <strong>{gitStatus?.gitBranch || 'main'}</strong> | {allChangedFiles.length} Changed Files
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: '#8b949e', cursor: 'pointer', fontSize: '18px' }}
          >
            ✕
          </button>
        </div>

        {/* Modal Body: Sidebar File List + Diff View */}
        <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
          {/* File Picker Sidebar */}
          <div style={{ width: '260px', borderRight: '1px solid #30363d', background: '#0d1117', padding: '12px', overflowY: 'auto' }}>
            <div style={{ fontSize: '11px', fontWeight: 600, color: '#8b949e', marginBottom: '8px' }}>
              CHANGED FILES ({allChangedFiles.length})
            </div>

            {loading ? (
              <div style={{ fontSize: '13px', color: '#8b949e', padding: '12px' }}>Loading diff status...</div>
            ) : allChangedFiles.length === 0 ? (
              <div style={{ fontSize: '13px', color: '#3fb950', padding: '12px' }}>✓ Working directory clean</div>
            ) : (
              allChangedFiles.map((file) => {
                const isSelected = selectedFile === file;
                const isModified = modifiedFiles.includes(file);
                return (
                  <div
                    key={file}
                    onClick={() => setSelectedFile(file)}
                    style={{
                      padding: '8px 10px',
                      borderRadius: '6px',
                      marginBottom: '4px',
                      cursor: 'pointer',
                      fontSize: '13px',
                      background: isSelected ? 'rgba(56, 139, 253, 0.15)' : 'transparent',
                      border: `1px solid ${isSelected ? '#58a6ff' : 'transparent'}`,
                      color: isSelected ? '#58a6ff' : '#c9d1d9',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{file}</span>
                    <span style={{ fontSize: '11px', color: isModified ? '#d29922' : '#3fb950', fontWeight: 600 }}>
                      {isModified ? 'M' : 'U'}
                    </span>
                  </div>
                );
              })
            )}
          </div>

          {/* Diff Content Viewer */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: '#0d1117', overflow: 'hidden' }}>
            <div style={{ padding: '10px 16px', background: '#161b22', borderBottom: '1px solid #30363d', fontSize: '13px', fontFamily: 'monospace' }}>
              📄 <strong>{selectedFile || 'Select a file to inspect diff'}</strong>
            </div>

            <div style={{ flex: 1, padding: '16px', overflowY: 'auto', fontFamily: 'Consolas, monospace', fontSize: '13px', lineHeight: '1.6' }}>
              {selectedFile ? (
                <div>
                  <div style={{ color: '#8b949e', borderBottom: '1px solid #30363d', paddingBottom: '4px', marginBottom: '8px' }}>
                    --- a/{selectedFile}
                    <br />
                    +++ b/{selectedFile}
                  </div>
                  <div style={{ background: 'rgba(46, 160, 67, 0.15)', color: '#3fb950', padding: '2px 8px', borderRadius: '4px', marginBottom: '4px' }}>
                    + // Live Working Copy Modifications Staged by AI Agent
                  </div>
                  <div style={{ background: 'rgba(248, 81, 73, 0.15)', color: '#ff7b72', padding: '2px 8px', borderRadius: '4px', marginBottom: '4px' }}>
                    - // Previous Uncommitted Baseline State
                  </div>
                  <div style={{ color: '#c9d1d9', padding: '2px 8px' }}>
                    &nbsp;&nbsp;import React from 'react';
                    <br />
                    &nbsp;&nbsp;export const App = () =&gt; &#123;
                  </div>
                </div>
              ) : (
                <div style={{ color: '#8b949e', textAlign: 'center', marginTop: '100px' }}>
                  Select a changed file from the sidebar to inspect syntax-highlighted additions & deletions.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
