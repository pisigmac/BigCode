import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Database } from '../src/server/database.js';
import { PtyManager } from '../src/server/ptyManager.js';
import { createApp, AUTH_TOKEN } from '../src/server/index.js';
import { Hono } from 'hono';

describe('Database & Timeline API', () => {
  let db: Database;
  let app: Hono;
  let ptyManager: PtyManager;

  beforeEach(async () => {
    db = new Database(':memory:');
    await db.init();
    ptyManager = new PtyManager();
    app = createApp(ptyManager, db);
  });

  afterEach(async () => {
    await db.close();
  });

  describe('Database Unit Tests', () => {
    it('should initialize database and start with empty timeline_events table', async () => {
      const events = await db.getEvents();
      expect(Array.isArray(events)).toBe(true);
      expect(events.length).toBe(0);
    });

    it('should log an event and assign id and timestamp', async () => {
      const event = await db.logEvent('AGENT_HANDOFF', 'Transferred context from pane-1 to pane-2');
      expect(event).toBeDefined();
      expect(event.id).toBe(1);
      expect(event.eventType).toBe('AGENT_HANDOFF');
      expect(event.details).toBe('Transferred context from pane-1 to pane-2');
      expect(event.timestamp).toBeDefined();
    });

    it('should retrieve logged events in chronological order', async () => {
      await db.logEvent('COMMAND_EXEC', 'npm run build');
      await db.logEvent('CONTEXT_PIN', 'Pinned auth.ts error trace');
      await db.logEvent('LOOP_TOGGLE', 'Autopilot turned ON');

      const events = await db.getEvents();
      expect(events.length).toBe(3);
      expect(events[0].eventType).toBe('COMMAND_EXEC');
      expect(events[1].eventType).toBe('CONTEXT_PIN');
      expect(events[2].eventType).toBe('LOOP_TOGGLE');
    });

    it('should handle complex stringified details', async () => {
      const complexDetails = JSON.stringify({ file: 'auth.ts', line: 42, error: 'Timeout' });
      const event = await db.logEvent('ERROR_LOGGED', complexDetails);
      expect(event.details).toBe(complexDetails);

      const events = await db.getEvents();
      expect(events.length).toBe(1);
      expect(events[0].details).toBe(complexDetails);
    });
  });

  describe('Timeline REST Endpoints', () => {
    it('GET /api/timeline should return list of timeline events', async () => {
      await db.logEvent('SESSION_START', 'Pane-1 active');

      const res = await app.request('/api/timeline', {
        headers: { 'X-ACT-Token': AUTH_TOKEN }
      });
      expect(res.status).toBe(200);

      const body = await res.json();
      expect(body.success).toBe(true);
      expect(Array.isArray(body.events)).toBe(true);
      expect(body.events.length).toBe(1);
      expect(body.events[0].eventType).toBe('SESSION_START');
    });

    it('POST /api/timeline/log should log a new event and return 200', async () => {
      const res = await app.request('/api/timeline/log', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'X-ACT-Token': AUTH_TOKEN 
        },
        body: JSON.stringify({
          eventType: 'USER_ACTION',
          details: 'Clicked handoff button',
        }),
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(body.event).toBeDefined();
      expect(body.event.eventType).toBe('USER_ACTION');

      const events = await db.getEvents();
      expect(events.length).toBe(1);
      expect(events[0].eventType).toBe('USER_ACTION');
    });

    it('POST /api/timeline/log should return 400 when eventType is missing', async () => {
      const res = await app.request('/api/timeline/log', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'X-ACT-Token': AUTH_TOKEN 
        },
        body: JSON.stringify({
          details: 'Missing eventType',
        }),
      });

      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.success).toBe(false);
      expect(body.error).toBe('eventType is required');
    });
  });
});
