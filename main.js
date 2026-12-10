'use strict';
const { app, BrowserWindow, ipcMain, dialog, protocol, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const libmod = require('./lib/library');
const listsmod = require('./lib/lists');
const versionsmod = require('./lib/versions');
const importer = require('./lib/jar/importer');
const { findInstalledJars } = require('./lib/jar/detect');
const musicmod = require('./lib/jar/music');
const { Worker } = require('worker_threads');
const uimod = require('./lib/jar/ui');

const APP_DIR = path.join(__dirname, 'app');
const DATA_DIR = process.env.MCTIER_DATA || (app.isPackaged ? path.join(app.getPath('userData'), 'data') : path.join(__dirname, 'data'));
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
const UI_DIR = path.join(DATA_DIR, 'ui');
const lists = listsmod.create(DATA_DIR);
const versions = versionsmod.create(DATA_DIR); // one item library per Minecraft version (data/versions/<version>)
const BACKUP_EVERY_MS = 30 * 60 * 1000;
const BACKUPS_KEPT = 30;

let win = null;
let migrated = { migrated: false }; // result of moving an old single library into data/versions (at start)
let building = null; // { build, staging } waiting for the user to confirm
let importing = false;
const STAGING = () => path.join(DATA_DIR, '.staging');
const lastBackupAt = new Map(); // list id -> time of its last backup

// Serve the UI and the item sprites from one origin so canvas export is never tainted.
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return null; }
}

function writeAtomic(file, text) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
}

// The version library a list uses (the open list by default). Its key is null when the list has none yet.
function activeKey(index) { const ix = index || lists.read(), k = lists.libOf(ix, ix.active); return versions.exists(k) ? k : null; }
function readLibrary(key) { return versions.read(key === undefined ? activeKey() : key); }

function stamp() {
  return new Date().toISOString().replace(/[:.]/g, '-');
}

function pruneBackups(prefix) {
  try {
    const files = fs.readdirSync(BACKUP_DIR).filter((f) => f.startsWith(prefix) && f.endsWith('.json')).sort();
    while (files.length > BACKUPS_KEPT) fs.rmSync(path.join(BACKUP_DIR, files.shift()), { force: true });
  } catch (e) { /* ignore */ }
}

function maybeBackup(force, id) {
  try {
    const list = id || lists.read().active, file = lists.fileOf(list), prefix = lists.backupPrefix(list);
    if (!force && Date.now() - (lastBackupAt.get(list) || 0) < BACKUP_EVERY_MS) return;
    if (!fs.existsSync(file)) return;
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    fs.copyFileSync(file, path.join(BACKUP_DIR, prefix + stamp() + '.json'));
    lastBackupAt.set(list, Date.now());
    pruneBackups(prefix);
  } catch (e) { /* ignore */ }
}

function newestValidBackup(prefix) {
  try {
    const files = fs.readdirSync(BACKUP_DIR).filter((f) => f.startsWith(prefix) && f.endsWith('.json')).sort().reverse();
    for (const f of files) {
      const data = readJson(path.join(BACKUP_DIR, f));
      if (data && data.v === 3 && data.nodes && Array.isArray(data.order)) return data;
    }
  } catch (e) { /* ignore */ }
  return null;
}

// The saved progress of one list, from its newest backup if the file is damaged.
function readList(id) {
  const file = lists.fileOf(id);
  let progress = readJson(file);
  let recovered = false;
  if (!progress && fs.existsSync(file)) {
    progress = newestValidBackup(lists.backupPrefix(id));
    recovered = !!progress;
  }
  return { progress, recovered };
}

ipcMain.handle('load', () => {
  const index = lists.read();
  return Object.assign({ library: readLibrary(activeKey(index)), lists: index, dataDir: DATA_DIR, migrated }, readList(index.active));
});

