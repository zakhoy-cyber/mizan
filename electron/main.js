const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const DIST = path.join(__dirname, '..', 'dist');
const dataDir = () => app.getPath('userData');
const dataFile = () => path.join(dataDir(), 'mizan-data.json');
const backupDir = () => path.join(dataDir(), 'backups');

let win = null;

// ---------- startup log and safe mode ----------
// A small log in the data folder, so a start-up problem can be diagnosed.
const logFile = () => path.join(dataDir(), 'startup.log');
function log(...parts) {
  try {
    fs.mkdirSync(dataDir(), { recursive: true });
    fs.appendFileSync(logFile(), `${new Date().toISOString()} ${parts.map((x) => (x instanceof Error ? x.stack : String(x))).join(' ')}\n`);
  } catch { /* logging must never stop the program */ }
}
function trimLog() {
  try { const t = fs.readFileSync(logFile(), 'utf8'); if (t.length > 200000) fs.writeFileSync(logFile(), t.slice(-60000)); } catch { /* no log yet */ }
}
// If the previous start never reached a visible window, start without graphics
// acceleration this time: a faulty graphics driver is the usual cause.
const startFlag = () => path.join(dataDir(), 'starting.flag');
const gotLock = app.requestSingleInstanceLock();
let safeMode = false;
if (gotLock) {
  try {
    trimLog();
    safeMode = fs.existsSync(startFlag()) || process.argv.includes('--safe');
    if (safeMode) app.disableHardwareAcceleration();
    fs.mkdirSync(dataDir(), { recursive: true });
    fs.writeFileSync(startFlag(), String(Date.now()));
  } catch (err) { log('flag error', err); }
}
log('--- start', app.getVersion(), process.platform, process.getSystemVersion(), safeMode ? 'SAFE-MODE' : '', gotLock ? '' : 'ALREADY-RUNNING');
process.on('uncaughtException', (err) => {
  log('uncaughtException', err);
  try { dialog.showErrorBox('Mizan', String(err && err.stack || err)); } catch { /* no dialog available */ }
});
process.on('unhandledRejection', (err) => log('unhandledRejection', err));

// ---------- storage ----------
function readData() {
  for (const f of [dataFile(), dataFile() + '.bak']) {
    try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { /* try the next copy */ }
  }
  return null;
}

