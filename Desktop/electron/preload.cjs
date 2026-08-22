const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("sourceLinksApi", {
  list: () => ipcRenderer.invoke("source-links:list"),
  add: (sourceLink) => ipcRenderer.invoke("source-links:add", sourceLink),
  remove: (id) => ipcRenderer.invoke("source-links:remove", id),
  open: (sourceLink) => ipcRenderer.invoke("source-links:open", sourceLink)
});