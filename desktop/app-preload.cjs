const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("irrelevantWorker", {
  pair: () => ipcRenderer.invoke("worker-pair"),
});
contextBridge.exposeInMainWorld("irrelevantAuth", {
  open: (url) => ipcRenderer.invoke("auth-open", url),
});