ipcMain.handle('save-progress', (e, state, id) => {
  try {
    const index = lists.read(), list = id || index.active;
    if (!lists.has(index, list)) return { ok: false, error: 'That tier list no longer exists.' };
    maybeBackup(false, list);
    const file = lists.fileOf(list);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    writeAtomic(file, JSON.stringify(state));
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
});

// ---- tier lists ----------------------------------------------------------
const opened = (index) => Object.assign({ ok: true, lists: index, library: readLibrary(activeKey(index)) }, readList(index.active));
// lib: the Minecraft version library the new list uses (null: none yet, the list's first import fills it)
ipcMain.handle('list-add', (e, name, state, lib) => {
  try {
    if (lib && !versions.exists(String(lib))) return { error: 'Items for that Minecraft version are not in the app.' };
    return opened(lists.add(name, state, lib ? String(lib) : null));
  } catch (err) { return failMsg(err); }
});
ipcMain.handle('list-select', (e, id) => { try { return opened(lists.select(String(id))); } catch (err) { return failMsg(err); } });
ipcMain.handle('list-rename', (e, id, name) => { try { return { ok: true, lists: lists.rename(String(id), name) }; } catch (err) { return failMsg(err); } });
ipcMain.handle('list-remove', (e, id) => { try { return opened(lists.remove(String(id))); } catch (err) { return failMsg(err); } });

// ---- jar import ----------------------------------------------------------
const failMsg = (e) => ({ error: String((e && e.message) || e) });

// Installed launcher versions, plus the versions that already have items in the app (libs).
ipcMain.handle('jar-installed', () => {
  let jars = [], libs = [];
  try { jars = findInstalledJars(); } catch (e) { jars = []; }
  try { libs = versions.all(); } catch (e) { libs = []; }
  return { jars, libs, current: readLibrary().version, currentKey: activeKey() };
});

ipcMain.handle('jar-pick', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Choose a Minecraft client jar (e.g. 26.3.jar)', properties: ['openFile'], filters: [{ name: 'Minecraft jar', extensions: ['jar'] }] });
  return r.canceled || !r.filePaths.length ? { canceled: true } : { path: r.filePaths[0] };
});

ipcMain.handle('jar-inspect', (e, file) => {
  try {
    const info = importer.inspect(String(file)), lib = readLibrary(), key = versions.keyOf(info.version.id);
    return { ok: true, version: info.version, itemCount: info.ids.length, relation: libmod.relation(lib, info.version), current: lib.version, path: info.jarPath,
      key, inApp: versions.exists(key), otherLists: lists.read().lists.filter((l) => l.lib === key).length };
  } catch (err) { return failMsg(err); }
});

// Renders every icon into a staging folder; nothing in the library changes until jar-commit.
ipcMain.handle('jar-build', (e, file) => new Promise((resolve) => {
  if (importing) return resolve({ error: 'An import is already running.' });
  importing = true; building = null;
  const staging = STAGING();
  try { fs.rmSync(staging, { recursive: true, force: true }); } catch (x) { /* ignore */ }
  let finished = false;
  const done = (v) => { if (finished) return; finished = true; importing = false; resolve(v); };
  let worker;
  try { worker = new Worker(path.join(__dirname, 'lib/jar/worker.js'), { workerData: { jarPath: String(file), outDir: staging } }); }
  catch (err) { return done(failMsg(err)); }
  worker.on('message', (m) => {
    if (m.type === 'progress') { if (win && !win.isDestroyed()) win.webContents.send('jar-progress', m.p); }
    else if (m.type === 'error') done({ error: m.error });
    else if (m.type === 'done') {
      // the import is for the list that is open now; its plan is measured against that list's items
      try { const index = lists.read(); building = { build: m.result, staging, jar: String(file), list: index.active, from: activeKey(index) }; done({ ok: true, plan: libmod.plan(readLibrary(building.from), m.result) }); }
      catch (err) { done(failMsg(err)); }
    }
  });
  worker.on('error', (err) => done(failMsg(err)));
  worker.on('exit', (code) => { if (!finished) done({ error: 'The import stopped unexpectedly (code ' + code + ').' }); });
}));

ipcMain.handle('jar-cancel', () => { building = null; try { fs.rmSync(STAGING(), { recursive: true, force: true }); } catch (e) { /* ignore */ } return { ok: true }; });

