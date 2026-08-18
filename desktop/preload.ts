import { contextBridge, ipcRenderer } from 'electron';

// Expose secure desktop bridge API to window context
contextBridge.exposeInMainWorld('__BIGCODE_DESKTOP__', {
  isDesktop: true,
  platform: process.platform,
  version: '1.0.0',

  // Native Desktop IPC Methods (GAP D-07)
  selectDirectory: (): Promise<string | null> => ipcRenderer.invoke('dialog:selectDirectory'),
  showNotification: (title: string, body: string): Promise<boolean> =>
    ipcRenderer.invoke('notification:show', { title, body }),
});
