const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('voiceApp', {
  getRoot: () => ipcRenderer.invoke('voices:get-root'),
  chooseRoot: () => ipcRenderer.invoke('voices:choose-root'),
  revealFile: (relPath) => ipcRenderer.invoke('voices:reveal', relPath),
  chooseExportPath: (options) => ipcRenderer.invoke('export:choose-path', options),
  writeExport: (payload) => ipcRenderer.invoke('export:write', payload),
  minimize: () => ipcRenderer.invoke('window:minimize'),
  toggleMaximize: () => ipcRenderer.invoke('window:toggle-maximize'),
  isMaximized: () => ipcRenderer.invoke('window:is-maximized'),
  closeWindow: () => ipcRenderer.invoke('window:close'),
  onWindowState: (callback) => {
    const handler = (event, maximized) => callback(maximized);
    ipcRenderer.on('window:state', handler);
    return () => ipcRenderer.removeListener('window:state', handler);
  },
});