// Applies the import to the list that was open when it started (L, on version library K) and to the library of the
// jar's version (V). Same version: V is refreshed and every list on it follows. Another version: L moves to V. V is made
// from L's items (so new / removed / renamed items are found), or, when another list already uses V, V is refreshed and L
// only takes the renames the player confirmed. Lists on other versions never change.
ipcMain.handle('jar-commit', (e, opts) => {
  if (!building) return { error: 'Nothing is waiting to be applied. Start the import again.' };
  try {
    const b = building, L = b.list, K = b.from && versions.exists(b.from) ? b.from : null, V = versions.keyOf(b.build.version.id);
    if (!lists.has(lists.read(), L)) return { error: 'That tier list no longer exists. Start the import again.' };
    const created = !versions.exists(V), toExisting = V !== K && !created;
    const asked = (opts && opts.renames) || [], valid = new Set(libmod.plan(readLibrary(K), b.build).renames.map((r) => r.from + '>' + r.to));
    const listRenames = asked.filter((r) => valid.has(r.from + '>' + r.to));
    const base = toExisting ? readLibrary(V) : readLibrary(K);
    const res = libmod.commit({ dataDir: versions.dir(V), lib: base, build: b.build, staging: b.staging, renames: toExisting ? [] : listRenames,
      oldItemsDir: V !== K && K && !toExisting ? path.join(versions.dir(K), 'items') : null,
      meta: { list: L, fromLib: K, toLib: V, created, listRenames },
      backup: () => maybeBackup(true, L) });
    if (V !== K) lists.setLib(L, V);
    // other lists on V get the library's own renames / removals (none when V was just made)
    try { lists.remapOthers(res.renames, res.purge, (id) => maybeBackup(true, id), { lib: V }); } catch (err) { /* the open list is still updated */ }
    let look = { ok: false };
    try { look = uimod.build(b.jar, UI_DIR); } catch (err) { look = { ok: false, error: String((err && err.message) || err) }; }
    building = null;
    const index = lists.read();
    res.library = readLibrary(activeKey(index));
    res.lists = index;
    if (toExisting) { res.renames = listRenames; res.purge = []; } // what the open list itself must change
    res.look = look;
    return res;
  } catch (err) { return failMsg(err); }
});

// Game look only (font + tab sprites), for libraries imported before this existed.
// Music discs: resolve the disc's audio file; it is then fetched through app://local/music/<token>.
const discFiles = new Map();
ipcMain.handle('disc-info', (e, itemId) => {
  try {
    const jars = findInstalledJars(), cur = readLibrary().version;
    const j = jars.find((x) => x.version === cur) || jars[0];
    if (!j) return { error: 'No installed Minecraft jar was found, so the disc audio can\u2019t be located.' };
    const r = musicmod.discInfo(j.path, itemId);
    if (!r.ok) return r;
    discFiles.set(String(itemId), r.file);
    return { ok: true, url: 'app://local/music/' + encodeURIComponent(String(itemId)) + '.ogg', title: r.title, seconds: r.seconds };
  } catch (err) { return failMsg(err); }
});
ipcMain.handle('horn-info', () => {
  try {
    const jars = findInstalledJars(), cur = readLibrary().version;
    const j = jars.find((x) => x.version === cur) || jars[0];
    if (!j) return { error: 'No installed Minecraft jar was found, so the goat horn sounds can\u2019t be located.' };
    const r = musicmod.hornInfo(j.path);
    if (!r.ok) return r;
    return { ok: true, horns: r.horns.map((x) => { discFiles.set('horn_' + x.id, x.file); return { id: x.id, name: x.name, url: 'app://local/music/horn_' + x.id + '.ogg' }; }) };
  } catch (err) { return failMsg(err); }
});
ipcMain.handle('ui-build', (e, file) => { try { return uimod.build(String(file), UI_DIR); } catch (err) { return failMsg(err); } });
ipcMain.handle('ui-status', () => { try { return uimod.status(UI_DIR); } catch (err) { return { ok: false, complete: false, missing: [], border: 3 }; } });

