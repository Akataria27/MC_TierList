'use strict';
// Music discs: the jar knows which sound each disc plays; the audio itself is in the launcher's assets folder.
const fs = require('fs');
const { Jar } = require('./zip');
const { findAsset } = require('./ui');

// itemId: e.g. "music_disc_13". Returns { ok, file, title, seconds } or { error }.
function discInfo(jarPath, itemId) {
  const m = /^music_disc_([a-z0-9_]+)$/.exec(String(itemId));
  if (!m) return { error: 'Not a music disc.' };
  const song = m[1];
  const jar = new Jar(jarPath);
  let ev = 'minecraft:music_disc.' + song, title = '', seconds = 0, lang = {};
  try {
    try { const j = jar.json('data/minecraft/jukebox_song/' + song + '.json'); if (j.sound_event) ev = String(typeof j.sound_event === 'string' ? j.sound_event : (j.sound_event.sound_id || ev)); seconds = j.length_in_seconds || 0; } catch (e) { /* use the default event name */ }
    try { lang = jar.json('assets/minecraft/lang/en_us.json'); title = lang['jukebox_song.minecraft.' + song] || lang['item.minecraft.' + itemId + '.desc'] || ''; } catch (e) { /* no title */ }
  } finally { jar.close(); }
  let name = 'records/' + song;
  try {
    const sj = findAsset(jarPath, 'minecraft/sounds.json');
    if (sj) {
      const e = JSON.parse(fs.readFileSync(sj, 'utf8'))[ev.replace('minecraft:', '')];
      const first = e && e.sounds && e.sounds[0];
      const n = first && (typeof first === 'string' ? first : first.name);
      if (n) name = String(n).replace('minecraft:', '');
    }
  } catch (e) { /* fall back to records/<song> */ }
  const file = findAsset(jarPath, 'minecraft/sounds/' + name + '.ogg');
  if (!file) return { error: 'This disc’s audio is not on this computer. Minecraft downloads it the first time you run that game version in the launcher.' };
  return { ok: true, file, title: title || song, seconds };
}
// The goat horn calls: the jar lists the instruments, the launcher's assets folder holds their sounds.
// Returns { ok, horns: [{ id, name, file }] } in the game's order, or { error }.
function hornInfo(jarPath) {
  const jar = new Jar(jarPath);
  const found = [];
  try {
    let lang = {}; try { lang = jar.json('assets/minecraft/lang/en_us.json'); } catch (e) { /* no names */ }
    for (const f of jar.list('data/minecraft/instrument/')) {
      const m = /([a-z0-9_]+)_goat_horn\.json$/.exec(f); if (!m) continue;
      try {
        const j = jar.json(f), ev = String(typeof j.sound_event === 'string' ? j.sound_event : j.sound_event.sound_id).replace('minecraft:', '');
        const label = lang[(j.description && j.description.translate) || ''] || m[1].replace(/\b\w/g, (c) => c.toUpperCase());
        found.push({ id: m[1], name: label, event: ev, order: Number((/(\d+)$/.exec(ev) || [0, 99])[1]) });
      } catch (e) { /* skip */ }
    }
  } finally { jar.close(); }
  let sounds = {};
  try { const sj = findAsset(jarPath, 'minecraft/sounds.json'); if (sj) sounds = JSON.parse(fs.readFileSync(sj, 'utf8')); } catch (e) { sounds = {}; }
  const horns = [];
  for (const h of found.sort((a, b) => a.order - b.order)) {
    const first = sounds[h.event] && sounds[h.event].sounds && sounds[h.event].sounds[0];
    const name = first ? String(typeof first === 'string' ? first : first.name).replace('minecraft:', '') : 'item/goat_horn/call' + h.order;
    const file = findAsset(jarPath, 'minecraft/sounds/' + name + '.ogg');
    if (file) horns.push({ id: h.id, name: h.name, file });
  }
  if (!horns.length) return { error: 'The goat horn sounds are not on this computer. Minecraft downloads them the first time you run that game version in the launcher.' };
  return { ok: true, horns };
}
module.exports = { discInfo, hornInfo };
