'use strict';
// The background: a cross-section of a Minecraft world drawn under the whole app, from the player's own block textures (data/ui/w_*.png).
//   layer 1  grass + dirt, from the top of the window to the bottom of the tab row
//   layer 2  stone, behind the columns (all the sorted categories), with granite / diorite / andesite islands and a few ores
//   layer 3  deepslate behind the unrated dock: mixes in from stone, then tuff + ore veins, then sculk at the very bottom.
//            It is much taller than the dock and slides as the unrated list scrolls, so the bottom of the list is the sculk.
// The whole background darkens from top to bottom (0.78 -> 0.55 across layers 1-2, 0.55 -> 0.22 down layer 3).
// The generator is deterministic (fixed seed): the same window always gives the same world.
(function () {
  const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const hash = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const sm = (t) => t * t * (3 - 2 * t);
  const vn = (x, y, s) => { const x0 = Math.floor(x), y0 = Math.floor(y), fx = sm(x - x0), fy = sm(y - y0); const a = hash(x0, y0, s), b = hash(x0 + 1, y0, s), c = hash(x0, y0 + 1, s), d = hash(x0 + 1, y0 + 1, s); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; };
  const tri = (y, lo, peak, hi) => (y <= lo || y >= hi) ? 0 : y < peak ? (y - lo) / (peak - lo) : (hi - y) / (hi - peak);
  function generate(o) {
    const cols = o.cols, R1 = o.rows1, R2 = o.rows2, R3 = o.rows3, rows = R1 + R2 + R3, R = rng(o.seed || 1);
    // height: layer 1 is the surface; layer 2 spans Y 58..16; layer 3 spans Y 14..-62
    const Yof = (y) => y < R1 ? 64 - y : y < R1 + R2 ? 58 - (y - R1) * (42 / (R2 - 1)) : 14 - (y - R1 - R2) * (76 / (R3 - 1));
    const g = []; for (let y = 0; y < rows; y++) g.push(new Array(cols).fill('stone'));
    let ban = null;
    const inb = (x, y) => x >= 0 && x < cols && y >= R1 && y < rows && !(ban && ban[y][x]);
    const rock = (b) => b === 'stone' || b === 'deepslate' || b === 'granite' || b === 'diorite' || b === 'andesite' || b === 'tuff';
    // --- base: grass + dirt on top, melting into stone; deepslate takes over between Y=8 and Y=0
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const Y = Yof(y);
      if (y === 0) { g[y][x] = 'grass_block_side'; continue; }
      if (y < R1) { g[y][x] = 'dirt'; continue; }
      const n = vn(x / 1.8 + 3, y / 1.8, 21), melt = 1 - ((y - R1) + (n - 0.5) * 2.0) / (o.melt || 1.5);
      if (melt > 0.35) { g[y][x] = 'dirt'; continue; }
      const pDeep = Y >= 8 ? 0 : Y <= 0 ? 1 : (8 - Y) / 8;
      g[y][x] = hash(x, y, 31) < pDeep + (vn(x / 1.5, y / 1.5, 8) - 0.5) * (pDeep > 0 && pDeep < 1 ? 0.5 : 0) ? 'deepslate' : 'stone';
    }
    // keep every deposit/vein away from layer borders: within 3 blocks of the dirt, and around the layer 2/3 seam
    ban = g.map((row, y) => row.map((b, x) => { if (y >= R1 + R2 - 2 && y <= R1 + R2 + 1) return true; for (let yy = y - 3; yy <= y + 3; yy++) for (let xx = x - 3; xx <= x + 3; xx++) if (yy >= 0 && yy < rows && xx >= 0 && xx < cols && g[yy][xx] === 'dirt') return true; return false; }));
    // --- the classic blob: a short line with circles that swell in the middle; jagged edges, never a clean rectangle
    const cellsOf = (cx, cy, n) => {
      const set = new Map(); const a = R() * Math.PI * 2, sx = Math.sin(a) * n / 8, sy = Math.cos(a) * n / 8;
      for (let i = 0; i <= n; i++) {
        const t = i / n, px = cx + sx * (1 - 2 * t), py = cy + sy * (1 - 2 * t);
        const base = R() * n / 16, d = (Math.sin(i * Math.PI / n) + 1) * base + 1, r = d / 2;
        for (let yy = Math.floor(py - r); yy <= Math.ceil(py + r); yy++) for (let xx = Math.floor(px - r); xx <= Math.ceil(px + r); xx++) {
          const dx = xx + 0.5 - px, dy = yy + 0.5 - py; if (dx * dx + dy * dy < r * r) set.set(xx + ',' + yy, [xx, yy]);
        }
      }
      return set;
    };
    const jag = (set) => { // knock some edge cells off so outlines are ragged
      if (set.size < 7) return [...set.values()];
      const out = []; for (const [k, [x, y]] of set) { const edge = !set.has((x + 1) + ',' + y) || !set.has((x - 1) + ',' + y) || !set.has(x + ',' + (y + 1)) || !set.has(x + ',' + (y - 1)); if (edge && R() < 0.3) continue; out.push([x, y]); }
      return out;
    };
    const boxFill = (cells) => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of cells) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return cells.length / ((x1 - x0 + 1) * (y1 - y0 + 1)); };
    const blob = (cx, cy, n, fn) => {
      let cells = [];
      for (let tries = 0; tries < 8; tries++) { cells = jag(cellsOf(cx, cy, n)); if (cells.length < 9 || boxFill(cells) < 0.68) break; }
      for (const [x, y] of cells) if (inb(x, y)) fn(x, y);
    };
    const pick = (lo, peak, hi, tries) => { for (let k = 0; k < tries; k++) { const y = R1 + Math.floor(R() * (rows - R1)); if (R() < tri(Yof(y), lo, peak, hi)) return y; } return -1; };
    const islands = { granite: 1, diorite: 1, andesite: 1, tuff: 1 };
    const nearIsland = (x, y) => { for (let yy = y - 1; yy <= y + 1; yy++) for (let xx = x - 1; xx <= x + 1; xx++) if (yy >= 0 && yy < rows && xx >= 0 && xx < cols && islands[g[yy][xx]]) return true; return false; };
    const place = (name, n, count, lo, peak, hi, isOre) => {
      for (let i = 0; i < count; i++) { const y = pick(lo, peak, hi, 60); if (y < 0) continue; blob(Math.floor(R() * (cols + 6)) - 3, y, n, (x, yy) => { if (isOre && yy < R1 + R2 && nearIsland(x, yy)) return; if (rock(g[yy][x]) && R() < 0.92) { const v = typeof name === 'function' ? name(g[yy][x], yy) : name; if (v) g[yy][x] = v; } }); }
    };
    const W = cols * (rows - R1) / 400 * (o.dens || 1); // density scale: deposits per area
    // rock blobs
    place('granite', 26, Math.round(W * 0.8), -64, 30, 120); place('diorite', 26, Math.round(W * 0.8), -64, 30, 120); place('andesite', 26, Math.round(W * 0.8), -64, 30, 120);
    place('tuff', 18, Math.round(W * 1.0), -64, -20, 16);
    if (!o.noOres) {
      const ore = (name) => (b, yy) => ((Yof(yy) < 0 || b === 'deepslate' || b === 'tuff') ? 'deepslate_' : '') + name + '_ore';
      // heights and rarity follow vanilla 1.18+: coal peaks Y96 (0..192), copper Y48 (-16..112), iron Y16 (-24..56) + a little at -64..-32,
      // lapis Y0, gold Y-16 (-64..32), redstone and diamond pile up at the very bottom (-58 and deeper). Diamond is the rarest.
      place(ore('coal'), 14, Math.round(W * 1.2), 0, 96, 192);
      place(ore('copper'), 8, Math.round(W * 0.6), -16, 48, 112);
      place(ore('iron'), (o.ironN || 8), Math.round(W * 0.6), -24, 16, 56);
      place(ore('iron'), 5, Math.round(W * 0.3), -64, -48, -32);
      place(ore('lapis'), 6, Math.round(W * 0.3), -64, 0, 64);
      place(ore('gold'), 7, Math.round(W * 0.4), -64, -16, 32);
      place(ore('redstone'), 7, Math.round(W * 0.55), -64, -58, 16);
      place(ore('diamond'), 4, Math.round(W * 0.4), -200, -144, 16);
      // snaking veins with raw-metal blocks: copper in granite (above Y=0), iron in tuff (below Y=0). Kept short; some run off the screen edge.
      const vein = (shell, oreName, raw, y0, ylo, yhi, minL, maxL, startX, dirX) => {
        let x = startX != null ? startX : Math.floor(R() * (cols + 6)) - 3, y = y0, dx = dirX || (R() < 0.5 ? 1 : -1), dy = 0; const len = minL + Math.floor(R() * (maxL - minL)), cells = [];
        for (let i = 0; i < len; i++) {
          cells.push([x, y]);
          if (!(dirX && i < 3) && R() < 0.35) { const t = R(); dx = t < 0.4 ? 1 : t < 0.8 ? -1 : 0; dy = dx === 0 ? (R() < 0.5 ? 1 : -1) : (R() < 0.3 ? (R() < 0.5 ? 1 : -1) : 0); }
          x += dx; y += dy; if (y < ylo || y > yhi) { y -= dy; dy = -dy; }
        }
        for (const [cx, cy] of cells) for (let yy = cy - 1; yy <= cy + 1; yy++) for (let xx = cx - 1; xx <= cx + 1; xx++) {
          if (!inb(xx, yy) || !rock(g[yy][xx])) continue;
          const core = (xx === cx && yy === cy) || (Math.abs(xx - cx) + Math.abs(yy - cy) === 1 && R() < 0.6);
          if (core) { const deep = Yof(yy) < 0 || g[yy][xx] === 'deepslate' || g[yy][xx] === 'tuff'; g[yy][xx] = R() < 0.06 ? raw : (deep ? 'deepslate_' : '') + oreName + '_ore'; }
          else if (R() < 0.7) g[yy][xx] = shell;
        }
      };
      const rowsAt = (lo, hi) => { const a = []; for (let y = R1; y < rows; y++) if (Yof(y) >= lo && Yof(y) <= hi) a.push(y); return a; };
      const cu = rowsAt(8, 50), fe = rowsAt(-56, -8);
      const nCu = Math.max(3, Math.round(W * 0.5)), nFe = Math.max(3, Math.round(W * 0.6));
      for (let i = 0; i < nCu; i++) if (cu.length) vein('granite', 'copper', 'raw_copper_block', cu[Math.floor(R() * cu.length)], cu[0], cu[cu.length - 1], 7, 12, i === 0 ? -1 : i === 1 ? cols : null, i === 0 ? 1 : i === 1 ? -1 : 0);
      for (let i = 0; i < nFe; i++) if (fe.length) vein('tuff', 'iron', 'raw_iron_block', fe[Math.floor(R() * fe.length)], fe[0], fe[fe.length - 1], 5, 9, i === 0 ? cols : i === 1 ? -1 : null, i === 0 ? -1 : i === 1 ? 1 : 0);
    }
    // sculk: one band across the whole bottom with a ragged top edge
    for (let x = 0; x < cols; x++) { const h = (o.sculkBase || 4) + Math.floor(vn(x / 2.2, 5, 77) * (o.sculkBase ? 2 : 4)); for (let y = rows - h; y < rows; y++) g[y][x] = 'sculk'; }
    // post-pass (uses no random numbers, so the world itself stays identical): redstone/diamond only deep, smaller iron deposits in layer 2
    for (let y = R1; y < rows; y++) for (let x = 0; x < cols; x++) { const nm = g[y][x]; if (/^(deepslate_)?(redstone|diamond)_ore$/.test(nm) && Yof(y) > -30) g[y][x] = (Yof(y) < 0 || nm.indexOf('deepslate') === 0) ? 'deepslate' : 'stone'; }
    if (o.smallIron !== false) {
      const seen = new Set();
      for (let y = R1; y < R1 + R2; y++) for (let x = 0; x < cols; x++) {
        if (g[y][x] !== 'iron_ore' || seen.has(x + ',' + y)) continue;
        const comp = [], st = [[x, y]]; seen.add(x + ',' + y);
        while (st.length) { const [cx, cy] = st.pop(); comp.push([cx, cy]); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = cx + dx, ny = cy + dy, kk = nx + ',' + ny; if (nx >= 0 && nx < cols && ny >= R1 && ny < R1 + R2 && g[ny][nx] === 'iron_ore' && !seen.has(kk)) { seen.add(kk); st.push([nx, ny]); } } }
        if (comp.length <= 3) continue;
        const mx = comp.reduce((a, c) => a + c[0], 0) / comp.length, my = comp.reduce((a, c) => a + c[1], 0) / comp.length;
        comp.sort((a, b) => (Math.hypot(a[0] - mx, a[1] - my) + hash(a[0], a[1], 66) * 0.3) - (Math.hypot(b[0] - mx, b[1] - my) + hash(b[0], b[1], 66) * 0.3));
        for (let i = 3; i < comp.length; i++) g[comp[i][1]][comp[i][0]] = 'stone';
      }
    }
    {
      const KEEP = 0.35, ORE = /^(coal|copper|iron|lapis|gold|redstone|diamond)_ore$/, seen = new Set();
      for (let y = R1; y < R1 + R2; y++) for (let x = 0; x < cols; x++) {
        const nm = g[y][x]; if (!ORE.test(nm) || seen.has(x + ',' + y)) continue;
        const comp = [], st = [[x, y]]; seen.add(x + ',' + y);
        while (st.length) { const [cx, cy] = st.pop(); comp.push([cx, cy]); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = cx + dx, ny = cy + dy, kk = nx + ',' + ny; if (nx >= 0 && nx < cols && ny >= R1 && ny < R1 + R2 && g[ny][nx] === nm && !seen.has(kk)) { seen.add(kk); st.push([nx, ny]); } } }
        if (hash(x, y, 88) >= KEEP) for (const [cx, cy] of comp) g[cy][cx] = 'stone';
      }
    }
    return { g, rows, R1, R2, R3 };
  }

  const B = 64, WORLD_COLS = 64, SEED = 9, R3 = 80, FLAT = 0.6;
  const NAMES = ['dirt', 'grass_block_side', 'stone', 'deepslate', 'granite', 'diorite', 'andesite', 'tuff', 'sculk',
    'coal_ore', 'copper_ore', 'iron_ore', 'lapis_ore', 'gold_ore', 'redstone_ore', 'diamond_ore',
    'deepslate_coal_ore', 'deepslate_copper_ore', 'deepslate_iron_ore', 'deepslate_lapis_ore', 'deepslate_gold_ore', 'deepslate_redstone_ore', 'deepslate_diamond_ore',
    'raw_copper_block', 'raw_iron_block'];
  let imgs = null, canvas = null, ctx = null, world = null, wkey = '', sig = '', timer = 0, raf = 0, bound = false;

  function loadTextures(t) {
    return Promise.all(NAMES.map((n) => new Promise((res) => {
      const im = new Image(); im.onload = () => res([n, im]); im.onerror = () => res([n, null]); im.src = 'app://local/ui/w_' + n + '.png?v=' + t;
    }))).then((list) => { const m = {}; for (const [n, im] of list) if (im) m[n] = im; return m; });
  }
  const tex = (n) => imgs[n] || imgs.stone || null;

  function drawBlock(x, y, name, col, row) {
    const im = tex(name); if (!im) return;
    const s = im.width;
    if (name === 'dirt') { ctx.save(); ctx.translate(x + B / 2, y + B / 2); ctx.rotate(Math.floor(hash(col, row, 5) * 4) * Math.PI / 2); ctx.drawImage(im, 0, 0, s, s, -B / 2, -B / 2, B, B); ctx.restore(); return; }
    if (name === 'grass_block_side' && hash(col, row, 6) < 0.5) { ctx.save(); ctx.translate(x + B, y); ctx.scale(-1, 1); ctx.drawImage(im, 0, 0, s, s, 0, 0, B, B); ctx.restore(); return; }
    ctx.drawImage(im, 0, 0, s, s, x, y, B, B);
  }
  const shade = (y0, y1, k0, k1) => { // black overlay going from brightness k0 at y0 to k1 at y1
    if (y1 <= y0) return; const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, 'rgba(0,0,0,' + (1 - k0) + ')'); g.addColorStop(1, 'rgba(0,0,0,' + (1 - k1) + ')');
    ctx.fillStyle = g; ctx.fillRect(0, y0, canvas.clientWidth, y1 - y0);
  };

  function measure() {
    const W = window.innerWidth, H = window.innerHeight;
    const tabs = document.querySelector('.tabs'), dock = document.querySelector('.dock'), grid = document.querySelector('.dock-grid');
    const tb = tabs ? Math.round(tabs.getBoundingClientRect().bottom) : 100;
    const dt = dock ? Math.round(dock.getBoundingClientRect().top) : Math.round(H * 0.66);
    let frac = 0; if (grid && grid.scrollHeight > grid.clientHeight + 1) frac = grid.scrollTop / (grid.scrollHeight - grid.clientHeight);
    return { W, H, tb: Math.max(40, Math.min(tb, H)), dt: Math.max(tb, Math.min(dt, H)), frac: Math.max(0, Math.min(1, frac)) };
  }

  function paint(force) {
    if (!canvas || !imgs) return;
    const m = measure(), s = [m.W, m.H, m.tb, m.dt, m.frac.toFixed(4)].join(':');
    if (!force && s === sig) return; sig = s;
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(m.W * dpr) || canvas.height !== Math.round(m.H * dpr)) { canvas.width = Math.round(m.W * dpr); canvas.height = Math.round(m.H * dpr); canvas.style.width = m.W + 'px'; canvas.style.height = m.H + 'px'; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, m.W, m.H);
    const R1 = Math.max(2, Math.ceil(m.tb / B)), R2 = Math.max(5, Math.ceil(Math.max(0, m.dt - m.tb) / B) + 1);
    const k = R1 + ':' + R2;
    if (!world || k !== wkey) { world = generate({ cols: WORLD_COLS, rows1: R1, rows2: R2, rows3: R3, seed: SEED }); wkey = k; }
    const g = world.g, cols = Math.ceil(m.W / B) + 1;
    // layer 1: grass and dirt, down to the bottom of the tabs
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, m.W, m.tb); ctx.clip();
    for (let r = 0; r < R1; r++) for (let c = 0; c < cols; c++) drawBlock(c * B, r * B, g[r][c % WORLD_COLS], c % WORLD_COLS, r);
    ctx.restore();
    // layer 2: stone, from the tabs down to the dock
    ctx.save(); ctx.beginPath(); ctx.rect(0, m.tb, m.W, m.dt - m.tb); ctx.clip();
    for (let r = R1; r < R1 + R2; r++) for (let c = 0; c < cols; c++) drawBlock(c * B, m.tb + (r - R1) * B, g[r][c % WORLD_COLS], c % WORLD_COLS, r);
    ctx.restore();
    // layer 3: deepslate to sculk behind the dock, sliding with the unrated list
    const dh = m.H - m.dt, total = R3 * B, off = Math.round(m.frac * Math.max(0, total - dh));
    if (dh > 0) {
      ctx.save(); ctx.beginPath(); ctx.rect(0, m.dt, m.W, dh); ctx.clip();
      const r0 = Math.floor(off / B), r1 = Math.min(R3, Math.ceil((off + dh) / B));
      for (let r = r0; r < r1; r++) for (let c = 0; c < cols; c++) drawBlock(c * B, m.dt + r * B - off, g[R1 + R2 + r][c % WORLD_COLS], c % WORLD_COLS, R1 + R2 + r);
      ctx.restore();
    }
    shade(0, m.H, FLAT, FLAT);
  }
  // One continuous world, top to bottom, darkening 0.78 -> 0.55 through grass/dirt/stone and 0.55 -> 0.22 through deepslate to the sculk.
  let cw = null, cwKey = '';
  function continuousWorld(H) {
    const rows = Math.max(15, Math.ceil(H / B)), R1 = 2, R2 = Math.max(4, Math.round(rows * 0.3)), R3c = Math.max(8, rows - R1 - R2);
    const key = R1 + ':' + R2 + ':' + R3c;
    if (!cw || key !== cwKey) { cw = generate({ cols: WORLD_COLS, rows1: R1, rows2: R2, rows3: R3c, seed: SEED, sculkBase: Math.max(2, Math.round(R3c * 0.14)) }); cwKey = key; }
    return cw;
  }
  function drawContinuous(c2, W, H) {
    if (!imgs) return false;
    const w = continuousWorld(H), cols = Math.ceil(W / B) + 1, split = (w.R1 + w.R2) * B, total = w.rows * B;
    const save = [ctx, canvas]; // blocks and shading helpers draw on the module's ctx/canvas, so borrow them for this canvas
    ctx = c2; canvas = { clientWidth: W };
    try {
      ctx.save(); ctx.imageSmoothingEnabled = false; ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
      for (let r = 0; r < w.rows; r++) for (let c = 0; c < cols; c++) drawBlock(c * B, r * B, w.g[r][c % WORLD_COLS], c % WORLD_COLS, r);
      shade(0, split, 0.78, 0.55); shade(split, total, 0.55, 0.22);
      ctx.restore();
    } finally { ctx = save[0]; canvas = save[1]; }
    return true;
  }
  function continuousURL(W, H) {
    if (!imgs) return null;
    const dpr = window.devicePixelRatio || 1, c = document.createElement('canvas');
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
    const x = c.getContext('2d'); x.scale(dpr, dpr);
    return drawContinuous(x, W, H) ? c.toDataURL('image/png') : null;
  }
  const schedule = () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; paint(false); }); };

  async function load(t) {
    if (imgs) return true;
    const m = await loadTextures(t || Date.now());
    if (!m.stone || !m.dirt) return false;
    imgs = m; return true;
  }
  async function start(t) {
    if (canvas) { paint(true); return true; }
    if (!(await load(t))) return false;
    canvas = document.createElement('canvas'); canvas.id = 'world-bg';
    canvas.style.cssText = 'position:fixed;inset:0;z-index:-1;pointer-events:none;image-rendering:pixelated;';
    document.body.insertBefore(canvas, document.body.firstChild); ctx = canvas.getContext('2d');
    document.body.classList.add('mc-world');
    if (!bound) { bound = true; window.addEventListener('resize', schedule); document.addEventListener('scroll', schedule, true); }
    timer = setInterval(schedule, 300);
    sig = ''; world = null; wkey = ''; paint(true);
    return true;
  }
  function stop() {
    if (timer) clearInterval(timer); timer = 0;
    if (canvas) canvas.remove(); canvas = null; ctx = null; world = null; wkey = ''; sig = '';
    document.body.classList.remove('mc-world');
  }
  window.World = { start, stop, load, drawContinuous, continuousURL, repaint: () => paint(true) };
})();
