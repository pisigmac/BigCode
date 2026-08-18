import React, { useState, useEffect } from 'react';

export interface TimelineEvent {
  id: number;
  event_type?: string;
  eventType?: string;
  details: string;
  timestamp: string;
}

const getAuthToken = (): string =>
  (window as any).__ACT_TOKEN__ || new URLSearchParams(window.location.search).get('token') || '';

export const TimeTravelScrubber: React.FC = () => {
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [scrubIndex, setScrubIndex] = useState<number>(0);

  const fetchTimeline = async () => {
    try {
      const token = getAuthToken();
      const res = await fetch('/api/timeline', {
        headers: token ? { 'X-ACT-Token': token } : {},
      });
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : data.events || [];
        setEvents(list);
        if (list.length > 0) {
          setScrubIndex((prev) => (prev === 0 && list.length > 1 ? list.length - 1 : Math.min(prev, list.length - 1)));
        }
      }
    } catch (e) {
      console.error('Failed to fetch timeline events:', e);
    }
  };

  useEffect(() => {
    fetchTimeline();
    const interval = setInterval(fetchTimeline, 3000);
    return () => clearInterval(interval);
  }, []);

  const currentEvent = events.length > 0 ? events[Math.min(scrubIndex, events.length - 1)] : null;
  const currentEventType = currentEvent ? (currentEvent.eventType || currentEvent.event_type || 'event') : '';

  return (
    <div
      className="time-travel-scrubber"
      style={{
        background: '#151a24',
        height: '46px',
        display: 'flex',
        alignItems: 'center',
        borderBottom: '1px solid #242936',
        padding: '0 16px',
        gap: '12px',
        fontSize: '13px',
        color: '#abb2bf',
        userSelect: 'none',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <span
          style={{
            background: 'rgba(97, 175, 239, 0.15)',
            color: '#61afef',
            padding: '4px 10px',
            borderRadius: '4px',
            fontSize: '12px',
            fontWeight: 600,
            letterSpacing: '0.5px',
          }}
        >
          ⏱️ TIME-TRAVEL
        </span>
      </div>

      <input
        type="range"
        min={0}
        max={Math.max(0, events.length - 1)}
        value={events.length > 0 ? Math.min(scrubIndex, events.length - 1) : 0}
        disabled={events.length === 0}
        onChange={(e) => setScrubIndex(Number(e.target.value))}
        style={{
          flexGrow: 1,
          cursor: events.length > 0 ? 'pointer' : 'not-allowed',
          accentColor: '#61afef',
        }}
      />

      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', whiteSpace: 'nowrap' }}>
        <span style={{ fontSize: '12px', color: '#8b949e' }}>
          Position: <strong style={{ color: '#abb2bf' }}>{events.length > 0 ? scrubIndex + 1 : 0}</strong> / {events.length}
        </span>

        <span style={{ fontSize: '12px', background: '#0d1017', padding: '4px 10px', borderRadius: '4px', border: '1px solid #242936' }}>
          Events recorded: <strong style={{ color: '#98c379' }}>{events.length}</strong>
        </span>

        {currentEvent && (
          <span
            style={{
              fontSize: '12px',
              maxWidth: '300px',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              color: '#d19a66',
            }}
            title={`[${currentEventType}] ${currentEvent.details}`}
          >
            [{currentEventType}] {currentEvent.details}
          </span>
        )}
      </div>
    </div>
  );
};

export default TimeTravelScrubber;
