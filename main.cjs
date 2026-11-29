/**
 * Chez Tata — appli de bureau.
 * Fenêtre sécurisée qui affiche le site en ligne : l'appli est donc toujours à jour, sans réinstaller.
 * Sécurité : pas de Node dans la page, sandbox + isolation, navigation limitée au site, liens externes dans le navigateur.
 */
const { app, BrowserWindow, Menu, shell, session } = require("electron");
const path = require("path");
const config = require("./config.json");

const SITE = new URL(process.env.CHEZTATA_URL || config.url);
const SITE_ORIGIN = SITE.origin;
const EXTERNAL_OK = /^(https:|mailto:|tel:)/i;

let win = null;

function isInternal(url) {
  try {
    return new URL(url).origin === SITE_ORIGIN;
  } catch {
    return false;
  }
}

function openExternal(url) {
  if (EXTERNAL_OK.test(url)) shell.openExternal(url);
}

function loadOffline() {
  if (!win) return;
  win.loadFile(path.join(__dirname, "offline.html"), { query: { u: SITE.href } });
}

function createWindow() {
  win = new BrowserWindow({
    width: 1100,
    height: 820,
    minWidth: 380,
    minHeight: 600,
    backgroundColor: "#FFF7ED",
    title: "Chez Tata",
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      spellcheck: false,
    },
  });

  win.once("ready-to-show", () => win.show());

  // Le site reste dans l'appli ; tout le reste (WhatsApp, mail, téléphone…) s'ouvre à l'extérieur
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isInternal(url)) return { action: "allow" };
    openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (event, url) => {
    if (url.startsWith("file://")) return; // page hors-ligne locale
    if (!isInternal(url)) {
      event.preventDefault();
      openExternal(url);
    }
  });

  // Pas de connexion : page hors-ligne avec bouton « Réessayer »
  win.webContents.on("did-fail-load", (_e, code, _desc, url, isMainFrame) => {
    if (isMainFrame && code !== -3 && url.startsWith("http")) loadOffline();
  });

  win.loadURL(SITE.href);
  win.on("closed", () => {
    win = null;
  });
}

app.whenReady().then(() => {
  // Aucune permission accordée, sauf les notifications
  session.defaultSession.setPermissionRequestHandler((_wc, permission, cb) => cb(permission === "notifications"));
  session.defaultSession.setPermissionCheckHandler((_wc, permission) => permission === "notifications");

  const isMac = process.platform === "darwin";
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      ...(isMac ? [{ role: "appMenu" }] : []),
      { role: "editMenu" },
      {
        label: "Affichage",
        submenu: [{ role: "reload" }, { role: "togglefullscreen" }, { role: "resetZoom" }, { role: "zoomIn" }, { role: "zoomOut" }],
      },
      { role: "windowMenu" },
    ])
  );

  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

// Une seule fenêtre à la fois
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });
}

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
