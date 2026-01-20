const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    getLibrary: () => ipcRenderer.invoke('lib:list'),
    saveToLibrary: (filename, data) => ipcRenderer.invoke('lib:save', { filename, data }),
    deleteFromLibrary: (filename) => ipcRenderer.invoke('lib:delete', filename)
});

window.addEventListener('DOMContentLoaded', () => {
    console.log('MnM App Loaded');
});
