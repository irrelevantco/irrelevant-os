const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("irrelevantWorker", {
  pair: () => ipcRenderer.invoke("worker-pair"),
});
contextBridge.exposeInMainWorld("irrelevantAuth", {
  open: (url) => ipcRenderer.invoke("auth-open", url),
});

if (process.platform === "win32")
  window.addEventListener(
    "load",
    () => document.documentElement.classList.add("windows-overlay"),
    { once: true },
  );
