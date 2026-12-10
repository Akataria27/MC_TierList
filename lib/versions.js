'use strict';
// One item library per Minecraft version: data/versions/<key>/ holds library.json, items/ (the icons) and
// snapshots/ (for Undo last import). Each tier list names the library it uses ("lib" in lists.json), so
// importing a jar only changes the lists on that version. Pure Node.
const fs = require('fs'), path = require('path');
const { migrateLibrary, emptyLibrary } = require('./items');

const KEY = /^[A-Za-z0-9][A-Za-z0-9._\-]{0,59}$/;
const readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return null; } };
function moveDir(from, to) { try { fs.renameSync(from, to); } catch (e) { fs.cpSync(from, to, { recursive: true }); fs.rmSync(from, { recursive: true, force: true }); } }
const stamp = () => new Date().toISOString().replace(/[:.]/g, '-');

function create(dataDir) {
  const ROOT = path.join(dataDir, 'versions');
  // folder name for a Minecraft version id ("1.18.2", "26.4", "25w14a" ...)
  const keyOf = (versionId) => { const k = String(versionId || '').trim().replace(/[^A-Za-z0-9._\-]+/g, '_').replace(/^[^A-Za-z0-9]+/, '').slice(0, 60); return k || 'unknown'; };
  const valid = (key) => typeof key === 'string' && KEY.test(key) && key !== '.' && key !== '..';
  const dir = (key) => { if (!valid(key)) throw new Error('Unknown Minecraft version.'); return path.join(ROOT, key); };
  const exists = (key) => valid(key) && fs.existsSync(path.join(ROOT, key, 'library.json'));
  // the library of a version, with its key attached (an empty one for null / missing)
  function read(key) {
    const lib = exists(key) ? migrateLibrary(readJson(path.join(ROOT, key, 'library.json')) || emptyLibrary()) : emptyLibrary();
    lib.key = exists(key) ? key : null;
    return lib;
  }
  // every version that has a library, newest import first
  function all() {
    let names = []; try { names = fs.readdirSync(ROOT); } catch (e) { return []; }
    return names.filter(exists).map((key) => {
      const lib = readJson(path.join(ROOT, key, 'library.json')) || {}, items = Array.isArray(lib.items) ? lib.items : [];
      const h = Array.isArray(lib.history) && lib.history.length ? lib.history[lib.history.length - 1].at : '';
      return { key, version: lib.version || key, count: items.filter((i) => !i.removedIn).length, at: h || '' };
    }).sort((a, b) => String(b.at).localeCompare(String(a.at)));
  }
  // An import that made a library is undone: the folder goes to backups/ instead of being deleted.
  function retire(key, backupsDir) {
    const from = dir(key); if (!fs.existsSync(from)) return;
    fs.mkdirSync(backupsDir, { recursive: true });
    moveDir(from, path.join(backupsDir, 'undone-import-' + key + '-' + stamp()));
  }

  // Before version 1.2.2 there was one library for every list (data/library.json + data/items + data/snapshots).
  // It moves into versions/<its version>/ and every list is set to use it. The lists and the library file are
  // copied to backups/before-version-libraries-<time>/ first. Safe to run again after a crash part way.
  function migrate(lists) {
    const oldLib = path.join(dataDir, 'library.json'), oldItems = path.join(dataDir, 'items'), oldSnaps = path.join(dataDir, 'snapshots');
    const index = lists.read();
    const hasOld = fs.existsSync(oldLib);
    if (!hasOld) { // nothing to move; lists made before this change have no "lib" yet
      if (index.lists.some((l) => l.lib === undefined)) { index.lists.forEach((l) => { if (l.lib === undefined) l.lib = null; }); lists.write(index); }
      try { if (fs.existsSync(oldItems) && !fs.readdirSync(oldItems).length) fs.rmdirSync(oldItems); } catch (e) { /* leave it */ }
      return { migrated: false };
    }
    const lib = readJson(oldLib);
    const backup = path.join(dataDir, 'backups', 'before-version-libraries-' + stamp());
    fs.mkdirSync(backup, { recursive: true });
    for (const f of ['library.json', 'lists.json', 'progress.json']) { const p = path.join(dataDir, f); if (fs.existsSync(p)) fs.copyFileSync(p, path.join(backup, f)); }
    if (fs.existsSync(path.join(dataDir, 'lists'))) fs.cpSync(path.join(dataDir, 'lists'), path.join(backup, 'lists'), { recursive: true });
    const hasItems = lib && Array.isArray(lib.items) && lib.items.length;
    let key = null;
    if (hasItems) {
      key = keyOf(lib.version);
      const to = path.join(ROOT, key);
      fs.mkdirSync(to, { recursive: true });
      if (fs.existsSync(oldItems) && !fs.existsSync(path.join(to, 'items'))) moveDir(oldItems, path.join(to, 'items'));
      if (fs.existsSync(oldSnaps) && !fs.existsSync(path.join(to, 'snapshots'))) moveDir(oldSnaps, path.join(to, 'snapshots'));
      fs.copyFileSync(oldLib, path.join(to, 'library.json'));
    }
    fs.rmSync(oldLib, { force: true }); // last step: from here on the new layout is in use
    index.lists.forEach((l) => { if (l.lib === undefined || l.lib === null) l.lib = key; });
    lists.write(index);
    return { migrated: true, key, backup };
  }

  return { keyOf, valid, dir, exists, read, all, retire, migrate, ROOT };
}

module.exports = { create };
