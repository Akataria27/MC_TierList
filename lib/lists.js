'use strict';
// Several tier lists. Each list has its own file and never gets copied over another one:
// "main" is the original progress.json, the rest are lists/<id>.json. lists.json holds the names, which one is open
// and which Minecraft version's item library each list uses ("lib": a folder in data/versions, or null for none yet).
const fs = require('fs'), path = require('path');

const ID = /^(main|l[a-z0-9]{1,30})$/;
const MAIN_NAME = 'My list';

function writeAtomic(file, text) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
}
const readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return null; } };
const cleanName = (v, fallback) => String(v || '').trim().slice(0, 40) || fallback;

function create(dataDir) {
  const INDEX = path.join(dataDir, 'lists.json');
  const DIR = path.join(dataDir, 'lists');
  const BACKUPS = path.join(dataDir, 'backups');

  const fileOf = (id) => {
    if (!ID.test(id)) throw new Error('Unknown tier list.');
    return id === 'main' ? path.join(dataDir, 'progress.json') : path.join(DIR, id + '.json');
  };
  const backupPrefix = (id) => (id === 'main' ? 'progress-' : 'list-' + id + '-');

  // The list of lists. If lists.json is missing or damaged it is rebuilt from the files that are there.
  function read() {
    const raw = readJson(INDEX);
    const seen = new Set();
    const lists = (raw && Array.isArray(raw.lists) ? raw.lists : []).filter((l) => l && ID.test(l.id) && !seen.has(l.id) && seen.add(l.id))
      .map((l) => ({ id: l.id, name: cleanName(l.name, MAIN_NAME), lib: l.lib === undefined ? undefined : (typeof l.lib === 'string' && l.lib ? l.lib : null) }));
    if (!lists.length) {
      let others = [];
      try { others = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).filter((id) => ID.test(id) && id !== 'main'); } catch (e) { /* none */ }
      if (fs.existsSync(fileOf('main')) || !others.length) lists.push({ id: 'main', name: MAIN_NAME });
      others.forEach((id, i) => lists.push({ id, name: 'Recovered list ' + (i + 1) }));
    }
    const active = raw && lists.some((l) => l.id === raw.active) ? raw.active : lists[0].id;
    return { active, lists };
  }
  function write(index) {
    fs.mkdirSync(dataDir, { recursive: true });
    writeAtomic(INDEX, JSON.stringify(index));
    return index;
  }
  const has = (index, id) => index.lists.some((l) => l.id === id);

  // A new list, opened straight away. state = null makes an empty one (the app fills in the starting category).
  // lib: the version library it uses (null: none yet, the first import fills it).
  function add(name, state, lib) {
    const index = read();
    const id = 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    fs.mkdirSync(DIR, { recursive: true });
    if (state) writeAtomic(fileOf(id), JSON.stringify(state));
    index.lists.push({ id, name: cleanName(name, 'New list'), lib: lib || null });
    index.active = id;
    return write(index);
  }
  function select(id) {
    const index = read();
    if (!has(index, id)) throw new Error('That tier list no longer exists.');
    index.active = id;
    return write(index);
  }
  function rename(id, name) {
    const index = read();
    const l = index.lists.find((x) => x.id === id);
    if (!l) throw new Error('That tier list no longer exists.');
    l.name = cleanName(name, l.name);
    return write(index);
  }
  // Deleting keeps a copy in backups/ (named deleted-..., which the automatic clean-up never touches).
  function remove(id) {
    const index = read();
    if (!has(index, id)) throw new Error('That tier list no longer exists.');
    if (index.lists.length < 2) throw new Error('You need at least one tier list.');
    const file = fileOf(id);
    if (fs.existsSync(file)) {
      fs.mkdirSync(BACKUPS, { recursive: true });
      fs.copyFileSync(file, path.join(BACKUPS, 'deleted-' + id + '-' + Date.now() + '.json'));
      fs.rmSync(file, { force: true });
    }
    index.lists = index.lists.filter((l) => l.id !== id);
    if (index.active === id) index.active = index.lists[0].id;
    return write(index);
  }

  function setLib(id, lib) {
    const index = read();
    const l = index.lists.find((x) => x.id === id);
    if (!l) throw new Error('That tier list no longer exists.');
    l.lib = lib || null;
    return write(index);
  }
  const libOf = (index, id) => { const l = index.lists.find((x) => x.id === id); return l ? l.lib || null : null; };

  // After an item import (or its undo) the other lists on the same version get the same renames and removals.
  // The open list is handled by the app itself. ids: which lists (default: every list on version `lib` except the open one).
  function remapOthers(renames, purge, beforeWrite, opts) {
    const index = read(), o = opts || {};
    const map = new Map((renames || []).map((x) => ['i:' + x.from, 'i:' + x.to]));
    const gone = new Set((purge || []).map((x) => 'i:' + x));
    if (!map.size && !gone.size) return;
    const fix = (arr) => (Array.isArray(arr) ? arr : []).map((k) => map.get(k) || k).filter((k) => !gone.has(k));
    for (const l of index.lists) {
      if (o.ids ? !o.ids.includes(l.id) : (l.id === index.active || (o.lib !== undefined && (l.lib || null) !== (o.lib || null)))) continue;
      const state = readJson(fileOf(l.id));
      if (!state || !state.nodes) continue;
      for (const n of Object.values(state.nodes)) {
        for (const r of n.rows || []) r.entries = fix(r.entries);
        n.tray = fix(n.tray);
      }
      if (beforeWrite) beforeWrite(l.id);
      writeAtomic(fileOf(l.id), JSON.stringify(state));
    }
  }

  return { read, write, add, select, rename, remove, setLib, libOf, remapOthers, fileOf, backupPrefix, has };
}

module.exports = { create };