// Undo last import works on the open list's version library.
ipcMain.handle('jar-undo-info', () => {
  const k = activeKey(); const s = k ? libmod.latestSnapshot(versions.dir(k)) : null;
  return s ? { ok: true, meta: s.meta, moved: !!(s.meta.created || (s.meta.fromLib !== undefined && s.meta.fromLib !== k && s.meta.list)) } : { ok: false };
});
ipcMain.handle('jar-undo', () => {
  try {
    const index0 = lists.read(), K = activeKey(index0); if (!K) return { error: 'There is no import to undo.' };
    const snap = libmod.latestSnapshot(versions.dir(K)); if (!snap) return { error: 'There is no import to undo.' };
    const meta = snap.meta || {}, inv = (arr) => (arr || []).map((x) => ({ from: x.to, to: x.from }));
    const back = meta.fromLib && versions.exists(meta.fromLib) ? meta.fromLib : null;
    for (const l of index0.lists) if (l.lib === K) maybeBackup(true, l.id);
    let fix; // what the open list must change: { renames, purge }
    if (meta.created) {
      // the import made this version's library: every list on it goes back to where the import's list came from
      const ids = index0.lists.filter((l) => l.lib === K).map((l) => l.id);
      versions.retire(K, BACKUP_DIR);
      for (const id of ids) lists.setLib(id, back);
      try { lists.remapOthers(inv(meta.renames), meta.addedIds, null, { ids: ids.filter((id) => id !== index0.active) }); } catch (err) { /* open list still fixed */ }
      fix = { renames: inv(meta.renames), purge: meta.addedIds || [] };
    } else {
      libmod.undo(versions.dir(K));
      const moved = meta.list && meta.fromLib !== undefined && (meta.fromLib || null) !== K;
      if (moved && lists.has(lists.read(), meta.list)) lists.setLib(meta.list, back);
      const others = index0.lists.filter((l) => l.lib === K && l.id !== index0.active && !(moved && l.id === meta.list)).map((l) => l.id);
      try { lists.remapOthers(inv(meta.renames), meta.addedIds, null, { ids: others }); } catch (err) { /* open list still fixed */ }
      if (moved && meta.list !== index0.active) try { lists.remapOthers(inv(meta.listRenames), [], null, { ids: [meta.list] }); } catch (err) { /* ignore */ }
      fix = moved && meta.list === index0.active ? { renames: inv(meta.listRenames), purge: [] } : { renames: inv(meta.renames), purge: meta.addedIds || [] };
    }
    const index = lists.read();
    return { ok: true, library: readLibrary(activeKey(index)), lists: index, meta, fix };
  } catch (err) { return failMsg(err); }
});

ipcMain.handle('clear-new-flags', () => {
  const lib = readLibrary(); let n = 0;
  for (const i of lib.items) if (i.new) { delete i.new; n++; }
  if (n && lib.key) { lib.rev++; const key = lib.key; delete lib.key; writeAtomic(path.join(versions.dir(key), 'library.json'), JSON.stringify(lib)); lib.key = key; }
  return { library: lib, cleared: n };
});

ipcMain.handle('save-image', async (e, dataUrl, name) => {
  const r = await dialog.showSaveDialog(win, {
    title: 'Save tier list as image',
    defaultPath: name || 'tier-list.png',
    filters: [{ name: 'PNG image', extensions: ['png'] }],
  });
  if (r.canceled || !r.filePath) return { canceled: true };
  fs.writeFileSync(r.filePath, Buffer.from(String(dataUrl).split(',')[1], 'base64'));
  return { ok: true, path: r.filePath };
});

ipcMain.handle('export-progress', async (e, state, name) => {
  const safe = String(name || '').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase();
  const r = await dialog.showSaveDialog(win, {
    title: 'Save tier list to a file',
    defaultPath: safe ? safe + '.json' : 'mc-tierlist-progress.json',
    filters: [{ name: 'JSON', extensions: ['json'] }],
  });
  if (r.canceled || !r.filePath) return { canceled: true };
  fs.writeFileSync(r.filePath, JSON.stringify(state, null, 2));
  return { ok: true, path: r.filePath };
});

ipcMain.handle('import-progress', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: 'Load a tier list file',
    properties: ['openFile'],
    filters: [{ name: 'JSON', extensions: ['json'] }],
  });
  if (r.canceled || !r.filePaths.length) return { canceled: true };
  const data = readJson(r.filePaths[0]);
  if (!data || !data.nodes || !Array.isArray(data.order)) {
    return { error: 'That file is not a tier list progress file.' };
  }
  return { state: data, name: path.basename(r.filePaths[0], '.json') };
});

ipcMain.handle('backup-now', () => {
  maybeBackup(true);
  return { ok: true };
});

ipcMain.handle('save-text', async (e, text, name) => {
  const r = await dialog.showSaveDialog(win, {
    title: 'Save code as file',
    defaultPath: name || 'tier-list-code.txt',
    filters: [{ name: 'Text file', extensions: ['txt'] }],
  });
  if (r.canceled || !r.filePath) return { canceled: true };
  fs.writeFileSync(r.filePath, String(text));
  return { ok: true, path: r.filePath };
});

ipcMain.handle('open-text', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: 'Load code from file',
    properties: ['openFile'],
    filters: [{ name: 'Text file', extensions: ['txt'] }, { name: 'All files', extensions: ['*'] }],
  });
  if (r.canceled || !r.filePaths.length) return { canceled: true };
  const file = r.filePaths[0];
  if (fs.statSync(file).size > 40 * 1024 * 1024) return { error: 'That file is too large to be a tier list code.' };
  return { text: fs.readFileSync(file, 'utf8') };
});

