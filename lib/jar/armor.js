'use strict';
// Pulls everything the armor-trim preview needs out of the player's jar into <data>/ui (files named ar_*).
// Nothing from the game ships with the app. Also reads the music-disc list.
const fs = require('fs'), path = require('path');
const AR = 'assets/minecraft/textures/entity/equipment/';
const TR = 'assets/minecraft/textures/trims/entity/';
const PAL = 'assets/minecraft/textures/palettes/';

const ARMOR_ORDER = ['leather', 'chainmail', 'copper', 'iron', 'gold', 'diamond', 'netherite'];
const ARMOR_NAMES = { leather: 'Leather', chainmail: 'Chainmail', copper: 'Copper', iron: 'Iron', gold: 'Golden', diamond: 'Diamond', netherite: 'Netherite' };
// Item that provides each trim colour (the game's data keeps this inside item code, so it is listed here).
const MATERIAL_ITEMS = { amethyst: 'amethyst_shard', copper: 'copper_ingot', diamond: 'diamond', emerald: 'emerald', gold: 'gold_ingot', iron: 'iron_ingot', lapis: 'lapis_lazuli', netherite: 'netherite_ingot', quartz: 'quartz', redstone: 'redstone', resin: 'resin_brick' };

function build(jar, outDir) {
  const lang = (() => { try { return jar.json('assets/minecraft/lang/en_us.json'); } catch (e) { return {}; } })();
  const armors = [];
  for (const id of ARMOR_ORDER) {
    const outer = AR + 'humanoid/' + id + '.png', inner = AR + 'humanoid_leggings/' + id + '.png';
    if (!jar.has(outer) || !jar.has(inner)) continue;
    fs.writeFileSync(path.join(outDir, 'ar_a_' + id + '.png'), jar.read(outer));
    fs.writeFileSync(path.join(outDir, 'ar_a_' + id + '_l.png'), jar.read(inner));
    const a = { id, name: ARMOR_NAMES[id] || id, dyeable: id === 'leather', darker: {} };
    if (id === 'leather' && jar.has(AR + 'humanoid/leather_overlay.png')) {
      fs.writeFileSync(path.join(outDir, 'ar_a_leather_ov.png'), jar.read(AR + 'humanoid/leather_overlay.png'));
      fs.writeFileSync(path.join(outDir, 'ar_a_leather_ov_l.png'), jar.read(AR + 'humanoid_leggings/leather_overlay.png'));
    }
    try {
      for (const o of jar.json('assets/minecraft/equipment/' + id + '.json').trim_overrides || []) {
        const m = String(o.when && o.when.material || '').replace('minecraft:', ''), p = String(o.palette || '').replace(/^minecraft:trim\//, '');
        if (m && p) a.darker[m] = p;
      }
    } catch (e) { /* no overrides */ }
    armors.push(a);
  }
  if (!armors.length) throw new Error('This jar has no armor textures.');

  if (!jar.has(PAL + 'trim_base.png')) throw new Error('This jar has no trim palette.');
  fs.writeFileSync(path.join(outDir, 'ar_pal_base.png'), jar.read(PAL + 'trim_base.png'));
  const palettes = [];
  for (const f of jar.list(PAL + 'trim/')) if (f.endsWith('.png')) { const n = path.basename(f, '.png'); fs.writeFileSync(path.join(outDir, 'ar_pal_' + n + '.png'), jar.read(f)); palettes.push(n); }

  const materials = [];
  for (const f of jar.list('data/minecraft/trim_material/')) {
    if (!f.endsWith('.json')) continue;
    const id = path.basename(f, '.json');
    try {
      const j = jar.json(f), pal = String(j.palette_id || ('minecraft:trim/' + id)).replace(/^minecraft:trim\//, '');
      if (!palettes.includes(pal)) continue;
      materials.push({ id, palette: pal, item: MATERIAL_ITEMS[id] || null, color: (j.description && j.description.color) || '#888888', name: String(lang['trim_material.minecraft.' + id] || id).replace(/ Material$/, '') });
    } catch (e) { /* skip */ }
  }
  const patterns = [];
  for (const f of jar.list(TR + 'humanoid/')) {
    if (!f.endsWith('.png')) continue;
    const id = path.basename(f, '.png'), inner = TR + 'humanoid_leggings/' + id + '.png';
    if (!jar.has(inner)) continue;
    fs.writeFileSync(path.join(outDir, 'ar_t_' + id + '.png'), jar.read(f));
    fs.writeFileSync(path.join(outDir, 'ar_t_' + id + '_l.png'), jar.read(inner));
    patterns.push({ id, name: String(lang['trim_pattern.minecraft.' + id] || id).replace(/ Armor Trim$/, ''), item: id + '_armor_trim_smithing_template' });
  }
  patterns.sort((a, b) => a.name.localeCompare(b.name));
  materials.sort((a, b) => a.name.localeCompare(b.name));
  // Decorated pots: the base (neck, top, bottom), the plain side, and one picture per pottery sherd.
  const sherds = [], PO = AR.replace('equipment/', 'decorated_pot/');
  if (jar.has(PO + 'decorated_pot_base.png') && jar.has(PO + 'decorated_pot_side.png')) {
    fs.writeFileSync(path.join(outDir, 'ar_pot_base.png'), jar.read(PO + 'decorated_pot_base.png'));
    fs.writeFileSync(path.join(outDir, 'ar_pot_side.png'), jar.read(PO + 'decorated_pot_side.png'));
    for (const f of jar.list(PO)) {
      const m = /([a-z0-9_]+)_pottery_pattern\.png$/.exec(f); if (!m) continue;
      fs.writeFileSync(path.join(outDir, 'ar_pot_' + m[1] + '.png'), jar.read(f));
      sherds.push({ id: m[1], name: String(lang['item.minecraft.' + m[1] + '_pottery_sherd'] || m[1]).replace(/ Pottery Sherd$/, ''), item: m[1] + '_pottery_sherd' });
    }
    sherds.sort((a, b) => a.name.localeCompare(b.name));
  }
  // Banners: the cloth + pole picture and one grey mask per pattern (the game tints them with the dye colour).
  const BA = AR.replace('equipment/', 'banner/'), banners = [];
  const PATTERN_ITEMS = { creeper: 'creeper', flower: 'flower', globe: 'globe', mojang: 'mojang', piglin: 'piglin', skull: 'skull', flow: 'flow', guster: 'guster', bricks: 'field_masoned', curly_border: 'bordure_indented' };
  if (jar.has(BA + 'banner_base.png')) {
    fs.writeFileSync(path.join(outDir, 'ar_ban_base.png'), jar.read(BA + 'banner_base.png'));
    for (const f of jar.list(BA)) {
      const m = /\/([a-z0-9_]+)\.png$/.exec(f); if (!m || m[1] === 'base' || m[1] === 'banner_base') continue;
      fs.writeFileSync(path.join(outDir, 'ar_ban_' + m[1] + '.png'), jar.read(f));
      const it = PATTERN_ITEMS[m[1]];
      // The game's own name for the pattern, as shown on a white banner ("White Bend Sinister" -> "Bend Sinister").
      const white = String(lang['block.minecraft.banner.' + m[1] + '.white'] || '').replace(/^White /, '');
      banners.push({ id: m[1], name: white || m[1].replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()), item: it ? it + '_banner_pattern' : null });
    }
    banners.sort((a, b) => a.name.localeCompare(b.name));
  }
  // Paintings: one picture per variant, with its title, artist and size in blocks.
  const paintings = [];
  for (const f of jar.list('data/minecraft/painting_variant/')) {
    if (!f.endsWith('.json')) continue;
    const id = path.basename(f, '.json');
    try {
      const j = jar.json(f), tex = 'assets/minecraft/textures/painting/' + String(j.asset_id || id).replace(/^minecraft:/, '') + '.png';
      if (!jar.has(tex)) continue;
      fs.writeFileSync(path.join(outDir, 'pt_' + id + '.png'), jar.read(tex));
      const text = (v, key) => String(lang[(v && v.translate) || key] || '');
      paintings.push({ id, w: j.width || 1, h: j.height || 1, title: text(j.title, 'painting.minecraft.' + id + '.title') || id, author: text(j.author, 'painting.minecraft.' + id + '.author') });
    } catch (e) { /* skip */ }
  }
  paintings.sort((a, b) => a.w * a.h - b.w * b.h || a.title.localeCompare(b.title));
  fs.writeFileSync(path.join(outDir, 'ar_armor.json'), JSON.stringify({ armors, materials, patterns, sherds, banners, paintings }));
  return { armors: armors.length, materials: materials.length, patterns: patterns.length, sherds: sherds.length, banners: banners.length, paintings: paintings.length };
}
module.exports = { build };
