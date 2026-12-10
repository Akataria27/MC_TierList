'use strict';
// Colours that the game keeps in code instead of in textures: potion liquids, spawn eggs (before 1.21.5)
// and dyes. They are read from the player's own jar by scanning the class files for the registry names,
// which stay readable even in the obfuscated jars of older versions. Dye colours never changed, so they
// are a plain table (the same numbers the game uses for banners, beds and shulker boxes).
const { ClassScanner } = require('./bytecode');

const DYE = { white: 0xF9FFFE, orange: 0xF9801D, magenta: 0xC74EBD, light_blue: 0x3AB3DA, yellow: 0xFED83D, lime: 0x80C71F, pink: 0xF38BAA, gray: 0x474F52,
  light_gray: 0x9D9D97, cyan: 0x169C9C, purple: 0x8932B8, blue: 0x3C44AA, brown: 0x835432, green: 0x5E7C16, red: 0xB02E26, black: 0x1D1D21 };
const rgb = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const dyeRgb = (name) => (name in DYE ? rgb(DYE[name]) : null);
const WATER = 0x385DC6;
// Potion colours of 1.13 to 1.19 (used only when the jar can't be read: Minecraft 1.13 registers potions in a
// way the scanner doesn't follow). The game gave many effects brighter colours in 1.20.
const OLD_POTIONS = { water: WATER, mundane: WATER, thick: WATER, awkward: WATER, night_vision: 0x1F1FA1, invisibility: 0x7F8392, leaping: 0x22FF4C,
  fire_resistance: 0xE49A3A, swiftness: 0x7CAFC6, slowness: 0x5A6C81, turtle_master: 0x755B63, water_breathing: 0x2E5299, healing: 0xF82423,
  harming: 0x430A09, poison: 0x4E9331, regeneration: 0xCD5CAB, strength: 0x932423, weakness: 0x484D48, luck: 0x339900, slow_falling: 0xFFEFD1 };

// split a method's instructions into one segment per static field it fills (one registry entry each)
function segments(ops) { const out = []; let cur = []; for (const o of ops) { cur.push(o); if (o.op === 'putstatic') { out.push(cur); cur = []; } } return out; }
const best = (results) => results.reduce((a, b) => (Object.keys(b).length > Object.keys(a).length ? b : a), {});
const tryOr = (f, d) => { try { return f(); } catch (e) { return d; } };

// effect field -> colour, from MobEffects.<clinit>: the colour is the first number after `new MobEffect`.
function effectColors(S) {
  const named = 'net/minecraft/world/effect/MobEffects.class';
  const files = S.jar.has(named) ? [named] : S.find('mining_fatigue');
  return best(files.map((f) => tryOr(() => {
    const out = {};
    for (const seg of segments(S.ops(f))) {
      const put = seg[seg.length - 1], ni = seg.findIndex((o) => o.op === 'new'); if (ni < 0) continue;
      const col = seg.slice(ni).find((o) => o.op === 'int' && o.v > 255);
      if (col) out[put.owner + '.' + put.name] = col.v;
    }
    return Object.keys(out).length >= 15 ? out : {};
  }, {})));
}

// potion name -> liquid colour: Potions.<clinit> names each potion and lists its effects with amplifiers;
// the colour is the effects' colours averaged by (amplifier + 1), exactly as the game mixes them.
function potionColors(S) {
  const eff = effectColors(S); if (!Object.keys(eff).length) return {};
  const named = 'net/minecraft/world/item/alchemy/Potions.class';
  const files = S.jar.has(named) ? [named] : S.find('long_swiftness', 'turtle_master');
  return best(files.map((f) => tryOr(() => {
    const out = {};
    for (const seg of segments(S.ops(f))) {
      const nm = seg.find((o) => o.op === 'str'); if (!nm || !/^[a-z_]+$/.test(nm.v) || nm.v in out) continue;
      let r = 0, g = 0, b = 0, t = 0;
      seg.forEach((o, i) => {
        if (o.op !== 'getstatic' || !((o.owner + '.' + o.name) in eff)) return;
        const ints = []; for (let j = i + 1; j < seg.length && seg[j].op !== 'invoke'; j++) if (seg[j].op === 'int') ints.push(seg[j].v);
        const c = eff[o.owner + '.' + o.name], w = (ints[1] || 0) + 1; r += w * ((c >> 16) & 255); g += w * ((c >> 8) & 255); b += w * (c & 255); t += w;
      });
      out[nm.v] = t ? ((Math.round(r / t) << 16) | (Math.round(g / t) << 8) | Math.round(b / t)) >>> 0 : WATER;
    }
    return Object.keys(out).length >= 10 ? out : {};
  }, {})));
}

// spawn egg id -> [base colour, spots colour], from the item registry (`new SpawnEggItem(type, base, spots, ...)`,
// or the same call inside a lambda from 1.21.2). Versions from 1.21.5 draw spawn eggs from textures instead.
function spawnEggColors(S) {
  return best(S.find('bat_spawn_egg').map((f) => tryOr(() => {
    const out = {}, c = S.cls(f);
    for (const m of c.methods) {
      if (!m.code) continue; const ops = S.ops(f, m.name);
      ops.forEach((o, i) => {
        if (o.op !== 'str' || !/_spawn_egg$/.test(o.v) || out[o.v]) return;
        let body = [];
        if (ops[i + 1] && ops[i + 1].op === 'indy') body = S.lambdaOps(f, ops[i + 1].cp);
        else for (let j = i + 1; j < ops.length && j < i + 12 && ops[j].op !== 'str'; j++) body.push(ops[j]);
        const ints = body.filter((x) => x.op === 'int'); if (ints.length >= 2) out[o.v] = [ints[0].v & 0xffffff, ints[1].v & 0xffffff];
      });
    }
    return out;
  }, {})));
}

function readColors(jar) {
  const S = new ClassScanner(jar);
  const potions = tryOr(() => potionColors(S), {});
  return { potions: Object.keys(potions).length ? potions : Object.assign({}, OLD_POTIONS), spawnEggs: tryOr(() => spawnEggColors(S), {}) };
}

module.exports = { readColors, potionColors, spawnEggColors, effectColors, DYE, dyeRgb, WATER };
