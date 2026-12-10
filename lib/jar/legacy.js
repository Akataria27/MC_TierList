'use strict';
// Support for Minecraft 1.13 to 1.21.3. Those jars have no item definitions (assets/minecraft/items,
// added in 1.21.4), so the item list is taken from the item models (assets/minecraft/models/item) and
// stand-in definitions are made that point at the same models. The renderer then draws them exactly like
// newer jars. Items the game draws in code (chests, beds, banners ...) get a "special" definition, and
// items the game colours in code (spawn eggs, potions, leather armour, grass, leaves ...) get tints.
const { WATER } = require('./colors');

const MODELS = 'assets/minecraft/models/item/';
const mid = (s) => String(s).replace(/^minecraft:/, '');

const isLegacy = (jar) => !jar.list('assets/minecraft/items/').length && jar.list(MODELS).length > 0;

// Every item model whose name is a real item: it has an English name, which rules out the animation
// frames and in-hand variants (compass_05, bow_pulling_1, trident_in_hand ...). 1.13 also has models for the
// coral wall fans, which are blocks only.
function itemIds(jar, lang) {
  return jar.list(MODELS).filter((f) => f.endsWith('.json')).map((f) => f.slice(MODELS.length, -5))
    .filter((id) => id !== 'air' && !id.includes('/') && !/_wall_fan$/.test(id) && (lang['item.minecraft.' + id] != null || lang['block.minecraft.' + id] != null)).sort();
}

const COLORS = ['white', 'orange', 'magenta', 'light_blue', 'yellow', 'lime', 'pink', 'gray', 'light_gray', 'cyan', 'purple', 'blue', 'brown', 'green', 'red', 'black'];
const HEADS = { skeleton_skull: 'skeleton', wither_skeleton_skull: 'wither_skeleton', zombie_head: 'zombie', creeper_head: 'creeper', dragon_head: 'dragon', piglin_head: 'piglin' };
// the code-drawn item an id stands for, as a 1.21.4-style special model
function specialFor(id) {
  if (id === 'chest') return { type: 'chest', texture: 'normal' };
  if (id === 'trapped_chest') return { type: 'chest', texture: 'trapped' };
  if (id === 'ender_chest') return { type: 'chest', texture: 'ender' };
  if (id === 'shulker_box') return { type: 'shulker_box', texture: 'shulker' };
  if (id === 'shield') return { type: 'shield' };
  if (id === 'conduit') return { type: 'conduit' };
  if (id === 'decorated_pot') return { type: 'decorated_pot' };
  if (id === 'player_head') return { type: 'player_head' };
  if (HEADS[id]) return { type: 'head', kind: HEADS[id] };
  const m = id.match(/^(.+)_(shulker_box|bed|banner)$/);
  if (m && COLORS.includes(m[1])) return m[2] === 'shulker_box' ? { type: 'shulker_box', texture: 'shulker_' + m[1] } : m[2] === 'bed' ? { type: 'bed', texture: m[1] } : { type: 'banner', color: m[1] };
  return null;
}

// Item colours the game applies in code (ItemColors). Same order as the model's layers / tint indexes.
const C = (v) => ({ type: 'constant', value: v }), D = (v) => ({ type: 'default', default: v }), NONE = C(0xFFFFFF);
const GRASS = { type: 'grass', temperature: 0.5, downfall: 1 };
const FIXED_TINTS = {
  grass_block: [GRASS], grass: [GRASS], short_grass: [GRASS], fern: [GRASS], tall_grass: [GRASS], large_fern: [GRASS],
  oak_leaves: [C(0x48B518)], jungle_leaves: [C(0x48B518)], acacia_leaves: [C(0x48B518)], dark_oak_leaves: [C(0x48B518)], vine: [C(0x48B518)],
  spruce_leaves: [C(0x619961)], birch_leaves: [C(0x80A755)], mangrove_leaves: [C(0x92C648)], lily_pad: [C(0x71C35C)],
  leather_helmet: [D(0xA06540)], leather_chestplate: [D(0xA06540)], leather_leggings: [D(0xA06540)], leather_boots: [D(0xA06540)], leather_horse_armor: [D(0xA06540)],
  potion: [D(WATER)], splash_potion: [D(WATER)], lingering_potion: [D(WATER)], tipped_arrow: [D(WATER)],
  firework_star: [NONE, D(0x8A8A8A)], filled_map: [NONE, D(0x46402E)],
  wolf_armor: [NONE, { type: 'constant', value: 0, hide: true }], // the dye overlay is invisible until the armor is dyed
};
function tintsFor(id, colors) {
  if (FIXED_TINTS[id]) return FIXED_TINTS[id];
  const egg = colors && colors.spawnEggs && colors.spawnEggs[id]; if (egg) return [C(egg[0]), C(egg[1])];
  return undefined;
}

// the parent chain of an item model, e.g. ['item/white_bed', 'item/template_bed', 'builtin/entity']
function chain(A, name) {
  const out = []; let n = name, guard = 0;
  while (n && guard++ < 32) { n = mid(n); out.push(n); if (n.startsWith('builtin/')) break; let m; try { m = A.model(n); } catch (e) { break; } n = m.parent; }
  return out;
}

// id -> stand-in item definition (same shape as assets/minecraft/items/<id>.json in 1.21.4)
function makeDefs(A, ids, colors) {
  const defs = new Map();
  for (const id of ids) {
    const name = 'item/' + id, ch = chain(A, name);
    if (ch.includes('builtin/entity')) { const sp = specialFor(id); if (sp) { defs.set(id, { model: { type: 'special', base: name, model: sp } }); continue; } }
    const node = { type: 'model', model: name }, t = tintsFor(id, colors); if (t) node.tints = t;
    defs.set(id, { model: node });
  }
  return defs;
}

// Highest level of each enchantment. 1.21 and newer list them in data/minecraft/enchantment; older jars keep
// them in code, so the enchantments come from the language file and their levels from this table.
const ENCHANT_MAX = {
  protection: 4, fire_protection: 4, feather_falling: 4, blast_protection: 4, projectile_protection: 4, respiration: 3, aqua_affinity: 1, thorns: 3,
  depth_strider: 3, frost_walker: 2, binding_curse: 1, soul_speed: 3, swift_sneak: 3, sharpness: 5, smite: 5, bane_of_arthropods: 5, knockback: 2,
  fire_aspect: 2, looting: 3, sweeping: 3, sweeping_edge: 3, efficiency: 5, silk_touch: 1, unbreaking: 3, fortune: 3, power: 5, punch: 2, flame: 1,
  infinity: 1, luck_of_the_sea: 3, lure: 3, loyalty: 3, impaling: 5, riptide: 3, channeling: 1, multishot: 1, quick_charge: 3, piercing: 4,
  mending: 1, vanishing_curse: 1, density: 5, breach: 4, wind_burst: 3,
};
function enchantments(lang) {
  return Object.keys(lang).map((k) => k.match(/^enchantment\.minecraft\.([a-z_]+)$/)).filter(Boolean).map((m) => m[1])
    .filter((e) => e in ENCHANT_MAX).sort().map((e) => ({ id: e, max: ENCHANT_MAX[e] }));
}

module.exports = { isLegacy, itemIds, makeDefs, specialFor, enchantments, ENCHANT_MAX };
