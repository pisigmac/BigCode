import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createServer, Server as HttpServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { CommandInterceptor } from '../src/server/commandInterceptor.js';
import { PtyManager } from '../src/server/ptyManager.js';
import { setupWebSocketServer, AUTH_TOKEN } from '../src/server/index.js';

describe('Destructive Command Interceptor', () => {
  describe('CommandInterceptor.isDangerous static method', () => {
    it('should identify rm -rf and destructive file deletion commands as dangerous', () => {
      expect(CommandInterceptor.isDangerous('rm -rf /')).toBe(true);
      expect(CommandInterceptor.isDangerous('rm -rf node_modules')).toBe(true);
      expect(CommandInterceptor.isDangerous('rm -r /tmp/data')).toBe(true);
      expect(CommandInterceptor.isDangerous('rm -f -r /var/logs')).toBe(true);
      expect(CommandInterceptor.isDangerous('rm --recursive --force /')).toBe(true);
      expect(CommandInterceptor.isDangerous('  rm -rf .  ')).toBe(true);
      expect(CommandInterceptor.isDangerous('RM -RF /')).toBe(true);
    });

    it('should identify database drop and truncate commands as dangerous', () => {
      expect(CommandInterceptor.isDangerous('drop database production')).toBe(true);
      expect(CommandInterceptor.isDangerous('DROP DATABASE act_db;')).toBe(true);
      expect(CommandInterceptor.isDangerous('drop table users')).toBe(true);
      expect(CommandInterceptor.isDangerous('drop schema public')).toBe(true);
      expect(CommandInterceptor.isDangerous('truncate table logs')).toBe(true);
    });

    it('should identify package manager installation commands as dangerous', () => {
      expect(CommandInterceptor.isDangerous('npm install')).toBe(true);
      expect(CommandInterceptor.isDangerous('npm install express')).toBe(true);
      expect(CommandInterceptor.isDangerous('npm i')).toBe(true);
      expect(CommandInterceptor.isDangerous('yarn add react')).toBe(true);
      expect(CommandInterceptor.isDangerous('pnpm add vitest')).toBe(true);
      expect(CommandInterceptor.isDangerous('pip install requests')).toBe(true);
    });

    it('should identify system privilege escalation and destructive git operations as dangerous', () => {
      expect(CommandInterceptor.isDangerous('sudo rm -rf /')).toBe(true);
      expect(CommandInterceptor.isDangerous('git reset --hard HEAD~1')).toBe(true);
      expect(CommandInterceptor.isDangerous('git push --force origin main')).toBe(true);
      expect(CommandInterceptor.isDangerous('git push -f origin main')).toBe(true);
      expect(CommandInterceptor.isDangerous('git clean -fd')).toBe(true);
      expect(CommandInterceptor.isDangerous('chmod -R 777 /var/www')).toBe(true);
    });

    it('should return false for harmless / routine commands', () => {
      expect(CommandInterceptor.isDangerous('ls -la')).toBe(false);
      expect(CommandInterceptor.isDangerous('cd src')).toBe(false);
      expect(CommandInterceptor.isDangerous('git status')).toBe(false);
      expect(CommandInterceptor.isDangerous('npm test')).toBe(false);
      expect(CommandInterceptor.isDangerous('npm run build')).toBe(false);
      expect(CommandInterceptor.isDangerous('echo "hello world"')).toBe(false);
      expect(CommandInterceptor.isDangerous('cat package.json')).toBe(false);
    });

    it('should return false for empty, null, or invalid inputs', () => {
      expect(CommandInterceptor.isDangerous('')).toBe(false);
      expect(CommandInterceptor.isDangerous('   ')).toBe(false);
      expect(CommandInterceptor.isDangerous(null as any)).toBe(false);
      expect(CommandInterceptor.isDangerous(undefined as any)).toBe(false);
    });
  });

  describe('custom interceptor rules', () => {
    it('adds and removes a user-defined pattern', () => {
      expect(CommandInterceptor.isDangerous('terraform apply')).toBe(false);
      expect(CommandInterceptor.addCustomRule('terraform apply')).toBe(true);
      expect(CommandInterceptor.isDangerous('terraform apply -auto-approve')).toBe(true);
      expect(CommandInterceptor.removeCustomRule('terraform apply')).toBe(true);
      expect(CommandInterceptor.isDangerous('terraform apply')).toBe(false);
    });
  });

  describe('CommandInterceptor instance method', () => {
    it('should mirror static behavior using class instance', () => {
      const interceptor = new CommandInterceptor();
      expect(interceptor.isDangerous('rm -rf /')).toBe(true);
      expect(interceptor.isDangerous('ls -la')).toBe(false);
    });
  });

  describe('WebSocket Destructive Command Interceptor Integration', () => {
    let ptyManager: PtyManager;
    let httpServer: Server;
    let wss: WebSocketServer;
    let port: number;

    beforeEach(async () => {
      ptyManager = new PtyManager();
      httpServer = createServer();
      wss = new WebSocketServer({ noServer: true });

      httpServer.on('upgrade', (request, socket, head) => {
        const url = new URL(request.url || '', 'http://localhost');
        const token = url.searchParams.get('token');
        if (url.pathname === '/ws' && token === AUTH_TOKEN) {
          wss.handleUpgrade(request, socket, head, (ws) => {
            wss.emit('connection', ws, request);
          });
        } else {
          socket.destroy();
        }
      });

      setupWebSocketServer(wss, ptyManager);

      await new Promise<void>((resolve) => {
        httpServer.listen(0, '127.0.0.1', () => resolve());
      });
      port = (httpServer.address() as any).port;
    });

    afterEach(async () => {
      wss.close();
      await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    });

    it('should stream characters immediately to PTY shell for real-time responsiveness', async () => {
      const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?sessionId=test-stream-ws&agent=bash&token=${AUTH_TOKEN}`);
      await new Promise<void>((resolve) => ws.on('open', resolve));

      const session = ptyManager.getSession('test-stream-ws');
      expect(session).toBeDefined();

      const written: string[] = [];
      const origWrite = session!.shell.write.bind(session!.shell);
      session!.shell.write = (data: string) => {
        written.push(data);
        return origWrite(data);
      };

      ws.send(JSON.stringify({ type: 'input', data: 'ls -la' }));
      await new Promise((resolve) => setTimeout(resolve, 50));

      // Characters are streamed immediately to PTY shell
      expect(written.join('')).toContain('ls -la');
      ws.close();
    });

    it('should intercept dangerous input on Enter, send { type: "intercept" }, and execute on authorize', async () => {
      const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?sessionId=test-intercept-ws&agent=bash&token=${AUTH_TOKEN}`);
      await new Promise<void>((resolve) => ws.on('open', resolve));

      const session = ptyManager.getSession('test-intercept-ws');
      expect(session).toBeDefined();

      const written: string[] = [];
      const origWrite = session!.shell.write.bind(session!.shell);
      session!.shell.write = (data: string) => {
        written.push(data);
        return origWrite(data);
      };

      const dangerousCmd = 'rm -rf /tmp/testdir';

      const interceptReceived = new Promise<any>((resolve) => {
        ws.on('message', function handler(raw) {
          const msg = JSON.parse(raw.toString());
          if (msg.type === 'intercept') {
            ws.off('message', handler);
            resolve(msg);
          }
        });
      });

      ws.send(JSON.stringify({ type: 'input', data: dangerousCmd + '\r' }));

      const msg = await interceptReceived;
      expect(msg.type).toBe('intercept');
      expect(msg.command).toBe(dangerousCmd);
      // \r was NOT written to shell prior to authorization
      expect(written).not.toContain('\r');

      written.length = 0;
      ws.send(JSON.stringify({ type: 'authorize' }));
      await new Promise((resolve) => setTimeout(resolve, 50));

      // \r written to execute command on authorize
      expect(written).toContain('\r');

      ws.close();
    });

    it('should ignore un-intercepted authorize frames when no command is pending', async () => {
      const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?sessionId=test-unintercepted-ws&agent=bash&token=${AUTH_TOKEN}`);

      await new Promise<void>((resolve) => ws.on('open', resolve));

      const session = ptyManager.getSession('test-unintercepted-ws');
      expect(session).toBeDefined();

      const written: string[] = [];
      const origWrite = session!.shell.write.bind(session!.shell);
      session!.shell.write = (data: string) => {
        written.push(data);
        return origWrite(data);
      };

      ws.send(JSON.stringify({ type: 'authorize' }));
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(written.length).toBe(0);

      ws.close();
    });

    it('should clear pendingCommand and send Ctrl+C on deny frame', async () => {
      const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?sessionId=test-deny-ws&agent=bash&token=${AUTH_TOKEN}`);

      await new Promise<void>((resolve) => ws.on('open', resolve));

      const session = ptyManager.getSession('test-deny-ws');
      expect(session).toBeDefined();

      const written: string[] = [];
      const origWrite = session!.shell.write.bind(session!.shell);
      session!.shell.write = (data: string) => {
        written.push(data);
        return origWrite(data);
      };

      const dangerousCmd = 'drop database production';

      const interceptReceived = new Promise<any>((resolve) => {
        ws.on('message', function handler(raw) {
          const msg = JSON.parse(raw.toString());
          if (msg.type === 'intercept') {
            ws.off('message', handler);
            resolve(msg);
          }
        });
      });

      ws.send(JSON.stringify({ type: 'input', data: dangerousCmd + '\r' }));
      await interceptReceived;
      await new Promise((resolve) => setTimeout(resolve, 50));

      written.length = 0;
      ws.send(JSON.stringify({ type: 'deny' }));
      await new Promise((resolve) => setTimeout(resolve, 50));

      // Ctrl+C (\x03) was sent to cancel line
      expect(written).toContain('\x03');

      written.length = 0;
      ws.send(JSON.stringify({ type: 'authorize' }));
      await new Promise((resolve) => setTimeout(resolve, 50));

      // Subsequent authorize is ignored
      expect(written.length).toBe(0);

      ws.close();
    });
  });
});