ipcMain.handle('open-data-folder', () => shell.openPath(DATA_DIR));

// "Exit full screen" in the ... menu: forces the window back to a normal window (for a stuck borderless full screen on Windows).
ipcMain.handle('exit-fullscreen', () => {
  if (!win || win.isDestroyed()) return { ok: false };
  try { if (win.isKiosk()) win.setKiosk(false); } catch (e) { /* not in kiosk */ }
  try { win.setFullScreen(false); } catch (e) { /* ignore */ }
  try { if (process.platform === 'darwin') win.setSimpleFullScreen(false); } catch (e) { /* ignore */ }
  try { win.setAlwaysOnTop(false); } catch (e) { /* ignore */ }
  setTimeout(() => {
    if (!win || win.isDestroyed()) return;
    try { if (win.isMaximized()) win.unmaximize(); win.setMenuBarVisibility(true); } catch (e) { /* ignore */ }
  }, 150);
  return { ok: true };
});

function createWindow() {
  win = new BrowserWindow({
    width: 1360,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#17181c',
    title: 'MC Tier List',
    icon: appIcon(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  // F11 opens the app's own full-screen tier list view instead of the menu's plain window full screen.
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') { e.preventDefault(); win.webContents.send('toggle-full-view'); }
    // Safety net for Windows: if Esc leaves the window stuck in full screen, take it out of full screen.
    if (input.type === 'keyDown' && input.key === 'Escape') setTimeout(() => { if (win && !win.isDestroyed() && win.isFullScreen()) win.setFullScreen(false); }, 250);
  });
  win.loadURL('app://local/index.html');
  win.on('closed', () => { win = null; });
}

// The app icon for the window (Windows, Linux) and the Dock when running from source on a Mac. Packaged builds get theirs from build/.
function appIcon() {
  try { const f = path.join(__dirname, 'build', 'icon.png'); return fs.existsSync(f) ? f : undefined; } catch (e) { return undefined; }
}
app.whenReady().then(() => {
  // On a Mac the Dock / Cmd+Tab icon needs the transparent margin and soft shadow that every Mac icon has (build/icon-mac.png).
  if (process.platform === 'darwin' && app.dock) {
    try { const m = path.join(__dirname, 'build', 'icon-mac.png'); if (fs.existsSync(m)) app.dock.setIcon(m); else if (appIcon()) app.dock.setIcon(appIcon()); } catch (e) { /* default icon */ }
  }
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  try { migrated = versions.migrate(lists); } catch (e) { migrated = { migrated: false, error: String((e && e.message) || e) }; console.error('Moving to version libraries failed:', e); }
  try { fs.rmSync(STAGING(), { recursive: true, force: true }); } catch (e) { /* leftover from a crash */ }

  protocol.handle('app', async (request) => {
    const u = new URL(request.url);
    const p = decodeURIComponent(u.pathname);
    let file = null;
    const vm = /^\/items\/([^/]+)\/([^/]+)$/.exec(p);
    if (vm) { // /items/<version>/<icon>
      if (versions.valid(vm[1])) file = path.join(versions.dir(vm[1]), 'items', path.basename(vm[2]));
    } else if (p.startsWith('/items/')) {
      const k = activeKey(); if (k) file = path.join(versions.dir(k), 'items', path.basename(p));
    } else if (p.startsWith('/music/')) {
      file = discFiles.get(path.basename(p, '.ogg')) || null;
    } else if (p.startsWith('/ui/')) {
      file = path.join(UI_DIR, path.basename(p));
    } else {
      const full = path.resolve(APP_DIR, p === '/' ? 'index.html' : p.slice(1));
      if (full.startsWith(APP_DIR + path.sep)) file = full;
    }
    if (!file) return new Response('Not found', { status: 404 });
    // Read the file ourselves: ~1,800 icons can be requested at once and net.fetch drops some under that burst.
    try {
      const buf = await fs.promises.readFile(file);
      const ext = path.extname(file).toLowerCase();
      const types = { '.png': 'image/png', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.ttf': 'font/ttf', '.ogg': 'audio/ogg', '.json': 'application/json' };
      const headers = { 'content-type': types[ext] || 'application/octet-stream' };
      if (file.startsWith(UI_DIR)) headers['cache-control'] = 'no-store';
      return new Response(buf, { headers });
    } catch (e) {
      return new Response('Not found', { status: 404 });
    }
  });

  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => app.quit());
