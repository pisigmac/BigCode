export type TargetKind = 'local' | 'ssh' | 'docker' | 'k8s';

export interface SessionTarget {
  kind: TargetKind;
  host?: string;
  user?: string;
  port?: number;
  container?: string;
  namespace?: string;
  pod?: string;
  k8sContainer?: string;
  remoteShell?: string;
}

export function parseTargetFromSearch(params: URLSearchParams): SessionTarget {
  const kind = (params.get('target') || 'local').toLowerCase();
  if (kind !== 'ssh' && kind !== 'docker' && kind !== 'k8s') {
    return { kind: 'local' };
  }
  const portRaw = params.get('port');
  const port = portRaw ? Number(portRaw) : undefined;
  return {
    kind,
    host: params.get('host') || undefined,
    user: params.get('user') || undefined,
    port: port && Number.isFinite(port) ? port : undefined,
    container: params.get('container') || undefined,
    namespace: params.get('namespace') || 'default',
    pod: params.get('pod') || undefined,
    k8sContainer: params.get('k8sContainer') || undefined,
    remoteShell: params.get('remoteShell') || undefined,
  };
}

export function targetQuery(t?: SessionTarget): string {
  if (!t || t.kind === 'local') return '';
  const p = new URLSearchParams();
  p.set('target', t.kind);
  if (t.host) p.set('host', t.host);
  if (t.user) p.set('user', t.user);
  if (t.port) p.set('port', String(t.port));
  if (t.container) p.set('container', t.container);
  if (t.namespace) p.set('namespace', t.namespace);
  if (t.pod) p.set('pod', t.pod);
  if (t.k8sContainer) p.set('k8sContainer', t.k8sContainer);
  if (t.remoteShell) p.set('remoteShell', t.remoteShell);
  return `&${p.toString()}`;
}

export function targetLabel(t?: SessionTarget): string {
  if (!t || t.kind === 'local') return 'local';
  if (t.kind === 'ssh') return `${t.user ? `${t.user}@` : ''}${t.host || 'ssh'}`;
  if (t.kind === 'docker') return `docker:${t.container || '?'}`;
  return `k8s:${t.namespace || 'default'}/${t.pod || '?'}`;
}

export function resolveTargetSpawn(
  target: SessionTarget,
  agentCommand: string,
  agentArgs: string[]
): { command: string; args: string[] } {
  const shell = target.remoteShell || 'sh';

  if (target.kind === 'ssh') {
    if (!target.host) throw new Error('ssh target requires host');
    const dest = target.user ? `${target.user}@${target.host}` : target.host;
    const args = ['-tt', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=8'];
    if (target.port) args.push('-p', String(target.port));
    args.push(dest);
    if (agentCommand && agentCommand !== 'bash' && agentCommand !== 'sh') {
      args.push(agentCommand, ...agentArgs);
    }
    return { command: 'ssh', args };
  }

  if (target.kind === 'docker') {
    if (!target.container) throw new Error('docker target requires container');
    const args = ['exec', '-it', target.container];
    if (agentCommand && agentCommand !== 'bash' && agentCommand !== 'sh') {
      args.push(agentCommand, ...agentArgs);
    } else {
      args.push(shell);
    }
    return { command: 'docker', args };
  }

  if (target.kind === 'k8s') {
    if (!target.pod) throw new Error('k8s target requires pod');
    const args = ['exec', '-it', '-n', target.namespace || 'default', target.pod];
    if (target.k8sContainer) args.push('-c', target.k8sContainer);
    args.push('--');
    if (agentCommand && agentCommand !== 'bash' && agentCommand !== 'sh') {
      args.push(agentCommand, ...agentArgs);
    } else {
      args.push(shell);
    }
    return { command: 'kubectl', args };
  }

  return { command: agentCommand, args: agentArgs };
}
