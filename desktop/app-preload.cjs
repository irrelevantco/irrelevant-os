const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("irrelevantWorker", {
  pair: () => ipcRenderer.invoke("worker-pair"),
});
contextBridge.exposeInMainWorld("irrelevantAuth", {
  open: (url) => ipcRenderer.invoke("auth-open", url),
});

if (process.platform === "win32") {
  contextBridge.exposeInMainWorld("irrelevantUpdates", {
    info: () => ipcRenderer.invoke("app-update-info"),
    check: () => ipcRenderer.invoke("app-update-check"),
  });
  window.addEventListener(
    "load",
    () => document.documentElement.classList.add("windows-overlay"),
    { once: true },
  );
}
