const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("irrelevantSetup", {
  importEnvironment: () => ipcRenderer.invoke("import-environment"),
  connect: (config) => ipcRenderer.invoke("connect", config),
});

if (process.platform === "win32")
  window.addEventListener(
    "load",
    () => document.documentElement.classList.add("windows-overlay"),
    { once: true },
  );
