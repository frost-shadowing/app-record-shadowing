import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { app, BrowserWindow, ipcMain, shell } from "electron";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isDev = !app.isPackaged;
let mainWindow = null;

function getSourceLinksPath() {
  return path.join(app.getPath("userData"), "source-links.json");
}

function normalizeSourceLink(sourceLink) {
  const label = String(sourceLink?.label || "").trim();
  const url = String(sourceLink?.url || "").trim();
  const parsedUrl = new URL(url);

  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
    throw new Error("URL must use HTTP or HTTPS.");
  }

  return {
    id: String(sourceLink?.id || `${Date.now()}-${Math.random().toString(36).slice(2)}`),
    label: label || parsedUrl.hostname,
    url: parsedUrl.href
  };
}

async function readSourceLinks() {
  try {
    const content = await fs.readFile(getSourceLinksPath(), "utf8");
    const links = JSON.parse(content);
    return Array.isArray(links) ? links.map(normalizeSourceLink) : [];
  } catch (error) {
    if (error?.code === "ENOENT") {
      return [];
    }

    console.error("Failed to load source links.", error);
    throw new Error("保存済み URL を読み込めませんでした。");
  }
}

async function writeSourceLinks(links) {
  try {
    await fs.writeFile(getSourceLinksPath(), `${JSON.stringify(links, null, 2)}\n`, "utf8");
  } catch (error) {
    console.error("Failed to save source links.", error);
    throw new Error("URL を保存できませんでした。");
  }
}

function isMicrophonePermission(permission) {
  return permission === "media" || permission === "audioCapture";
}

async function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 980,
    minHeight: 680,
    title: "Shadowing Practice",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  // The renderer requests microphone access only when the learner starts recording.
  mainWindow.webContents.session.setPermissionCheckHandler((_webContents, permission) => isMicrophonePermission(permission));
  mainWindow.webContents.session.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(isMicrophonePermission(permission));
  });

  if (isDev) {
    await mainWindow.loadURL("http://localhost:5173");
  } else {
    await mainWindow.loadFile(path.join(app.getAppPath(), "dist", "index.html"));
  }

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

ipcMain.handle("source-links:list", () => readSourceLinks());
ipcMain.handle("source-links:add", async (_event, sourceLink) => {
  const normalizedLink = normalizeSourceLink(sourceLink);
  const links = await readSourceLinks();
  const nextLinks = [normalizedLink, ...links.filter((link) => link.url !== normalizedLink.url)];
  await writeSourceLinks(nextLinks);
  return nextLinks;
});
ipcMain.handle("source-links:remove", async (_event, id) => {
  const links = await readSourceLinks();
  const nextLinks = links.filter((link) => link.id !== id);
  await writeSourceLinks(nextLinks);
  return nextLinks;
});
ipcMain.handle("source-links:open", async (_event, sourceLink) => {
  const normalizedLink = normalizeSourceLink(sourceLink);
  await shell.openExternal(normalizedLink.url);
});

app.whenReady().then(() => {
  createMainWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