// Written to a temp file first, then swapped in, so a crash never leaves a half-written file.
function writeData(data) {
  const file = dataFile();
  const json = JSON.stringify(data);
  fs.mkdirSync(dataDir(), { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, json, 'utf8');
  if (fs.existsSync(file)) fs.copyFileSync(file, file + '.bak');
  fs.renameSync(tmp, file);
  dailyBackup(json);
  return true;
}

// One automatic copy per day, the newest 30 are kept.
function dailyBackup(json) {
  try {
    fs.mkdirSync(backupDir(), { recursive: true });
    const d = new Date();
    const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    fs.writeFileSync(path.join(backupDir(), `mizan-${stamp}.json`), json, 'utf8');
    const files = fs.readdirSync(backupDir()).filter((f) => /^mizan-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
    for (const f of files.slice(0, Math.max(0, files.length - 30))) fs.unlinkSync(path.join(backupDir(), f));
  } catch { /* a failed automatic copy must not block saving */ }
}

// ---------- window ----------
function createWindow() {
  win = new BrowserWindow({
    width: 1360, height: 860, minWidth: 980, minHeight: 640,
    backgroundColor: '#071238', show: false,
    icon: path.join(__dirname, '..', 'assets', process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#071238', symbolColor: '#FFFFFF', height: 40 },
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  // Show the window as soon as it is ready, and in any case shortly after:
  // it must never stay hidden.
  const reveal = (why) => {
    if (!win || win.isDestroyed()) return;
    if (!win.isVisible()) { log('show window:', why); win.show(); }
    try { fs.unlinkSync(startFlag()); } catch { /* already removed */ }
  };
  win.once('ready-to-show', () => reveal('ready-to-show'));
  win.webContents.once('did-finish-load', () => { log('page loaded'); setTimeout(() => reveal('did-finish-load'), 300); });
  setTimeout(() => reveal('timeout'), 4000);
  win.webContents.on('did-fail-load', (_e, code, desc, url) => { log('did-fail-load', code, desc, url); reveal('load failed'); });
  win.webContents.on('render-process-gone', (_e, d) => log('render-process-gone', d.reason, d.exitCode));
  win.webContents.on('preload-error', (_e, p, err) => log('preload-error', p, err));
  win.webContents.on('console-message', (_e, level, message, line, source) => { if (level >= 2) log('page', message, source, line); });
  win.loadFile(path.join(DIST, 'index.html')).catch((err) => log('loadFile', err));
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.on('closed', () => { win = null; });
}

// ---------- reports ----------
const FOOTER_MARK = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 92" width="9" height="8.3" style="vertical-align:-1px"><g transform="translate(-10 -16)"><rect x="10" y="16" width="100" height="34" rx="17" fill="#FF9A4D"/><rect x="43" y="16" width="34" height="92" rx="17" fill="#E8361C"/><path d="M43 50 V33 A17 17 0 0 1 77 33 V50 Z" fill="#B5180C"/></g></svg>';
const FOOTER = `<div style="width:100%;font-family:'Segoe UI',Arial,sans-serif;font-size:7.5px;color:#6B7699;padding:0 12mm;display:flex;justify-content:space-between;align-items:center;direction:ltr">
  <span>${FOOTER_MARK} Mizan &nbsp;|&nbsp; Developed by Tavrio Studio &nbsp;|&nbsp; tavriostudio.com</span>
  <span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`;

async function reportWindow(doc) {
  const w = new BrowserWindow({ show: false, width: 794, height: 1123, webPreferences: { contextIsolation: true, sandbox: true, javascript: true } });
  await w.loadFile(path.join(DIST, 'report.html'));
  await w.webContents.executeJavaScript(`(async () => {
    const d = ${JSON.stringify({ html: doc.html, lang: doc.lang, dir: doc.dir, title: doc.title })};
    document.documentElement.lang = d.lang; document.documentElement.dir = d.dir; document.title = d.title;
    document.body.innerHTML = d.html;
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; })));
    return true;
  })()`);
  return w;
}

async function makePdf(doc) {
  const w = await reportWindow(doc);
  try {
    return await w.webContents.printToPDF({
      pageSize: 'A4', printBackground: true, displayHeaderFooter: true,
      headerTemplate: '<span></span>', footerTemplate: FOOTER,
      margins: { top: 0.47, bottom: 0.62, left: 0.47, right: 0.47 },
    });
  } finally { w.destroy(); }
}

// ---------- updates ----------
let updater = null;
const send = (evt) => { if (win && !win.isDestroyed()) win.webContents.send('update:event', evt); };

function setupUpdater() {
  // app-update.yml is written into the installer when it is built from the GitHub repository.
  if (!app.isPackaged || !fs.existsSync(path.join(process.resourcesPath, 'app-update.yml'))) return;
  try {
    updater = require('electron-updater').autoUpdater;
    updater.autoDownload = false;
    updater.autoInstallOnAppQuit = true;
    updater.on('checking-for-update', () => send({ type: 'checking' }));
    updater.on('update-available', (info) => send({ type: 'available', version: info.version }));
    updater.on('update-not-available', () => send({ type: 'none' }));
    updater.on('download-progress', (p) => send({ type: 'progress', percent: p.percent }));
    updater.on('update-downloaded', () => send({ type: 'ready' }));
    updater.on('error', (err) => send({ type: 'error', message: String(err && err.message || err) }));
  } catch { updater = null; }
}

// ---------- ipc ----------
function registerIpc() {
  ipcMain.handle('data:load', () => readData());
  ipcMain.handle('data:save', (_e, data) => writeData(data));
  ipcMain.handle('app:version', () => app.getVersion());
  ipcMain.handle('app:openExternal', (_e, url) => { if (/^https:\/\//.test(String(url))) shell.openExternal(url); });
  ipcMain.handle('app:openPath', (_e, p) => shell.openPath(String(p)));

  ipcMain.handle('backup:export', async (_e, data, name) => {
    const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('documents'), name), filters: [{ name: 'Mizan backup', extensions: ['json'] }] });
    if (r.canceled || !r.filePath) return { ok: false };
    fs.writeFileSync(r.filePath, JSON.stringify(data, null, 2), 'utf8');
    return { ok: true, path: r.filePath };
  });
  ipcMain.handle('backup:import', async () => {
    const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: 'Mizan backup', extensions: ['json'] }] });
    if (r.canceled || !r.filePaths[0]) return { ok: false };
    try { return { ok: true, data: JSON.parse(fs.readFileSync(r.filePaths[0], 'utf8')) }; } catch { return { ok: false, error: 'bad' }; }
  });

  ipcMain.handle('report:pdf', async (_e, doc) => {
    const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('documents'), doc.fileName), filters: [{ name: 'PDF', extensions: ['pdf'] }] });
    if (r.canceled || !r.filePath) return { ok: false };
    try { fs.writeFileSync(r.filePath, await makePdf(doc)); return { ok: true, path: r.filePath }; } catch (err) { dialog.showErrorBox('Mizan', String(err && err.message || err)); return { ok: false }; }
  });
  ipcMain.handle('report:print', async (_e, doc) => {
    const w = await reportWindow(doc);
    return new Promise((resolve) => {
      w.webContents.print({ printBackground: true, pageSize: 'A4' }, (ok) => { w.destroy(); resolve({ ok }); });
    });
  });

  ipcMain.handle('update:check', async () => {
    if (!updater) return { enabled: false };
    try { await updater.checkForUpdates(); } catch { /* reported through the error event */ }
    return { enabled: true };
  });
  ipcMain.handle('update:download', async () => { if (updater) { try { await updater.downloadUpdate(); } catch { /* error event */ } } });
  ipcMain.handle('update:install', () => { if (updater) updater.quitAndInstall(true, true); });
}

// ---------- start ----------
if (!gotLock) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });
  app.on('child-process-gone', (_e, d) => log('child-process-gone', d.type, d.reason, d.exitCode));
  app.whenReady().then(() => {
    log('ready');
    Menu.setApplicationMenu(null);
    if (process.platform === 'win32') app.setAppUserModelId('com.tavriostudio.mizan');
    registerIpc();
    setupUpdater();
    createWindow();
    log('window created');
    // Used by the build check: writes a sample PDF and exits.
    if (process.env.MIZAN_SELFTEST) selfTest();
  });
  app.on('window-all-closed', () => app.quit());
}

async function selfTest() {
  try {
    const doc = JSON.parse(fs.readFileSync(process.env.MIZAN_SELFTEST, 'utf8'));
    fs.writeFileSync(process.env.MIZAN_SELFTEST_OUT, await makePdf(doc));
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    await wait(1900);
    fs.writeFileSync(process.env.MIZAN_SELFTEST_OUT + '.splash.png', (await win.webContents.capturePage()).toPNG());
    await wait(2600);
    fs.writeFileSync(process.env.MIZAN_SELFTEST_OUT + '.app.png', (await win.webContents.capturePage()).toPNG());
    writeData({ app: 'mizan', selftest: true });
    console.log('SELFTEST_OK', JSON.stringify(readData()));
  } catch (err) { console.log('SELFTEST_FAIL', err); }
  app.exit(0);
}
