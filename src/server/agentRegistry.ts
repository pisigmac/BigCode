import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { getProjectRootDir } from './paths.js';

export interface AgentConfig {
  id: string;
  displayName: string;
  command: string;
  args: string[];
  fallbackCommand: string;
  badgeColor: string;
  icon: string;
  description: string;
  enabled: boolean;
  systemPrompt?: string;
  env?: Record<string, string>;
}

export class AgentRegistry {
  private agentsDir: string;
  private agentsMap: Map<string, AgentConfig> = new Map();

  constructor(agentsDir?: string) {
    this.agentsDir = agentsDir || path.resolve(getProjectRootDir(), 'agents');
    this.loadAgents();
  }

  public loadAgents(): void {
    this.agentsMap.clear();

    if (!fs.existsSync(this.agentsDir)) {
      try {
        fs.mkdirSync(this.agentsDir, { recursive: true });
      } catch (e) {
        console.error('Failed to create agents directory:', e);
      }
      return;
    }

    const entries = fs.readdirSync(this.agentsDir, { withFileTypes: true });

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;

      const agentFolder = path.join(this.agentsDir, entry.name);
      const configPath = path.join(agentFolder, 'config.json');

      if (fs.existsSync(configPath)) {
        try {
          const rawConfig = fs.readFileSync(configPath, 'utf-8');
          const config: AgentConfig = JSON.parse(rawConfig);

          // Read optional system_prompt.txt
          const promptPath = path.join(agentFolder, 'system_prompt.txt');
          if (fs.existsSync(promptPath)) {
            config.systemPrompt = fs.readFileSync(promptPath, 'utf-8').trim();
          }

          // Read optional env.json
          const envPath = path.join(agentFolder, 'env.json');
          if (fs.existsSync(envPath)) {
            try {
              config.env = JSON.parse(fs.readFileSync(envPath, 'utf-8'));
            } catch (e) {}
          }

          if (config.id && config.enabled !== false) {
            this.agentsMap.set(config.id.toLowerCase(), config);
          }
        } catch (err) {
          console.error(`Failed to parse agent config at ${configPath}:`, err);
        }
      }
    }
  }

  public getAgent(id: string): AgentConfig | undefined {
    const normalized = id.toLowerCase();
    // Handle backward compatibility for legacy 'agy' name
    if (normalized === 'agy') {
      return this.agentsMap.get('antigravity');
    }
    return this.agentsMap.get(normalized);
  }

  public isAvailable(id: string): boolean {
    const agent = this.getAgent(id);
    if (!agent) return id === 'bash' || id === 'sh';
    const binaryToCheck = (agent.command === 'bash' && agent.args && agent.args[0] === '-c') 
      ? agent.args[1].split(' ')[0] 
      : agent.command;
    return this.isCommandAvailable(binaryToCheck);
  }

  public listAgents(): Array<AgentConfig & { available: boolean }> {
    return Array.from(this.agentsMap.values()).map((a) => {
      const binaryToCheck = (a.command === 'bash' && a.args && a.args[0] === '-c') 
        ? a.args[1].split(' ')[0] 
        : a.command;
      return {
        ...a,
        available: this.isCommandAvailable(binaryToCheck),
      };
    });
  }

  public resolveCommand(id: string): {
    command: string;
    args: string[];
    env: Record<string, string>;
    fellBack: boolean;
    requestedCommand: string;
  } {
    const agent = this.getAgent(id);
    const fallback = { command: 'bash', args: [] as string[], env: {} as Record<string, string>, fellBack: true, requestedCommand: id };

    if (!agent) {
      return fallback;
    }

    const targetCmd = agent.command;
    const isAvailable = this.isCommandAvailable(targetCmd);

    if (isAvailable) {
      return {
        command: targetCmd,
        args: agent.args || [],
        env: agent.env || {},
        fellBack: false,
        requestedCommand: targetCmd,
      };
    }
    console.warn(`Target agent binary '${targetCmd}' not found on PATH. Falling back to '${agent.fallbackCommand || 'bash'}'.`);
    return {
      command: agent.fallbackCommand || 'bash',
      args: [],
      env: {},
      fellBack: true,
      requestedCommand: targetCmd,
    };
  }

  public isCommandAvailable(cmd: string): boolean {
    if (cmd === 'bash' || cmd === 'sh' || cmd === 'powershell.exe' || cmd === 'cmd.exe') {
      return true;
    }
    try {
      const checkCmd = process.platform === 'win32' ? `where ${cmd}` : `which ${cmd}`;
      execSync(checkCmd, { stdio: 'ignore' });
      return true;
    } catch (e) {
      return false;
    }
  }
}

export const globalAgentRegistry = new AgentRegistry();
