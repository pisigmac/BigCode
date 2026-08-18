import { contextBridge, ipcRenderer } from 'electron';
// Expose secure desktop bridge API to window context
contextBridge.exposeInMainWorld('__BIGCODE_DESKTOP__', {
    isDesktop: true,
    platform: process.platform,
    version: '1.0.0',
    // Native Desktop IPC Methods (GAP D-07)
    selectDirectory: () => ipcRenderer.invoke('dialog:selectDirectory'),
    showNotification: (title, body) => ipcRenderer.invoke('notification:show', { title, body }),
});
