import fs from 'fs';
import path from 'path';
import { getProjectRootDir } from './paths.js';

export interface PersonaConfig {
  id: string;
  displayName: string;
  role: string;
  badgeColor: string;
  icon: string;
  description: string;
  enabled: boolean;
  systemPrompt?: string;
}

export class PersonaRegistry {
  private personasDir: string;
  private personasMap: Map<string, PersonaConfig> = new Map();

  constructor(personasDir?: string) {
    this.personasDir = personasDir || path.resolve(getProjectRootDir(), 'personas');
    this.loadPersonas();
  }

  public loadPersonas(): void {
    this.personasMap.clear();

    if (!fs.existsSync(this.personasDir)) {
      try {
        fs.mkdirSync(this.personasDir, { recursive: true });
      } catch (e) {
        console.error('Failed to create personas directory:', e);
      }
      return;
    }

    const entries = fs.readdirSync(this.personasDir, { withFileTypes: true });

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;

      const personaFolder = path.join(this.personasDir, entry.name);
      const configPath = path.join(personaFolder, 'persona.json');

      if (fs.existsSync(configPath)) {
        try {
          const rawConfig = fs.readFileSync(configPath, 'utf-8');
          const config: PersonaConfig = JSON.parse(rawConfig);

          // Read optional system_prompt.txt
          const promptPath = path.join(personaFolder, 'system_prompt.txt');
          if (fs.existsSync(promptPath)) {
            config.systemPrompt = fs.readFileSync(promptPath, 'utf-8').trim();
          }

          if (config.id && config.enabled !== false) {
            this.personasMap.set(config.id.toLowerCase(), config);
          }
        } catch (err) {
          console.error(`Failed to parse persona config at ${configPath}:`, err);
        }
      }
    }
  }

  public getPersona(id: string): PersonaConfig | undefined {
    return this.personasMap.get(id.toLowerCase());
  }

  public listPersonas(): PersonaConfig[] {
    return Array.from(this.personasMap.values());
  }
}

export const globalPersonaRegistry = new PersonaRegistry();
