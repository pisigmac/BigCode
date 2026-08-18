import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { authFetch } from '../utils/auth.ts';

interface QrModalProps {
  onClose: () => void;
}

export const QrModal: React.FC<QrModalProps> = ({ onClose }) => {
  const [qrUrl, setQrUrl] = useState<string>('');
  const [networkUrl, setNetworkUrl] = useState<string>('');
  const [expiresIn, setExpiresIn] = useState<number>(300);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const generateQr = async () => {
      try {
        const res = await authFetch('/api/network-info');
        const data = await res.json();
        if (!res.ok || !data.success || !data.url) {
          setError(data.error || 'Could not issue a pairing code');
          return;
        }
        if (String(data.url).includes('token=')) {
          setError('Server returned a token URL; refusing to encode it.');
          return;
        }
        setNetworkUrl(data.url);
        setExpiresIn(Number(data.expiresIn) || 300);
        const dataUrl = await QRCode.toDataURL(data.url, {
          width: 250,
          margin: 2,
          color: { dark: '#0d1117', light: '#ffffff' },
        });
        setQrUrl(dataUrl);
      } catch (e) {
        setError('Failed to generate QR code');
      } finally {
        setLoading(false);
      }
    };

    generateQr();
  }, []);

  return (
    <div
      className="qr-modal-overlay"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(10, 13, 20, 0.85)',
        backdropFilter: 'blur(6px)',
        zIndex: 1000,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '24px',
        color: '#e6edf3',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      <div
        style={{
          background: '#161b22',
          border: '1px solid #30363d',
          borderRadius: '12px',
          padding: '24px',
          width: '100%',
          maxWidth: '420px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          boxShadow: '0 20px 40px rgba(0,0,0,0.5)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', marginBottom: '16px' }}>
          <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 600, color: '#58a6ff' }}>Phone companion</h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#8b949e', fontSize: '18px', cursor: 'pointer' }}>
            ✕
          </button>
        </div>

        <p style={{ fontSize: '13px', color: '#8b949e', marginTop: 0, marginBottom: '20px' }}>
          One-time pairing code. Expires in {Math.round(expiresIn / 60)} minutes. The machine token is not in this URL.
        </p>

        <div
          style={{
            background: '#ffffff',
            padding: '12px',
            borderRadius: '12px',
            marginBottom: '20px',
            minHeight: '250px',
            minWidth: '250px',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          {loading ? (
            <span style={{ color: '#0d1117', fontSize: '14px' }}>Generating…</span>
          ) : qrUrl ? (
            <img src={qrUrl} alt="Pairing QR" style={{ display: 'block', borderRadius: '4px' }} />
          ) : (
            <span style={{ color: '#cf222e', fontSize: '14px' }}>{error || 'Failed'}</span>
          )}
        </div>

        <div
          style={{
            background: '#0d1117',
            border: '1px solid #30363d',
            borderRadius: '6px',
            padding: '10px 14px',
            width: '100%',
            wordBreak: 'break-all',
            fontSize: '12px',
            fontFamily: 'monospace',
            color: '#79c0ff',
            marginBottom: '20px',
          }}
        >
          {networkUrl || error}
        </div>

        <button
          onClick={onClose}
          style={{
            width: '100%',
            background: '#238636',
            border: 'none',
            color: '#ffffff',
            padding: '10px',
            borderRadius: '6px',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          Done
        </button>
      </div>
    </div>
  );
};

export default QrModal;
