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
module.exports = { discInfo };
