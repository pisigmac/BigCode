import { describe, it, expect } from 'vitest';
import {
  createDefaultCollaborationConfig,
  formatContextPipeline,
  formatCollaborationConfig,
  CollaborationConfig,
} from '../src/client/components/CollaborationLoop.tsx';

describe('Cooperative Multi-Agent Collaboration Loop', () => {
  describe('createDefaultCollaborationConfig', () => {
    it('should return default collaboration configuration object with valid initial values', () => {
      const config = createDefaultCollaborationConfig();
      expect(config).toBeDefined();
      expect(config.enabled).toBe(true);
      expect(config.autoPipe).toBe(true);
      expect(config.sourceAgent).toBe('agy');
      expect(config.targetAgent).toBe('claude');
      expect(config.iterationCount).toBe(0);
      expect(config.intervalSeconds).toBe(10);
      expect(config.status).toBe('ACTIVE');
    });
  });

  describe('formatContextPipeline', () => {
    it('should format context pipeline string correctly with enabled auto-pipe and given parameters', () => {
      const formatted = formatContextPipeline('agy', 'claude', 5, true);
      expect(formatted).toContain('[Collaboration Pipeline]:');
      expect(formatted).toContain('agy ➔ claude');
      expect(formatted).toContain('Iterations: 5');
      expect(formatted).toContain('Auto-Pipe: ENABLED');
    });

    it('should format context pipeline string with disabled auto-pipe state', () => {
      const formatted = formatContextPipeline('agent-1', 'agent-2', 0, false);
      expect(formatted).toContain('agent-1 ➔ agent-2');
      expect(formatted).toContain('Iterations: 0');
      expect(formatted).toContain('Auto-Pipe: DISABLED');
    });

    it('should handle empty or fallback arguments gracefully', () => {
      const formatted = formatContextPipeline('', '', -2, false);
      expect(formatted).toContain('unknown ➔ unknown');
      expect(formatted).toContain('Iterations: 0');
      expect(formatted).toContain('Auto-Pipe: DISABLED');
    });
  });

  describe('formatCollaborationConfig', () => {
    it('should format active collaboration loop config overview', () => {
      const config: CollaborationConfig = {
        enabled: true,
        autoPipe: true,
        sourceAgent: 'agy',
        targetAgent: 'claude',
        iterationCount: 3,
        intervalSeconds: 10,
        status: 'ACTIVE',
      };
      const result = formatCollaborationConfig(config);
      expect(result).toContain('[Cooperative Loop]');
      expect(result).toContain('Status: ACTIVE');
      expect(result).toContain('Route: agy -> claude');
      expect(result).toContain('Iterations: 3');
      expect(result).toContain('Auto-Pipe: ON');
    });

    it('should format paused collaboration loop config overview when autoPipe is disabled', () => {
      const config: CollaborationConfig = {
        enabled: true,
        autoPipe: false,
        sourceAgent: 'agy',
        targetAgent: 'claude',
        iterationCount: 10,
        intervalSeconds: 15,
        status: 'PAUSED',
      };
      const result = formatCollaborationConfig(config);
      expect(result).toContain('Status: PAUSED');
      expect(result).toContain('Auto-Pipe: OFF');
    });

    it('should format disabled collaboration loop config overview when loop is OFF', () => {
      const config: CollaborationConfig = {
        enabled: false,
        autoPipe: true,
        sourceAgent: 'agy',
        targetAgent: 'claude',
        iterationCount: 2,
        intervalSeconds: 10,
        status: 'OFF',
      };
      const result = formatCollaborationConfig(config);
      expect(result).toContain('Status: OFF');
    });
  });

  describe('Collaboration Loop Configuration Logic', () => {
    it('should support toggle operations and iteration counting logic', () => {
      let config = createDefaultCollaborationConfig();

      // Step iteration
      config.iterationCount += 1;
      expect(config.iterationCount).toBe(1);

      // Disable autoPipe
      config.autoPipe = false;
      config.status = config.enabled ? (config.autoPipe ? 'ACTIVE' : 'PAUSED') : 'OFF';
      expect(config.status).toBe('PAUSED');

      // Disable loop
      config.enabled = false;
      config.status = config.enabled ? (config.autoPipe ? 'ACTIVE' : 'PAUSED') : 'OFF';
      expect(config.status).toBe('OFF');

      // Reset iterations
      config.iterationCount = 0;
      expect(config.iterationCount).toBe(0);
    });
  });
});
