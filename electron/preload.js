const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('mizanNative', {
  platform: 'windows',
  load: () => ipcRenderer.invoke('data:load'),
  save: (data) => ipcRenderer.invoke('data:save', data),
  version: () => ipcRenderer.invoke('app:version'),
  backupExport: (data, name) => ipcRenderer.invoke('backup:export', data, name),
  backupImport: () => ipcRenderer.invoke('backup:import'),
  pdf: (doc) => ipcRenderer.invoke('report:pdf', doc),
  print: (doc) => ipcRenderer.invoke('report:print', doc),
  openExternal: (url) => ipcRenderer.invoke('app:openExternal', url),
  openPath: (p) => ipcRenderer.invoke('app:openPath', p),
  update: {
    check: () => ipcRenderer.invoke('update:check'),
    download: () => ipcRenderer.invoke('update:download'),
    install: () => ipcRenderer.invoke('update:install'),
    on: (cb) => ipcRenderer.on('update:event', (_e, evt) => cb(evt)),
  },
});
