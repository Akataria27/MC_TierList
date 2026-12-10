// App shell: top bar, category tabs, columns, autosave, image export.
(function () {
  'use strict';
  const { h, toast, popMenu, debounce, confirmDialog, promptDialog } = U;
  const A = App.actions;

  let store = null;
  let lists = { active: 'main', lists: [{ id: 'main', name: 'My list' }] }; // the saved tier lists and which one is open
  let tabDrag = null; // id of the category tab being dragged
  let saveState = 'saved'; // saved | saving | error
  let saveError = '';

  // ---- autosave ---------------------------------------------------------
  const doSave = async () => {
    saveState = 'saving';
    paintSaveStatus();
    try {
      const r = await window.api.saveProgress(store.state, lists.active);
      saveState = r && r.ok ? 'saved' : 'error';
      saveError = r && r.error ? r.error : '';
    } catch (e) {
      saveState = 'error';
      saveError = String(e);
    }
    paintSaveStatus();
  };
  const scheduleSave = debounce(doSave, 500);

  function paintSaveStatus() {
    const el = document.getElementById('save-status');
    if (!el) return;
    el.className = 'save-status ' + saveState;
    el.textContent = saveState === 'saved' ? 'Saved' : saveState === 'saving' ? 'Saving…' : 'Save failed';
    el.title = saveError;
  }

  // ---- tier lists -------------------------------------------------------
  // A list that has never been saved starts with one empty category, so there is somewhere to drop items.
  function openProgress(progress) {
    store.load(progress);
    if (!progress) { store.createCategory({ title: 'Favourites' }); store.clearHistory(); }
  }
  const listName = () => (lists.lists.find((l) => l.id === lists.active) || lists.lists[0]).name;

  // Saves the open list, then runs one of the list actions and shows whatever list it opened.
  let switching = false;
  async function changeList(action) {
    if (switching) return false;
    switching = true;
    try {
      scheduleSave.flush();
      await doSave();
      if (saveState === 'error') { toast('Your list could not be saved, so nothing was changed. ' + saveError, null, 8000); return false; }
      const r = await action();
      if (!r || r.error) { toast((r && r.error) || 'That did not work.', null, 7000); return false; }
      App.sel.clear();
      lists = r.lists;
      if (r.library) store.setLibrary(r.library); // each list has its own Minecraft version's items
      openProgress(r.progress);
      store.emit('view'); // redraws, and saves a brand new list
      if (r.recovered) toast('That list’s file was unreadable, so its newest backup was loaded.', null, 9000);
      return true;
    } finally { switching = false; }
  }

  // New tier list: a name and the Minecraft version its items come from. A version that is already in the app is
  // used straight away; a new one is imported from its jar into the new list.
  async function newList() {
    const pick = await A.pickVersion();
    if (!pick) return;
    if (pick.lib !== undefined) { await changeList(() => window.api.listAdd(pick.name, null, pick.lib)); return; }
    if (await changeList(() => window.api.listAdd(pick.name, null, null))) A.openImport({ file: pick.file, forNew: true });
  }
  // For other parts of the app (share codes): make a list and open it. Resolves to true when it worked.
  A.addList = (name, state, lib) => changeList(() => window.api.listAdd(name, state, lib || null));
  A.setLists = (l) => { if (l) { lists = l; render('view'); } };
  A.currentListName = () => listName();
  async function renameList() {
    const id = lists.active;
    const name = await promptDialog({ title: 'Rename tier list', label: 'Name', value: listName() });
    if (!name) return;
    const r = await window.api.listRename(id, name);
    if (r.error) { toast(r.error, null, 7000); return; }
    lists = r.lists;
    render('view');
  }
  async function saveListToFile() {
    const res = await window.api.exportProgress(store.state, listName());
    if (res && res.ok) toast('Saved to ' + res.path);
  }
  async function loadListFromFile() {
    const res = await window.api.importProgress();
    if (!res || res.canceled) return;
    if (res.error) { toast(res.error, null, 7000); return; }
    let state;
    try { state = Share.sanitize(res.state); } catch (e) { toast(e.message, null, 7000); return; }
    if (await changeList(() => window.api.listAdd(res.name, state, store.library.key))) toast('Loaded as a new tier list on ' + (store.library.version ? 'Minecraft ' + store.library.version : 'no Minecraft version yet') + '. Your other lists are unchanged.');
  }
  async function deleteList() {
    const id = lists.active;
    const ok = await confirmDialog({ title: 'Delete “' + listName() + '”?', message: 'This tier list and everything ranked in it is removed. Your other lists stay. A copy is kept in the data folder under backups.', confirmLabel: 'Delete', danger: true });
    if (ok) changeList(() => window.api.listRemove(id));
  }
  function listMenu(e) {
    const r = e.currentTarget.getBoundingClientRect();
    popMenu(r.left, r.bottom + 4, [
      { header: true, label: 'Tier lists' },
      ...lists.lists.map((l) => ({ label: (l.id === lists.active ? '✓ ' : '') + l.name + (l.lib ? '  ·  ' + l.lib : '  ·  no items yet'), onClick: () => { if (l.id !== lists.active) changeList(() => window.api.listSelect(l.id)); } })),
      '-',
      { label: 'New tier list…', onClick: newList },
      { label: 'Rename…', onClick: renameList },
      { label: 'Duplicate', onClick: () => changeList(() => window.api.listAdd(listName() + ' copy', store.state, store.library.key)) },
      '-',
      { label: 'Save to file…', onClick: saveListToFile },
      { label: 'Load from file…', onClick: loadListFromFile },
      '-',
      { label: 'Delete this list…', danger: true, disabled: lists.lists.length < 2, onClick: deleteList },
    ]);
  }
  async function removeAllItems() {
    const n = store.removableCount();
    if (!n) { toast('There are no items to remove (categories marked Done are left alone).'); return; }
    const ok = await confirmDialog({ title: 'Remove all items?', message: (n === 1 ? '1 item goes' : 'All ' + n.toLocaleString() + ' items go') + ' back to Unrated. Your categories and tier names stay. Categories marked Done are skipped. You can undo this.', confirmLabel: 'Remove all', danger: true });
    if (!ok) return;
    App.sel.clear();
    store.removeAll();
  }

  // ---- image export -----------------------------------------------------
  // Saved pictures follow the look of the app: the game's dirt background, item frames and font when they are installed,
  // and a plain dark style otherwise.
  const loadPic = (url) => new Promise((resolve) => { const im = new Image(); im.onload = () => resolve(im); im.onerror = () => resolve(null); im.src = url; });
  async function loadImgs(nodes) {
    const ids = new Set();
    nodes.forEach((n) => store.allKeys(n).forEach((k) => ids.add(k.slice(2))));
    const imgs = new Map();
    await Promise.all([...ids].map(async (id) => {
      const it = store.item(id);
      const im = it && await loadPic(Tiers.imgUrl(it));
      if (im) imgs.set(id, im);
    }));
    const b = document.body.classList, t = Date.now();
    imgs.look = {
      mc: b.contains('mc-font'),
      world: b.contains('mc-world') && !!window.World && await window.World.load(),
      bg: b.contains('mc-bg') ? await loadPic('app://local/ui/bg.png?v=' + t) : null,
      frame: b.contains('mc-frame') ? await loadPic('app://local/ui/frame.png?v=' + t) : null,
    };
    return imgs;
  }
  // ---- whole-list picture: ONE merged table (tiers with the same name combined across all categories) -----------------
  // Item frames here are always plain (no category colour), so it reads as one big list.
  const PIC = { width: 1400, labelW: 120, cell: 58, frame: 52, icon: 36, backdrop: 'dirt', panel: 'rgba(0,0,0,0.5)', rowBg: 'rgba(0,0,0,0.38)', label: 'side', slot: 'game', text: '#ffffff', sub: '#a8a8b0', rainbow: true, headH: 90, divider: 'rgba(255,255,255,0.3)' };

  function mergedTiers(nodes) {
    const tiers = [], byLabel = new Map();
    for (const n of nodes) for (const r of n.rows) {
      const k = r.label.trim().toLowerCase();
      if (!byLabel.has(k)) { const t = { label: r.label, color: r.color, ids: [] }; byLabel.set(k, t); tiers.push(t); }
      r.entries.forEach((e) => byLabel.get(k).ids.push(e.slice(2)));
    }
    return tiers.filter((t) => t.ids.length);
  }
  function drawSlot(ctx, look, st, x, y) {
    const F = st.frame;
    ctx.imageSmoothingEnabled = false;
    if (st.slot === 'inventory') {
      ctx.fillStyle = '#8b8b8b'; ctx.fillRect(x, y, F, F);
      ctx.fillStyle = '#373737'; ctx.fillRect(x, y, F, 3); ctx.fillRect(x, y, 3, F);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 3, y + F - 3, F - 3, 3); ctx.fillRect(x + F - 3, y + 3, 3, F - 3);
    } else if (look.frame) ctx.drawImage(look.frame, x, y, F, F);
    else { ctx.fillStyle = '#2d3037'; ctx.fillRect(x, y, F, F); ctx.strokeStyle = '#4a4e57'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, F - 2, F - 2); }
  }
  // Splits a tier name into lines no wider than maxW (between words; a single long word is cut).
  function wrapLabel(ctx, label, maxW) {
    const lines = [];
    let line = '';
    for (const word of String(label).trim().split(/\s+/)) {
      const joined = line ? line + ' ' + word : word;
      if (ctx.measureText(joined).width <= maxW) { line = joined; continue; }
      if (line) lines.push(line);
      line = '';
      for (const ch of word) {
        if (line && ctx.measureText(line + ch).width > maxW) { lines.push(line); line = ''; }
        line += ch;
      }
    }
    if (line) lines.push(line);
    return lines;
  }
  // The biggest text size at which every word of the name fits whole, in at most the room the row has.
  function fitLabel(ctx, label, maxW, maxH, mc) {
    let size, lines;
    for (size of [38, 28, 22, 18]) {
      ctx.font = mc ? size + 'px MC' : '700 ' + Math.round(size * 0.84) + 'px -apple-system, system-ui, sans-serif';
      lines = wrapLabel(ctx, label, maxW);
      const whole = String(label).trim().split(/\s+/).every((w) => ctx.measureText(w).width <= maxW);
      if (whole && lines.length * size <= maxH) break;
    }
    return { size, lines };
  }
  // nodes = the categories to merge into the picture; title = heading; file = suggested file name.
  async function exportList(nodes, title, file) {
    const st = PIC;
    if (!nodes.length) { toast('Nothing is ranked yet, so there is no list to save.'); return; }
    const tiers = mergedTiers(nodes);
    const imgs = await loadImgs(nodes), look = imgs.look;
    const M = 26, PAD = 8, HEAD = st.headH || 76, BAR = 40;
    const bar = st.label === 'bar';
    const gridW = st.width - (bar ? 0 : st.labelW) - PAD * 2;
    const perLine = Math.max(1, Math.floor(gridW / st.cell));
    const rowH = tiers.map((t) => Math.max(bar ? 0 : 76, Math.ceil(t.ids.length / perLine) * st.cell + PAD * 2) + (bar ? BAR : 0));
    const W = st.width + M * 2, H = HEAD + rowH.reduce((a, b) => a + b, 0) + 6 + M * 2;
    const k = Math.min(1, 16000 / W, 16000 / H, Math.sqrt(2.0e8 / (W * H)));
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(W * k); canvas.height = Math.floor(H * k);
    const ctx = canvas.getContext('2d');
    ctx.scale(k, k);
    // backdrop
    ctx.fillStyle = st.bgColor || '#0f1013'; ctx.fillRect(0, 0, W, H);
    if (look.world && window.World.drawContinuous(ctx, W, H)) {
      // the continuous world with its darkness gradient (grass/dirt, stone, deepslate, sculk, top to bottom) is the whole backdrop
    } else if (st.backdrop === 'dirt' && look.bg) {
      ctx.imageSmoothingEnabled = false;
      for (let y = 0; y < H; y += 64) for (let x = 0; x < W; x += 64) ctx.drawImage(look.bg, x, y, 64, 64);
      ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(0, 0, W, H);
    }
    const x0 = M, y0 = M, shadow = look.mc && !st.noShadow;
    const text = (t, x, y, maxW, color) => { if (shadow) { ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillText(t, x + 2, y + 2, maxW); } ctx.fillStyle = color; ctx.fillText(t, x, y, maxW); };
    // panel
    ctx.fillStyle = st.panel; ctx.fillRect(x0, y0, st.width, H - M * 2);
    if (st.bevel) {
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x0, y0, st.width, 3); ctx.fillRect(x0, y0, 3, H - M * 2);
      ctx.fillStyle = '#555555'; ctx.fillRect(x0, y0 + H - M * 2 - 3, st.width, 3); ctx.fillRect(x0 + st.width - 3, y0, 3, H - M * 2);
    } else { ctx.strokeStyle = st.divider ? st.divider : 'rgba(0,0,0,0.9)'; ctx.lineWidth = 2; ctx.strokeRect(x0 + 1, y0 + 1, st.width - 2, H - M * 2 - 2); }
    // header
    const total = tiers.reduce((a, t) => a + t.ids.length, 0);
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.font = look.mc ? (st.headH ? '48px MC' : '38px MC') : '700 32px -apple-system, system-ui, sans-serif';
    text(title, x0 + 20, y0 + HEAD / 2 - (st.rainbow ? 6 : 0), st.width - 420, st.text);
    ctx.textAlign = 'right';
    ctx.font = look.mc ? '24px MC' : '17px -apple-system, system-ui, sans-serif';
    text(total.toLocaleString() + ' items' + (store.library.version ? ' · Minecraft ' + store.library.version : ''), x0 + st.width - 20, y0 + HEAD / 2 + 2 - (st.rainbow ? 6 : 0), 380, st.sub);
    ctx.textAlign = 'left';
    if (st.rainbow) { const w = st.width / tiers.length; tiers.forEach((t, i) => { ctx.fillStyle = t.color; ctx.fillRect(x0 + i * w, y0 + HEAD - 12, Math.ceil(w), 12); }); }
    // tiers
    let y = y0 + HEAD;
    tiers.forEach((t, ri) => {
      const rh = rowH[ri], lc = U.contrastText(t.color);
      const gx = x0 + (bar ? 0 : st.labelW), gy = y + (bar ? BAR : 0);
      ctx.fillStyle = st.rowBg; ctx.fillRect(x0 + 2, y, st.width - 4, rh);
      if (bar) {
        ctx.fillStyle = t.color; ctx.fillRect(x0 + 2, y, st.width - 4, BAR);
        ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(x0 + 2, y, st.width - 4, 3);
        ctx.font = look.mc ? '30px MC' : '700 24px -apple-system, system-ui, sans-serif';
        if (look.mc && lc === '#ffffff') text(t.label, x0 + 18, y + BAR / 2, 600, lc); else { ctx.fillStyle = lc; ctx.fillText(t.label, x0 + 18, y + BAR / 2, 600); }
      } else {
        ctx.fillStyle = t.color; ctx.fillRect(x0 + 2, y, st.labelW - 2, rh);
        ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fillRect(x0 + 2, y, st.labelW - 2, 3);
        ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x0 + 2, y + rh - 3, st.labelW - 2, 3);
        ctx.textAlign = 'center';
        const fit = fitLabel(ctx, t.label, st.labelW - 16, rh - 8, look.mc);
        fit.lines.forEach((line, li) => {
          const ly = y + rh / 2 + (li - (fit.lines.length - 1) / 2) * fit.size;
          if (look.mc && lc === '#ffffff' && !st.noShadow) text(line, x0 + st.labelW / 2, ly, st.labelW - 16, lc); else { ctx.fillStyle = lc; ctx.fillText(line, x0 + st.labelW / 2, ly, st.labelW - 16); }
        });
        ctx.textAlign = 'left';
      }
      ctx.fillStyle = st.divider || 'rgba(0,0,0,0.6)'; ctx.fillRect(x0 + 2, y + rh - 2, st.width - 4, 2);
      t.ids.forEach((id, i) => {
        const x = gx + PAD + (i % perLine) * st.cell, yy = gy + PAD + Math.floor(i / perLine) * st.cell;
        drawSlot(ctx, look, st, x, yy);
        const im = imgs.get(id);
        if (im) { ctx.imageSmoothingEnabled = im.naturalWidth > 32; ctx.drawImage(im, x + (st.frame - st.icon) / 2, yy + (st.frame - st.icon) / 2, st.icon, st.icon); }
      });
      y += rh;
    });
    const r = await window.api.saveImage(canvas.toDataURL('image/png'), file);
    if (r && r.ok) toast('Saved image to ' + r.path);
  }
  A.exportWholeList = () => exportList(store.categories().filter((n) => n.rows.some((r) => r.entries.length)), 'MC Tier List', 'mc-tier-list.png');
  // One category, same look (its own tiers, no merging).
  A.exportImage = (nodeId) => {
    const node = store.node(nodeId || (store.visible()[0] || {}).id);
    if (!node) return;
    const safe = node.title.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'tier-list';
    return exportList([node], node.title, safe + '.png');
  };

  // ---- rendering --------------------------------------------------------
  function topbar() {
    const s = store;
    const total = s.activeItems().length, unrated = s.unratedItems().length;
    return h('header', { class: 'topbar' },
      h('img', { class: 'brand-logo', src: 'img/logo-40.png', srcset: 'img/logo-40.png 1x, img/logo-80.png 2x, img/logo-120.png 3x', alt: 'MC Tier List', draggable: 'false' }),
      h('button', { class: 'btn list-btn', title: 'Switch, create, save or load tier lists', onclick: (e) => listMenu(e) }, listName() + ' ▾'),
      h('span', { class: 'muted stat', title: 'Items placed in a category' }, (total - unrated).toLocaleString() + ' / ' + total.toLocaleString() + ' sorted'),
      h('span', { class: 'spacer' }),
      h('span', { id: 'save-status', class: 'save-status ' + saveState, title: saveError }, saveState === 'saved' ? 'Saved' : saveState === 'saving' ? 'Saving…' : 'Save failed'),
      h('button', { class: 'btn primary', title: 'Shows one random unsorted item at a time to sort with the keyboard (R)', onclick: () => A.sortCard() }, 'Random item'),
      h('button', { class: 'btn', title: 'See the whole tier list (or the open categories) full screen (F11)', onclick: () => A.fullView() }, 'Full screen'),
      h('button', { class: 'btn', title: 'Share your progress as a code or a picture, or load a friend’s', onclick: () => A.openShare() }, 'Share'),
      h('button', { class: 'btn small', title: 'Undo (Ctrl/Cmd+Z)', disabled: !s.undoStack.length, onclick: () => s.undo() }, 'Undo'),
      h('button', { class: 'btn small', title: 'Redo (Shift+Ctrl/Cmd+Z)', disabled: !s.redoStack.length, onclick: () => s.redo() }, 'Redo'),
      h('button', { class: 'icon-btn', title: 'Menu', onclick: (e) => appMenu(e) }, '⋯'));
  }

  function tabsRow() {
    const s = store, row = h('nav', { class: 'tabs' });
    const cats = s.categories();
    cats.forEach((n) => {
      const todo = s.state.todo, on = todo ? n.tray.length > 0 : (s.state.showAll || s.state.shown.includes(n.id));
      const iconId = s.iconFor(n), it = iconId && s.item(iconId);
      const t = h('button', {
        class: 'mctab' + (on ? ' on' : '') + (n.done ? ' done' : ''), style: { '--c': n.color }, dataset: { cat: n.id },
        title: n.title + (n.done ? ' (done)' : '') + ' · ' + s.countItems(n.id) + ' items' + (n.tray.length ? ', ' + n.tray.length + ' not ranked' : '') + '\nClick to ' + (on ? 'hide' : 'show') + ' · right-click for options · drag to reorder · drop items here',
        onclick: () => { if (s.state.todo) s.showOnly(n.id); else s.toggleShown(n.id); },
      }, h('span', { class: 'mctab-bar' }), it ? Tiers.spriteImg(it, 'mctab-icon') : h('span', { class: 'mctab-icon mctab-q' }, '?'),
        n.done ? h('span', { class: 'mctab-done', title: 'Done' }, '✓') : null,
        null);
      t.draggable = true;
      t.addEventListener('dragstart', (e) => { tabDrag = n.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('application/x-mctab', n.id); requestAnimationFrame(() => t.classList.add('tab-dragging')); });
      t.addEventListener('dragend', () => { tabDrag = null; document.querySelectorAll('.tab-ins-before, .tab-ins-after, .tab-dragging').forEach((el) => el.classList.remove('tab-ins-before', 'tab-ins-after', 'tab-dragging')); });
      t.addEventListener('dragover', (e) => {
        if (!tabDrag || tabDrag === n.id) return;
        e.preventDefault(); e.dataTransfer.dropEffect = 'move';
        const r = t.getBoundingClientRect(), after = e.clientX > r.left + r.width / 2;
        document.querySelectorAll('.tab-ins-before, .tab-ins-after').forEach((el) => el.classList.remove('tab-ins-before', 'tab-ins-after'));
        t.classList.add(after ? 'tab-ins-after' : 'tab-ins-before');
      });
      t.addEventListener('dragleave', (e) => { if (!t.contains(e.relatedTarget)) t.classList.remove('tab-ins-before', 'tab-ins-after'); });
      t.addEventListener('drop', (e) => {
        if (!tabDrag) return;
        e.preventDefault();
        const r = t.getBoundingClientRect(), after = e.clientX > r.left + r.width / 2, order = s.state.order;
        const from = order.indexOf(tabDrag); let to = order.indexOf(n.id) + (after ? 1 : 0); if (from < to) to--;
        const id = tabDrag; tabDrag = null;
        s.moveCategory(id, to);
      });
      t.addEventListener('contextmenu', (e) => { e.preventDefault(); A.catMenu(e, n.id); });
      Tiers.wireTarget(t, n.id);
      row.append(t);
    });
    row.append(h('button', { class: 'btn small add-cat', title: 'New category', onclick: () => A.newCategory([], null) }, '+ Category'));
    row.append(h('span', { class: 'spacer' }));
    const all = s.state.showAll;
    const todoN = s.categories().filter((n) => n.tray.length).length, td = s.state.todo;
    row.append(h('button', { class: 'btn small' + (td ? ' primary' : ''), title: 'Show only the categories that still have unranked items in their tray', onclick: () => s.setTodo(!td) }, (td ? '✓ ' : '') + 'Needs sorting (' + todoN + ')'));
    const mg = s.state.merged;
    row.append(h('button', { class: 'btn small' + (mg ? ' primary' : ''), title: 'Combine the shown categories into one tier list (your categories are kept)', onclick: () => s.setMerged(!mg) }, mg ? '✓ Merged' : 'Merge'));
    row.append(h('button', { class: 'btn small' + (all ? ' primary' : ''), title: 'Show every category side by side', onclick: () => s.setShowAll(!all) }, all ? '✓ View all' : 'View all'));
    if (!all && (s.state.shown.length || s.state.todo)) row.append(h('button', { class: 'btn small', onclick: () => { s.state.shown = []; s.state.todo = false; s.emit('view'); } }, 'Hide all'));
    return row;
  }

  function appMenu(e) {
    const r = e.currentTarget.getBoundingClientRect();
    popMenu(r.right - 220, r.bottom + 4, [
      { label: 'Import items from Minecraft…', onClick: () => A.openImport() },
      { label: 'Undo last import…', onClick: () => A.undoImport() },
      { label: 'Share or load progress…', onClick: () => A.openShare() },
      '-',
      { label: 'Export progress…', onClick: async () => {
        const res = await window.api.exportProgress(store.state);
        if (res && res.ok) toast('Exported to ' + res.path);
      } },
      { label: 'Restore progress from file…', onClick: async () => {
        const res = await window.api.importProgress();
        if (!res || res.canceled) return;
        if (res.error) { toast(res.error, null, 7000); return; }
        const ok = await confirmDialog({ title: 'Replace current progress?', message: 'Everything you have ranked so far will be replaced by the contents of that file. You can undo this until you quit.', confirmLabel: 'Replace', danger: true });
        if (!ok) return;
        try {
          store.replaceState(Share.sanitize(res.state));
          toast('Progress restored.');
        } catch (e) {
          toast(e.message, null, 7000);
        }
      } },
      { label: 'Open data folder', onClick: () => window.api.openDataFolder() },
      '-',
      { label: 'Remove all items…', danger: true, onClick: removeAllItems },
      '-',
      { label: 'Exit full screen (if the window is stuck)', onClick: () => { if (A.fullViewClose) A.fullViewClose(); window.api.exitFullScreen(); } },
    ].filter(Boolean));
  }

  function render(kind) {
    const root = document.getElementById('app');
    const old = root.querySelector('.cols');
    const sx = old ? old.scrollLeft : 0, sy = old ? old.scrollTop : 0;
    let dock = document.getElementById('dock-root');
    if (!dock) { dock = h('div', { id: 'dock-root' }); }
    const main = h('main', { class: 'main' }, store.state.merged ? Tiers.renderMerged() : Tiers.renderColumns());
    root.replaceChildren(topbar(), tabsRow(), main, dock);
    main.firstChild.scrollLeft = sx; main.firstChild.scrollTop = sy;
    if (kind !== 'view') A.renderDock();
  }

  // ---- rate the selected tiles with a tier letter or number -------------
  // Each item goes to the tier with that letter (or in that position, 1 = top) in ITS OWN category. With one tile selected from a
  // tray, the next tray tile is selected afterwards so you can keep pressing letters.
  function rateSelection(letter) {
    const ids = [...App.sel];
    let moved = 0, nohome = 0, noRow = 0, nextFrom = null;
    if (ids.length === 1) { const hn = store.homeOf(ids[0]); const n = hn && store.node(hn); if (n && n.tray.includes('i:' + ids[0])) nextFrom = n.id; }
    for (const id of ids) {
      const home = store.homeOf(id), n = home && store.node(home);
      if (!n) { nohome++; continue; }
      if (n.done) continue;
      const row = /^[1-9]$/.test(letter) ? n.rows[Number(letter) - 1] : Store.tierKeys(n.rows).get(letter);
      if (!row) { noRow++; continue; }
      if (store.placeItems(n.id, [id], row.id, Infinity)) moved++;
    }
    if (!moved && !nohome && !noRow) return false;
    App.sel.clear();
    if (moved && nextFrom) { const n = store.node(nextFrom); if (n && n.tray.length) { App.sel.add(n.tray[0].slice(2)); } }
    Tiers.paintSel();
    if (App.sel.size) { const el = document.querySelector('[data-item="' + [...App.sel][0] + '"]'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' }); }
    if (nohome) toast(nohome + ' selected item' + (nohome === 1 ? ' is' : 's are') + ' not in a category yet: drag ' + (nohome === 1 ? 'it' : 'them') + ' onto a tab first.');
    else if (noRow && !moved) toast(/^[1-9]$/.test(letter) ? 'That category has no tier number ' + letter + '.' : 'No tier for “' + letter.toUpperCase() + '” in that category.');
    return true;
  }

  // ---- keyboard ---------------------------------------------------------
  document.addEventListener('keydown', (e) => {
    if (A.sortCardOpen && A.sortCardOpen()) return;
    const tag = (e.target && e.target.tagName) || '';
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    const mod = e.metaKey || e.ctrlKey;
    if (!mod && !e.altKey && !typing && App.sel.size && /^[a-z1-9]$/i.test(e.key) && e.key.toLowerCase() !== 'r' && !document.querySelector('.backdrop')) {
      if (rateSelection(e.key.toLowerCase())) { e.preventDefault(); return; }
    }
    if (mod && e.key.toLowerCase() === 'z' && !typing) {
      e.preventDefault();
      if (e.shiftKey) store.redo(); else store.undo();
    } else if (mod && e.key.toLowerCase() === 'a' && !typing) {
      e.preventDefault();
      document.querySelectorAll('.dock-tile').forEach((t) => App.sel.add(t.dataset.item));
      Tiers.paintSel();
    } else if (!mod && !typing && e.key.toLowerCase() === 'r' && !document.querySelector('.backdrop')) {
      e.preventDefault();
      A.sortCard();
    } else if (e.key === 'Escape' && !document.querySelector('.backdrop')) {
      Tiers.clearSel();
    }
  });

  window.addEventListener('beforeunload', () => {
    if (store && saveState !== 'saved') window.api.saveProgress(store.state, lists.active);
  });

  // ---- boot -------------------------------------------------------------
  async function boot() {
    const looked = U.loadLook();
    const data = await window.api.load();
    store = new Store(data.library);
    App.store = store;
    lists = data.lists;
    openProgress(data.progress);
    store.on((kind) => {
      render(kind);
      if (kind === 'change' || kind === 'view') scheduleSave();
    });
    render();
    looked.then(() => U.ensureLook(data.library.items.length > 0)).then((r) => {
      if (r.healed) store.emit('view');
      if (r.needJar) toast('The game font, buttons and background need your Minecraft jar.', [{ label: 'Choose jar', onClick: () => A.installLook(true) }], 12000);
    }).catch((e) => console.error(e));
    if (data.recovered) toast('Your progress file was unreadable, so the newest backup was loaded.', null, 9000);
    if (data.migrated && data.migrated.migrated) toast('Each tier list now keeps its own Minecraft version' + (data.migrated.key ? ' (yours are on ' + data.migrated.key + ')' : '') + '. A backup of your lists was saved first.', null, 9000);
    if (!data.library.items.length) {
      toast('This tier list has no items yet. Import them from your own copy of Minecraft.', [{ label: 'Import', onClick: () => A.openImport() }], 6000);
    }
  }

  boot().catch((e) => {
    console.error(e);
    document.getElementById('app').textContent = 'Failed to start: ' + e;
  });
})();
