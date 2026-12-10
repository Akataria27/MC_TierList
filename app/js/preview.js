'use strict';
// Right-click previews: armor trims on a full suit of armor (drag to turn it), pots, banner patterns, paintings,
// music discs (play the whole track) and goat horns.
// Everything is drawn from textures and audio taken from the player's own Minecraft install; nothing is bundled.
(() => {
  const A = window.App.actions;
  const { h, openModal } = U;
  const look = () => document.body.dataset.look || '1';
  const url = (f) => 'app://local/ui/' + f + '?v=' + look();

  // Picture of an item for a dropdown row (null when this library has no such item).
  const itemIcon = (itemId) => { const it = itemId && App.store && App.store.itemMap.get(itemId); return it ? () => Tiers.spriteImg(it) : undefined; };

  // ---- data ---------------------------------------------------------------
  let data = null, dataTried = false;
  async function loadData() {
    if (data || dataTried) return data;
    dataTried = true;
    try { const r = await fetch(url('ar_armor.json')); if (r.ok) data = await r.json(); } catch (e) { data = null; }
    return data;
  }
  const imgCache = new Map();
  function img(name) {
    const k = name + '|' + look();
    if (!imgCache.has(k)) imgCache.set(k, new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('missing ' + name)); i.src = url(name); }));
    return imgCache.get(k);
  }
  const pixels = (im, w, hh) => { const c = document.createElement('canvas'); c.width = w || im.width; c.height = hh || im.height; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingEnabled = false; x.drawImage(im, 0, 0); return x.getImageData(0, 0, c.width, c.height); };

  // Armor + trim -> one 64x32 canvas for a layer ('o' = outer, 'l' = leggings).
  const LEATHER = [0xa0, 0x65, 0x40];
  async function composeLayer(layer, st) {
    const d = data, ar = d.armors.find((a) => a.id === st.armor), suffix = layer === 'l' ? '_l' : '';
    const base = await img('ar_a_' + ar.id + suffix + '.png');
    const c = document.createElement('canvas'); c.width = base.width; c.height = base.height;
    const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingEnabled = false;
    x.drawImage(base, 0, 0);
    if (ar.dyeable) {
      const px = x.getImageData(0, 0, c.width, c.height), p = px.data;
      for (let i = 0; i < p.length; i += 4) { p[i] = p[i] * LEATHER[0] / 255; p[i + 1] = p[i + 1] * LEATHER[1] / 255; p[i + 2] = p[i + 2] * LEATHER[2] / 255; }
      x.putImageData(px, 0, 0);
      try { x.drawImage(await img('ar_a_leather_ov' + suffix + '.png'), 0, 0); } catch (e) { /* no overlay */ }
    }
    if (st.pattern && st.material) {
      const mat = d.materials.find((m) => m.id === st.material);
      if (mat) {
        const pal = ar.darker[mat.id] || mat.palette;
        const [tIm, bIm, pIm] = await Promise.all([img('ar_t_' + st.pattern + suffix + '.png'), img('ar_pal_base.png'), img('ar_pal_' + pal + '.png')]);
        const B = pixels(bIm).data, P = pixels(pIm).data, n = Math.min(B.length, P.length) / 4;
        const T = pixels(tIm, c.width, c.height), t = T.data;
        for (let i = 0; i < t.length; i += 4) {
          if (!t[i + 3]) continue;
          let best = 0, bd = 1e9;
          for (let k = 0; k < n; k++) { const dd = (t[i] - B[k * 4]) ** 2 + (t[i + 1] - B[k * 4 + 1]) ** 2 + (t[i + 2] - B[k * 4 + 2]) ** 2; if (dd < bd) { bd = dd; best = k; } }
          t[i] = P[best * 4]; t[i + 1] = P[best * 4 + 1]; t[i + 2] = P[best * 4 + 2];
        }
        const tc = document.createElement('canvas'); tc.width = c.width; tc.height = c.height;
        tc.getContext('2d').putImageData(T, 0, 0);
        x.drawImage(tc, 0, 0);
      }
    }
    return c;
  }

  // ---- tiny 3D ------------------------------------------------------------
  const M = {
    mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
    persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; },
    trans(x, y, z) { const o = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]); return o; },
    rotX(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); },
    rotY(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); },
  };

  // Box faces. Corner order is top-left, top-right, bottom-right, bottom-left as seen from outside.
  function addBox(mesh, W, H, x, y, z, w, hh, d, g, u, v, mirror, flipTB) {
    const x0 = x - g, x1 = x + w + g, y0 = y - g, y1 = y + hh + g, z0 = z - g, z1 = z + d + g;
    const reg = { right: [u, v + d, d, hh], front: [u + d, v + d, w, hh], left: [u + d + w, v + d, d, hh], back: [u + 2 * d + w, v + d, w, hh], top: [u + d, v, w, d], bottom: [u + d + w, v, w, d] };
    if (mirror) { const t = reg.right; reg.right = reg.left; reg.left = t; }
    if (flipTB) { const t = reg.top; reg.top = reg.bottom; reg.bottom = t; }
    const faces = [
      ['front', [[x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1]], [0, 0, 1]],
      ['back', [[x1, y1, z0], [x0, y1, z0], [x0, y0, z0], [x1, y0, z0]], [0, 0, -1]],
      ['right', [[x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [x0, y0, z0]], [-1, 0, 0]],
      ['left', [[x1, y1, z1], [x1, y1, z0], [x1, y0, z0], [x1, y0, z1]], [1, 0, 0]],
      ['top', [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0]],
      ['bottom', [[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0]], [0, -1, 0]],
    ];
    for (const [name, cs, n] of faces) {
      const [ru, rv, rw, rh] = reg[name];
      let ua = ru / W, ub = (ru + rw) / W; const va = rv / H, vb = (rv + rh) / H;
      if (mirror) { const t = ua; ua = ub; ub = t; }
      const uv = [[ua, va], [ub, va], [ub, vb], [ua, vb]], base = mesh.v.length / 8;
      cs.forEach((p, i) => mesh.v.push(p[0], p[1], p[2], uv[i][0], uv[i][1], n[0], n[1], n[2]));
      mesh.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  // A single flat face. cs = four corners (top-left, top-right, bottom-right, bottom-left, seen from outside), reg = [u, v, w, h] in the texture.
  function addQuad(mesh, W, H, cs, reg, n) {
    const ua = reg[0] / W, ub = (reg[0] + reg[2]) / W, va = reg[1] / H, vb = (reg[1] + reg[3]) / H, base = mesh.v.length / 8;
    [[ua, va], [ub, va], [ub, vb], [ua, vb]].forEach((uv, i) => mesh.v.push(cs[i][0], cs[i][1], cs[i][2], uv[0], uv[1], n[0], n[1], n[2]));
    mesh.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  // Pieces that touch each other (arms against the body, one leg against the other) would share exactly the same
  // flat surfaces and flicker. Each gets a hair less padding (0.01 per step) so one always sits just behind the other.
  function buildMeshes(pieces, W, H) {
    const o = { v: [], i: [] }, l = { v: [], i: [] };
    if (pieces.helmet) addBox(o, W, H, -4, 24, -4, 8, 8, 8, 1, 0, 0, false);
    if (pieces.chest) {
      addBox(o, W, H, -4, 12, -2, 8, 12, 4, 1, 16, 16, false);
      addBox(o, W, H, -8, 12, -2, 4, 12, 4, 0.98, 40, 16, false);
      addBox(o, W, H, 4, 12, -2, 4, 12, 4, 0.98, 40, 16, true);
    }
    if (pieces.boots) { addBox(o, W, H, -4, 0, -2, 4, 12, 4, 0.98, 0, 16, false); addBox(o, W, H, 0, 0, -2, 4, 12, 4, 0.96, 0, 16, true); }
    if (pieces.legs) {
      addBox(l, W, H, -4, 12, -2, 8, 12, 4, 0.5, 16, 16, false);
      addBox(l, W, H, -4, 0, -2, 4, 12, 4, 0.48, 0, 16, false);
      addBox(l, W, H, 0, 0, -2, 4, 12, 4, 0.46, 0, 16, true);
    }
    return { o, l };
  }

  const VS = 'attribute vec3 p;attribute vec2 t;attribute vec3 n;uniform mat4 mvp;uniform mat4 nm;varying vec2 vt;varying float sh;void main(){gl_Position=mvp*vec4(p,1.0);vt=t;vec3 nn=normalize((nm*vec4(n,0.0)).xyz);sh=0.55+0.45*max(0.0,dot(nn,normalize(vec3(0.3,0.5,1.0))));}';
  const FS = 'precision mediump float;varying vec2 vt;varying float sh;uniform sampler2D tex;void main(){vec4 c=texture2D(tex,vt);if(c.a<0.1)discard;gl_FragColor=vec4(c.rgb*sh,1.0);}';

  function makeView(canvas, opt) {
    opt = opt || {};
    const gl = canvas.getContext('webgl', { antialias: false, alpha: true, preserveDrawingBuffer: !!opt.preserve });
    if (!gl) return null;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); gl.useProgram(prog);
    const loc = { p: gl.getAttribLocation(prog, 'p'), t: gl.getAttribLocation(prog, 't'), n: gl.getAttribLocation(prog, 'n'), mvp: gl.getUniformLocation(prog, 'mvp'), nm: gl.getUniformLocation(prog, 'nm') };
    gl.enable(gl.DEPTH_TEST);
    const parts = [];
    const view = { yaw: opt.yaw == null ? 0.6 : opt.yaw, pitch: 0.18, dist: opt.dist || 68, cy: opt.cy == null ? 16 : opt.cy, dirty: true, parts };
    view.home = { yaw: view.yaw, pitch: view.pitch, dist: view.dist };
    const tex = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    view.setParts = (list) => {
      parts.length = 0;
      for (const [m, cv] of list) {
        if (!m.i.length) continue;
        const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.v), gl.STATIC_DRAW);
        const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(m.i), gl.STATIC_DRAW);
        const t = tex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
        parts.push({ vb, ib, t, n: m.i.length });
      }
      view.dirty = true;
    };
    view.set = (meshes, canvases) => view.setParts([[meshes.o, canvases.o], [meshes.l, canvases.l]]);
    view.draw = () => {
      const w = canvas.clientWidth * (window.devicePixelRatio || 1), hh = canvas.clientHeight * (window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(w) || canvas.height !== Math.round(hh)) { canvas.width = Math.round(w); canvas.height = Math.round(hh); }
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const rot = M.mul(M.rotX(view.pitch), M.rotY(view.yaw));
      const mv = M.mul(M.trans(0, 0, -view.dist), M.mul(rot, M.trans(0, -view.cy, 0)));
      gl.uniformMatrix4fv(loc.mvp, false, M.mul(M.persp(0.62, canvas.width / canvas.height, 20, 260), mv));
      gl.uniformMatrix4fv(loc.nm, false, rot);
      for (const p of parts) {
        gl.bindBuffer(gl.ARRAY_BUFFER, p.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.ib); gl.bindTexture(gl.TEXTURE_2D, p.t);
        for (const [a, s, o] of [[loc.p, 3, 0], [loc.t, 2, 12], [loc.n, 3, 20]]) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, s, gl.FLOAT, false, 32, o); }
        gl.drawElements(gl.TRIANGLES, p.n, gl.UNSIGNED_SHORT, 0);
      }
    };
    return view;
  }

  // Pot and banner shapes, shared by the full dialogs and the small previews.
  function potGeometry() {
    const o = 8, R = [1, 0, 14, 16], A = { v: [], i: [] }, B = { v: [], i: [] };
    addQuad(A, 32, 32, [[1 - o, 0, 15 - o], [15 - o, 0, 15 - o], [15 - o, 0, 1 - o], [1 - o, 0, 1 - o]], [0, 13, 14, 14], [0, -1, 0]);
    addQuad(A, 32, 32, [[1 - o, 16, 1 - o], [15 - o, 16, 1 - o], [15 - o, 16, 15 - o], [1 - o, 16, 15 - o]], [14, 13, 14, 14], [0, 1, 0]);
    addBox(A, 32, 32, 4 - o, 17, 4 - o, 8, 3, 8, 0.2, 0, 0, false, true);
    addBox(A, 32, 32, 5 - o, 16, 5 - o, 6, 1, 6, 0.2, 0, 5, false, true);
    [[[[1 - o, 16, 15 - o], [15 - o, 16, 15 - o], [15 - o, 0, 15 - o], [1 - o, 0, 15 - o]], [0, 0, 1]],
      [[[1 - o, 16, 1 - o], [1 - o, 16, 15 - o], [1 - o, 0, 15 - o], [1 - o, 0, 1 - o]], [-1, 0, 0]],
      [[[15 - o, 16, 1 - o], [1 - o, 16, 1 - o], [1 - o, 0, 1 - o], [15 - o, 0, 1 - o]], [0, 0, -1]],
      [[[15 - o, 16, 15 - o], [15 - o, 16, 1 - o], [15 - o, 0, 1 - o], [15 - o, 0, 15 - o]], [1, 0, 0]]].forEach(([cs, n]) => addQuad(B, 16, 16, cs, R, n));
    return { A, B };
  }
  function bannerGeometry() {
    const bm = { v: [], i: [] };
    addBox(bm, 64, 64, -10, 4, 1, 20, 40, 1, 0, 0, 0, false);   // cloth
    addBox(bm, 64, 64, -10, 42, -1, 20, 2, 2, 0, 0, 42, false);  // cross bar
    addBox(bm, 64, 64, -1, 0, -1, 2, 42, 2, 0, 44, 0, false);    // pole
    return bm;
  }
  // Little picture of a banner pattern (the flag part of its texture, white on grey), for patterns that have no item of their own.
  const maskThumb = (im) => {
    const c = document.createElement('canvas'); c.width = 20; c.height = 40; c.className = 'px';
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.fillStyle = '#6b6f78'; x.fillRect(0, 0, 20, 40); x.drawImage(im, 1, 1, 20, 40, 0, 0, 20, 40);
    return c;
  };
  const copyToCanvas = (im, w, hh) => { const c = document.createElement('canvas'); c.width = w || im.width; c.height = hh || im.height; c.getContext('2d').drawImage(im, 0, 0); return c; };
  const tintMask = (im, rgb, w, hh) => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64;
    const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingEnabled = false; x.drawImage(im, 0, 0);
    const px = x.getImageData(0, 0, 64, 64), p = px.data;
    for (let yy = 0; yy < hh; yy++) for (let xx = 0; xx < w; xx++) { const i = (yy * 64 + xx) * 4; p[i] = p[i] * rgb[0] / 255; p[i + 1] = p[i + 1] * rgb[1] / 255; p[i + 2] = p[i + 2] * rgb[2] / 255; }
    x.putImageData(px, 0, 0); return c;
  };

  // Drag to turn, wheel to zoom, double-click to reset; stops drawing when the dialog closes.
  function wireView(canvas, view, m) {
    let drag = null;
    canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => { if (!drag) return; view.yaw += (e.clientX - drag.x) * 0.012; view.pitch = Math.max(-1.2, Math.min(1.2, view.pitch + (e.clientY - drag.y) * 0.01)); drag = { x: e.clientX, y: e.clientY }; view.dirty = true; });
    canvas.addEventListener('pointerup', () => { drag = null; });
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); view.dist = Math.max(view.home.dist * 0.6, Math.min(view.home.dist * 2.4, view.dist * (e.deltaY > 0 ? 1.08 : 0.92))); view.dirty = true; }, { passive: false });
    canvas.addEventListener('dblclick', () => { Object.assign(view, view.home); view.dirty = true; });
    let alive = true;
    const origClose = m.close; m.close = () => { alive = false; origClose(); if (A.repaintMini) A.repaintMini(); };
    const loop = () => { if (!alive) return; if (view.dirty) { view.dirty = false; view.draw(); } requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  // ---- armor dialog ----------------------------------------------------------
  const last = { armor: 'iron', pattern: null, material: 'diamond', pieces: { helmet: true, chest: true, legs: true, boots: true } };

  // Starting choices for an armor preview (the last ones used, adjusted by the item that was right-clicked).
  function armorState(d, opts) {
    const st = Object.assign({}, last, { pieces: Object.assign({}, last.pieces) });
    if (!d.armors.some((a) => a.id === st.armor)) st.armor = d.armors[0].id;
    if (opts.armor && d.armors.some((a) => a.id === opts.armor)) st.armor = opts.armor;
    if (opts.noTrim) st.pattern = null;
    else if (opts.pattern && d.patterns.some((p) => p.id === opts.pattern)) st.pattern = opts.pattern;
    else if (!st.pattern || !d.patterns.some((p) => p.id === st.pattern)) st.pattern = d.patterns[0] && d.patterns[0].id;
    if (opts.material && d.materials.some((m) => m.id === opts.material)) st.material = opts.material;
    else if (!d.materials.some((m) => m.id === st.material)) st.material = d.materials[0] && d.materials[0].id;

    return st;
  }

  async function armorPreview(opts) {
    opts = opts || {};
    const d = await loadData();
    if (!d) { U.toast('The armor pictures are not installed yet. Use the ⋯ menu > Install game look from Minecraft…', null, 7000); return; }
    const st = armorState(d, opts);
    const canvas = h('canvas', { class: 'ap-canvas', width: 380, height: 500 });
    const note = h('div', { class: 'muted ap-note' }, 'Drag to turn it · scroll to zoom · double-click to reset');
    const m = openModal({ title: 'Armor trim preview', wide: true, className: 'ap-modal' });
    const view = makeView(canvas);
    const sw = h('span', { class: 'ap-swatch' });
    const selMat = { current: null };
    const matName = (id) => (d.materials.find((x) => x.id === id) || {}).name || id;

    let token = 0;
    async function refresh() {
      const my = ++token;
      Object.assign(last, { armor: st.armor, pattern: st.pattern || last.pattern, material: st.material, pieces: Object.assign({}, st.pieces) });
      const mat = d.materials.find((x) => x.id === st.material);
      sw.style.background = mat ? mat.color : '#888';
      if (!view) return;
      try {
        const [o, l] = await Promise.all([composeLayer('o', st), composeLayer('l', st)]);
        if (my !== token) return;
        view.set(buildMeshes(st.pieces, o.width, o.height), { o, l });
      } catch (e) { note.textContent = 'Could not draw this armor: ' + e.message; }
    }

    const pick = (label, ctl) => h('div', { class: 'ap-row' }, h('div', { class: 'muted' }, label), ctl);
    const armorSel = U.select({ value: st.armor, options: d.armors.map((a) => ({ value: a.id, label: a.name })), onChange: (v) => { st.armor = v; refresh(); } });
    const patOpts = [{ value: '', label: 'No trim' }].concat(d.patterns.map((p) => ({ value: p.id, label: p.name, icon: itemIcon(p.item) })));
    const fixed = (text) => h('div', { class: 'ap-locked' }, text);
    const patName = (d.patterns.find((x) => x.id === st.pattern) || {}).name || '';
    const patSel = opts.lockPattern && st.pattern ? fixed(patName) : U.select({ value: opts.noTrim ? '' : st.pattern, options: patOpts, onChange: (v) => { st.pattern = v || null; refresh(); } });
    const matSel = opts.lockMaterial ? fixed(matName(st.material)) : U.select({ value: st.material, options: d.materials.map((x) => ({ value: x.id, label: x.name })), onChange: (v) => { st.material = v; refresh(); } });
    const checks = h('div', { class: 'ap-checks' }, [['helmet', 'Helmet'], ['chest', 'Chestplate'], ['legs', 'Leggings'], ['boots', 'Boots']].map(([k, label]) => {
      const cb = h('input', { type: 'checkbox' }); cb.checked = !!st.pieces[k];
      cb.addEventListener('change', () => { st.pieces[k] = cb.checked; refresh(); });
      return h('label', { class: 'ap-check' }, cb, ' ' + label);
    }));
    const side = h('div', { class: 'ap-side' },
      pick('Armor', armorSel), pick('Trim pattern', patSel), pick('Trim colour', h('div', { class: 'ap-matrow' }, sw, matSel)),
      h('div', { class: 'muted ap-sub' }, 'Pieces'), checks, note);
    m.body.append(h('div', { class: 'ap-wrap' }, canvas, side));
    if (!view) { note.textContent = 'This computer cannot draw 3D graphics here.'; return; }

    wireView(canvas, view, m);
    refresh();
  }

  // ---- decorated pot: the same sherd on all four sides, one dropdown ---------------
  const lastPot = { sherd: null };
  async function potPreview(opts) {
    opts = opts || {};
    const d = await loadData();
    if (!d || !d.sherds || !d.sherds.length) { U.toast('The pot pictures are not installed yet. Use the ⋯ menu > Install game look from Minecraft…', null, 7000); return; }
    const ids = d.sherds.map((x) => x.id);
    let sherd = opts.sherd && ids.includes(opts.sherd) ? opts.sherd : (ids.includes(lastPot.sherd) ? lastPot.sherd : ids[0]);
    const canvas = h('canvas', { class: 'ap-canvas pot-quick', width: 340, height: 340 });
    const m = openModal({ title: 'Decorated pot', className: 'pot-modal' });
    const view = makeView(canvas, { cy: 10, dist: 52, yaw: 0.7 });
    const [base] = await Promise.all([img('ar_pot_base.png')]);
    const sh = {}; await Promise.all(ids.map(async (id) => { sh[id] = await img('ar_pot_' + id + '.png'); }));
    const baseCv = document.createElement('canvas'); baseCv.width = base.width; baseCv.height = base.height; baseCv.getContext('2d').drawImage(base, 0, 0);
    const { A, B } = potGeometry();
    function refresh() {
      lastPot.sherd = sherd;
      if (!view) return;
      const c = document.createElement('canvas'); c.width = 16; c.height = 16; c.getContext('2d').drawImage(sh[sherd], 0, 0);
      view.setParts([[A, baseCv], [B, c]]);
    }
    const sel = U.select({ value: sherd, options: d.sherds.map((x) => ({ value: x.id, label: x.name, icon: itemIcon(x.item) })), onChange: (v) => { sherd = v; refresh(); } });
    m.body.append(canvas, h('div', { class: 'pot-pick' }, h('span', { class: 'muted' }, 'Pottery sherd'), sel));
    if (!view) { m.body.append(h('div', { class: 'muted' }, 'This computer cannot draw 3D graphics here.')); return; }
    refresh();
    let alive = true; const origClose = m.close; m.close = () => { alive = false; origClose(); if (A.repaintMini) A.repaintMini(); };
    (function loop() { if (!alive) return; if (view.dirty) { view.dirty = false; view.draw(); } requestAnimationFrame(loop); })();
  }

  // ---- banner dialog ---------------------------------------------------------------
  const DYES = [['white', 'White', 'F9FFFE'], ['orange', 'Orange', 'F9801D'], ['magenta', 'Magenta', 'C74EBD'], ['light_blue', 'Light blue', '3AB3DA'], ['yellow', 'Yellow', 'FED83D'], ['lime', 'Lime', '80C71F'], ['pink', 'Pink', 'F38BAA'], ['gray', 'Gray', '474F52'], ['light_gray', 'Light gray', '9D9D97'], ['cyan', 'Cyan', '169C9C'], ['purple', 'Purple', '8932B8'], ['blue', 'Blue', '3C44AA'], ['brown', 'Brown', '835432'], ['green', 'Green', '5E7C16'], ['red', 'Red', 'B02E26'], ['black', 'Black', '1D1D21']];
  const dyeRgb = (id) => { const x = (DYES.find((q) => q[0] === id) || DYES[0])[2]; return [parseInt(x.slice(0, 2), 16), parseInt(x.slice(2, 4), 16), parseInt(x.slice(4, 6), 16)]; };
  const lastBan = { color: 'cyan', pattern: 'creeper', pcolor: 'black' };

  async function bannerPreview(opts) {
    opts = opts || {};
    const d = await loadData();
    if (!d || !d.banners || !d.banners.length) { U.toast('The banner pictures are not installed yet. Use the ⋯ menu > Install game look from Minecraft…', null, 7000); return; }
    const pats = d.banners.map((x) => x.id);
    const st = { color: lastBan.color, pattern: pats.includes(lastBan.pattern) ? lastBan.pattern : pats[0], pcolor: lastBan.pcolor };
    if (opts.color && DYES.some((q) => q[0] === opts.color)) st.color = opts.color;
    if (opts.pattern && pats.includes(opts.pattern)) st.pattern = opts.pattern;
    if (st.pcolor === st.color) st.pcolor = st.color === 'black' ? 'white' : 'black';
    const canvas = h('canvas', { class: 'ap-canvas', width: 380, height: 500 });
    const note = h('div', { class: 'muted ap-note' }, 'Drag to turn it · scroll to zoom · double-click to reset');
    const m = openModal({ title: 'Banner preview', wide: true, className: 'ap-modal' });
    const view = makeView(canvas, { cy: 22, dist: 118, yaw: 0.3 });
    const baseImg = await img('ar_ban_base.png');
    const pi = {}; await Promise.all(pats.map(async (id) => { pi[id] = await img('ar_ban_' + id + '.png'); }));
    const bm = bannerGeometry(), tint = tintMask;
    function refresh() {
      Object.assign(lastBan, st);
      if (!view) return;
      const c = tint(baseImg, dyeRgb(st.color), 42, 41);
      c.getContext('2d').drawImage(tint(pi[st.pattern], dyeRgb(st.pcolor), 64, 64), 0, 0);
      view.setParts([[bm, c]]);
    }
    const dyeOpts = DYES.map((q) => ({ value: q[0], label: q[1] }));
    const hexOf = (id) => '#' + (DYES.find((q) => q[0] === id) || DYES[0])[2];
    const sw1 = h('span', { class: 'ap-swatch' }), sw2 = h('span', { class: 'ap-swatch' });
    sw1.style.background = hexOf(st.color); sw2.style.background = hexOf(st.pcolor);
    const side3 = h('div', { class: 'ap-side' },
      h('div', { class: 'ap-row' }, h('div', { class: 'muted' }, 'Banner colour'), h('div', { class: 'ap-matrow' }, sw1, U.select({ value: st.color, options: dyeOpts, onChange: (v) => { st.color = v; sw1.style.background = hexOf(v); refresh(); } }))),
      h('div', { class: 'ap-row' }, h('div', { class: 'muted' }, 'Banner pattern'), U.select({ value: st.pattern, options: d.banners.map((x) => ({ value: x.id, label: x.name, icon: itemIcon(x.item) || (() => maskThumb(pi[x.id])) })), onChange: (v) => { st.pattern = v; refresh(); } })),
      h('div', { class: 'ap-row' }, h('div', { class: 'muted' }, 'Pattern colour'), h('div', { class: 'ap-matrow' }, sw2, U.select({ value: st.pcolor, options: dyeOpts, onChange: (v) => { st.pcolor = v; sw2.style.background = hexOf(v); refresh(); } }))),
      note);
    m.body.append(h('div', { class: 'ap-wrap' }, canvas, side3));
    if (!view) { note.textContent = 'This computer cannot draw 3D graphics here.'; return; }
    wireView(canvas, view, m);
    refresh();
  }

  // ---- volume, shared by music discs and goat horns and remembered between launches ----
  const VOLUME_KEY = 'mctl.volume';
  function savedVolume() {
    const v = parseFloat(localStorage.getItem(VOLUME_KEY));
    return v >= 0 && v <= 1 ? v : 0.7;
  }
  function volumeRow(apply) {
    const vol = h('input', { type: 'range', min: 0, max: 100, value: Math.round(savedVolume() * 100), class: 'disc-vol' });
    vol.addEventListener('input', () => { const v = vol.value / 100; localStorage.setItem(VOLUME_KEY, String(v)); apply(v); });
    return h('div', { class: 'disc-row' }, h('span', { class: 'muted' }, 'Volume'), vol);
  }

  // ---- music disc dialog ------------------------------------------------------
  const fmt = (s) => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  async function discPlayer(item) {
    const m = openModal({ title: 'Music disc', className: 'disc-modal' });
    const status = h('div', { class: 'muted' }, 'Looking for the audio…');
    m.body.append(h('div', { class: 'disc-name' }, item.name), status);
    const r = await window.api.discInfo(item.id);
    if (r.error || !r.ok) { status.textContent = r.error || 'Could not find this disc’s audio.'; return; }
    status.textContent = 'Loading ' + r.title + '…';
    let audio;
    try {
      const resp = await fetch(r.url);
      if (!resp.ok) throw new Error('could not read the audio file');
      audio = new Audio(URL.createObjectURL(await resp.blob()));
    } catch (e) { status.textContent = 'Could not load the audio: ' + e.message; return; }
    const closeBase = m.close; m.close = () => { try { audio.pause(); URL.revokeObjectURL(audio.src); } catch (e) { /* ignore */ } closeBase(); };
    const play = h('button', { class: 'btn primary', type: 'button' }, 'Play');
    const seek = h('input', { type: 'range', min: 0, max: 1000, value: 0, class: 'disc-seek' });
    const time = h('div', { class: 'muted mono disc-time' }, '0:00 / 0:00');
    audio.volume = savedVolume();
    let seeking = false;
    const paint = () => { const d = audio.duration || r.seconds || 0; if (!seeking) seek.value = d ? Math.round(audio.currentTime / d * 1000) : 0; time.textContent = fmt(audio.currentTime) + ' / ' + fmt(d); };
    play.addEventListener('click', () => { if (audio.paused) audio.play().catch((e) => { status.textContent = 'Could not play: ' + e.message; }); else audio.pause(); });
    audio.addEventListener('play', () => { play.textContent = 'Pause'; });
    audio.addEventListener('pause', () => { play.textContent = audio.ended ? 'Play again' : 'Play'; });
    audio.addEventListener('ended', () => { play.textContent = 'Play again'; });
    audio.addEventListener('timeupdate', paint); audio.addEventListener('loadedmetadata', paint);
    seek.addEventListener('input', () => { seeking = true; const d = audio.duration || r.seconds || 0; time.textContent = fmt(seek.value / 1000 * d) + ' / ' + fmt(d); });
    seek.addEventListener('change', () => { const d = audio.duration || r.seconds || 0; audio.currentTime = seek.value / 1000 * d; seeking = false; });
    status.textContent = r.title;
    status.className = 'disc-title';
    m.body.append(h('div', { class: 'disc-row' }, play, seek, time), volumeRow((v) => { audio.volume = v; }));
    audio.play().catch(() => { /* needs a click: the button is there */ });
  }

  // ---- goat horn: pick a call from the dropdown, press Play ---------------------------
  let lastHorn = null;
  async function hornPlayer() {
    const m = openModal({ title: 'Goat horn', className: 'disc-modal' });
    const status = h('div', { class: 'muted' }, 'Looking for the sounds…');
    m.body.append(status);
    const r = await window.api.hornInfo();
    if (r.error || !r.ok) { status.textContent = r.error || 'Could not find the goat horn sounds.'; return; }
    let cur = r.horns.some((x) => x.id === lastHorn) ? lastHorn : r.horns[0].id;
    let audio = null, token = 0, closed = false;
    const play = h('button', { class: 'btn primary horn-play', type: 'button' }, 'Play');
    const stop = () => {
      token++;
      if (audio) { audio.pause(); URL.revokeObjectURL(audio.src); audio = null; }
      play.textContent = 'Play';
    };
    const start = async () => {
      stop();
      const my = token;
      try {
        const resp = await fetch(r.horns.find((x) => x.id === cur).url);
        if (!resp.ok) throw new Error('could not read the audio file');
        const blob = await resp.blob();
        if (my !== token || closed) return;
        audio = new Audio(URL.createObjectURL(blob));
        audio.volume = savedVolume();
        audio.addEventListener('ended', () => { play.textContent = 'Play'; });
        await audio.play();
        play.textContent = 'Stop';
      } catch (e) { if (my === token) { status.textContent = 'Could not play: ' + e.message; } }
    };
    play.addEventListener('click', () => { if (audio && !audio.paused) stop(); else start(); });
    const pickSel = U.select({ value: cur, options: r.horns.map((x) => ({ value: x.id, label: x.name })), onChange: (v) => { cur = v; lastHorn = v; stop(); } });
    const closeBase = m.close; m.close = () => { closed = true; stop(); closeBase(); };
    status.textContent = '';
    m.body.replaceChildren(h('div', { class: 'disc-row horn-row' }, pickSel, play), volumeRow((v) => { if (audio) audio.volume = v; }), status);
  }

  // ---- paintings: every variant as a thumbnail, the chosen one large ------------------
  let lastPainting = null;
  const paintingImg = (p, px) => h('img', { src: url('pt_' + p.id + '.png'), alt: p.title, draggable: 'false', class: 'pt-img', style: { width: p.w * px + 'px', height: p.h * px + 'px' } });
  const currentPainting = (d) => d.paintings.find((p) => p.id === lastPainting) || d.paintings.find((p) => p.w === 2 && p.h === 2) || d.paintings[0];
  async function paintingGallery() {
    const d = await loadData();
    if (!d || !d.paintings || !d.paintings.length) { U.toast('The painting pictures are not installed yet. Import your Minecraft jar again from the ⋯ menu.', null, 7000); return; }
    const m = openModal({ title: 'Paintings', wide: true, className: 'pt-modal' });
    const big = h('div', { class: 'pt-stage' }), name = h('div', { class: 'pt-title' }), who = h('div', { class: 'muted' }), size = h('div', { class: 'muted' });
    const thumbs = new Map();
    const show = (p) => {
      lastPainting = p.id;
      big.replaceChildren(paintingImg(p, Math.floor(320 / Math.max(p.w, p.h))));
      name.textContent = p.title; who.textContent = p.author; size.textContent = p.w + ' x ' + p.h + ' blocks';
      thumbs.forEach((el, id) => el.classList.toggle('on', id === p.id));
    };
    const grid = h('div', { class: 'pt-grid' }, d.paintings.map((p) => {
      const el = h('button', { class: 'pt-thumb', type: 'button', title: p.title, onclick: () => show(p) }, paintingImg(p, 26));
      thumbs.set(p.id, el);
      return el;
    }));
    const closeBase = m.close; m.close = () => { closeBase(); if (A.repaintMini) A.repaintMini(); };
    m.body.append(h('div', { class: 'pt-wrap' }, h('div', { class: 'pt-left' }, big, name, who, size), grid),
      h('div', { class: 'muted ap-note' }, d.paintings.length + ' paintings · click one to see it large'));
    show(currentPainting(d));
  }

  // ---- small previews inside the Random item card ---------------------------------
  // One shared canvas, moved from card to card, so no pile of 3D contexts builds up. Click it to open the full window.
  let mini = null;
  function miniCanvas() {
    if (mini) return mini;
    const canvas = h('canvas', { class: 'mini-canvas', width: 220, height: 220 });
    const v = makeView(canvas, { cy: 16, dist: 68, yaw: 0.6, preserve: true });
    mini = { canvas, view: v, token: 0 };
    return mini;
  }
  async function paintMini(it, d) {
    const mc = miniCanvas(), v = mc.view, my = ++mc.token, id = it.id;
    if (!v) return false;
    const done = () => { if (my === mc.token) mc.painted = id; return true; };
    if (mc.painted === id) return true;
    let pat = d.patterns.find((p) => p.item === id);
    if (pat || (id === 'netherite_upgrade_smithing_template' && d.armors.length)) {
      const opts = pat ? { pattern: pat.id } : { armor: 'netherite', noTrim: true };
      const st = armorState(d, opts);
      Object.assign(v, { cy: 16, dist: 68, yaw: 0.6, pitch: 0.18 });
      const [o, l] = await Promise.all([composeLayer('o', st), composeLayer('l', st)]);
      if (my !== mc.token) return false;
      v.set(buildMeshes(st.pieces, o.width, o.height), { o, l });
      return done();
    }
    const sh = (d.sherds || []).find((x) => x.item === id);
    if (sh) {
      Object.assign(v, { cy: 10, dist: 52, yaw: 0.7, pitch: 0.2 });
      const [base, side] = await Promise.all([img('ar_pot_base.png'), img('ar_pot_' + sh.id + '.png')]);
      if (my !== mc.token) return false;
      const g = potGeometry(); v.setParts([[g.A, copyToCanvas(base)], [g.B, copyToCanvas(side, 16, 16)]]);
      return done();
    }
    const bp = (d.banners || []).find((x) => x.item === id);
    if (bp) {
      Object.assign(v, { cy: 22, dist: 118, yaw: 0.3, pitch: 0.2 });
      const color = lastBan.color, pattern = bp.id;
      const pc = lastBan.pcolor === color ? (color === 'black' ? 'white' : 'black') : lastBan.pcolor;
      const [base, mask] = await Promise.all([img('ar_ban_base.png'), img('ar_ban_' + (d.banners.some((x) => x.id === pattern) ? pattern : d.banners[0].id) + '.png')]);
      if (my !== mc.token) return false;
      const c = tintMask(base, dyeRgb(color), 42, 41); c.getContext('2d').drawImage(tintMask(mask, dyeRgb(pc), 64, 64), 0, 0);
      v.setParts([[bannerGeometry(), c]]);
      return done();
    }
    return false;
  }
  // After the full window closes, redraw the small picture with the armor / colour just chosen there.
  let miniCur = null;
  A.repaintMini = async () => {
    if (!miniCur || !miniCur.box.isConnected || !data) return;
    if (miniCur.it.id === 'painting') { fillPainting(miniCur.box, data); return; }
    const mc = miniCanvas(); if (!mc.view) return;
    mc.painted = null;
    if (await paintMini(miniCur.it, data).catch(() => false)) mc.view.draw();
  };
  function fillPainting(box, d) {
    if (!d || !d.paintings || !d.paintings.length) { box.remove(); return; }
    const p = currentPainting(d);
    box.replaceChildren(paintingImg(p, Math.floor(160 / Math.max(p.w, p.h))), h('div', { class: 'muted mini-hint' }, 'Click to see all paintings'));
  }
  // Returns an element to put in the card (or null when this item has no preview). Clicking it opens the full window.
  A.miniPreview = (it) => {
    const id = it.id;
    const listen = (onclick, sub) => h('button', { class: 'mini-prev mini-disc', type: 'button', title: 'Click to listen', onclick }, h('div', null, 'Click to listen'), h('div', { class: 'muted' }, sub));
    if (/^music_disc_/.test(id)) return listen(() => discPlayer(it), 'plays the whole track');
    if (id === 'goat_horn') return listen(() => hornPlayer(), 'all the horn calls');
    if (id === 'painting') {
      const box = h('button', { class: 'mini-prev', type: 'button', title: 'Click to see all paintings', onclick: () => paintingGallery() }, h('div', { class: 'muted' }, 'Loading preview…'));
      miniCur = { it, box };
      loadData().then((d) => fillPainting(box, d));
      return box;
    }
    if (!(/smithing_template$/.test(id) || /_pottery_sherd$/.test(id) || /_banner_pattern$/.test(id))) return null;
    const box = h('button', { class: 'mini-prev', type: 'button', title: 'Click to open the full preview' });
    miniCur = { it, box };
    box.append(h('div', { class: 'muted' }, 'Loading preview…'));
    loadData().then(async (d) => {
      if (!d) { box.replaceChildren(h('div', { class: 'muted' }, 'Install the game look to see previews')); return; }
      const ok = await paintMini(it, d).catch(() => false);
      if (!box.isConnected && !ok) return;
      if (ok) { box.replaceChildren(miniCanvas().canvas, h('div', { class: 'muted mini-hint' }, 'Click to enlarge')); miniCanvas().view.draw(); } else box.remove();
    });
    box.addEventListener('click', async () => {
      const d = await loadData(); if (!d) return;
      const e = (await A.previewEntries(it))[0]; if (e) e.onClick();
    });
    return box;
  };

  // ---- hooks used by the item right-click menu ---------------------------------------
  // Returns extra menu entries for an item (or []).
  A.previewEntries = async (it) => {
    const id = it.id, out = [];
    const d = await loadData();
    if (/^music_disc_/.test(id)) out.push({ label: 'Listen to this disc…', onClick: () => discPlayer(it) });
    if (id === 'goat_horn') out.push({ label: 'Listen to the goat horn…', onClick: () => hornPlayer() });
    if (id === 'painting') out.push({ label: 'See the paintings…', onClick: () => paintingGallery() });
    if (d) {
      const pat = d.patterns.find((p) => p.item === id);
      if (pat) out.push({ label: 'Preview this armor trim…', onClick: () => armorPreview({ pattern: pat.id }) });
      const sh = (d.sherds || []).find((x) => x.item === id);
      if (sh) out.push({ label: 'Preview this sherd\u2026', onClick: () => potPreview({ sherd: sh.id }) });
      const bp = (d.banners || []).find((x) => x.item === id);
      if (bp) out.push({ label: 'Preview this banner pattern\u2026', onClick: () => bannerPreview({ pattern: bp.id }) });

      if (id === 'netherite_upgrade_smithing_template' && d.armors.length) out.push({ label: 'Preview netherite armor…', onClick: () => armorPreview({ armor: 'netherite', noTrim: true }) });
    }
    return out;
  };
  A.armorPreview = armorPreview;
  A.potPreview = potPreview;
  A.bannerPreview = bannerPreview;
  A.discPlayer = discPlayer;
  A.hornPlayer = hornPlayer;
  A.paintingGallery = paintingGallery;
})();
