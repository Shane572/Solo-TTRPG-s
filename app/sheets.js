'use strict';
// Imported PDFs, and character sheet PDFs you fill in on the screen.
// Each PDF is stored once, in Books. What is written on a sheet belongs to the story:
//   C.sheets = [{ id, b: PDF id, n: name, page, s: writing size, v, m }], and C.sheet is the one showing ('' for the app's own).
//   v: form field id -> value.   m: marks put anywhere [{ id, p: page, k: 'text' or 'tick', x, y, s: size, v }], in page units from the top left.
const INK = [16, 36, 90];
const Sheets = {
  doc: null, id: null, fields: null, zoom: 1, tool: 'fill', sel: null, hasFields: false, at: 1, view: null, last: 0,
  all: () => C ? C.sheets ||= [] : [],
  cur: () => Sheets.all().find(s => s.id === C?.sheet),
  // One at a time, so that switching sheets quickly cannot mix them up.
  load(s) { return Sheets.queue = (Sheets.queue || Promise.resolve()).catch(() => {}).then(() => Sheets.fetch(s)); },
  async fetch(s) {
    if (Sheets.doc && Sheets.id === s.id) return;
    const L = await Books.lib(), b = await DB.get('books', s.b); if (!b) throw Error('missing');
    const doc = await openPdf(L, b), fields = await doc.getFieldObjects().catch(() => null);
    Sheets.doc?.destroy(); Sheets.doc = doc; Sheets.id = s.id; Sheets.fields = fields; Sheets.zoom = 1; Sheets.sel = null;
    Sheets.hasFields = Object.values(fields || {}).some(l => l.some(f => f.type !== 'button')); Sheets.tool = Sheets.hasFields ? 'fill' : 'text';
  },
  async show() {
    const s = Sheets.cur(); if (!s || !$('#shbox')) return;
    try { await Sheets.load(s); if (Sheets.cur() === s) await Sheets.page(); } catch (e) { console.error(e); if (Sheets.cur() === s && $('#shmsg')) $('#shmsg').textContent = 'This sheet could not be opened. If its PDF was removed from the app, add it again.'; }
  },
  // Make the PDF engine hold exactly what the story holds, also after an undo.
  sync(s) { const st = Sheets.doc.annotationStorage, have = st.getAll() || {}; for (const k in have) if (!(k in s.v)) st.remove(k); for (const k in s.v) st.setValue(k, { value: s.v[k] }); },
  // Every page, one under another. Where you were on each sheet is kept apart from the character, so Undo never undoes a scroll.
  spots: LS.get('sr:spots', {}),
  async page() {
    const s = Sheets.cur(), box = $('#shbox'); if (!s || !box || !Sheets.doc || Sheets.id !== s.id) return; Sheets.sync(s);
    if (Sheets.view?.on && Sheets.view.doc === Sheets.doc) { Sheets.view.refresh(); Sheets.marks(); return Sheets.bar(); }
    const L = await Books.lib(); if (!box.isConnected) return;
    Sheets.view = new Pages(box, Sheets.doc, { zoom: Sheets.zoom, cls: 'shpg', draw: (...a) => Sheets.draw(L, ...a), moved: (n, at) => { const turned = Sheets.at !== n; Sheets.at = n; Sheets.spots[s.id] = at; clearTimeout(Sheets.later); Sheets.later = setTimeout(() => LS.set('sr:spots', Sheets.spots), 400); if (turned) Sheets.bar(); } });
    Sheets.at = 0; $('#shmsg').textContent = Sheets.hasFields ? '' : 'This PDF has no boxes to fill in, so write straight on it: tap where the words should go.';
    await Sheets.view.start(Sheets.spots[s.id] || [s.page || 1, 0]);
  },
  async draw(L, p, el, width, task) {
    const doc = Sheets.doc, { cv, big, k, base } = Pages.canvas(p, width), layer = document.createElement('div'); layer.className = 'annotationLayer';
    await task(p.render({ canvasContext: cv.getContext('2d'), viewport: big, annotationMode: L.AnnotationMode.ENABLE_FORMS }));
    const forms = (await p.getAnnotations()).filter(a => a.subtype === 'Widget' && !a.pushButton);
    // Totals that a PDF would work out by script are locked. Scripts do not run here, so let them be typed.
    for (const a of forms) if (a.actions) a.readOnly = false;
    el.style.setProperty('--scale-factor', k); el.k = k; el.size = base;
    await new L.AnnotationLayer({ div: layer, page: p, viewport: p.getViewport({ scale: k }).clone({ dontFlip: true }) }).render({ annotations: forms, linkService: {}, annotationStorage: doc.annotationStorage, renderForms: true, fieldObjects: Sheets.fields });
    layer.oninput = layer.onchange = Sheets.keep; el.onpointerdown = () => { Sheets.was = Sheets.typing(); }; el.onclick = Sheets.tap; el.dataset.tool = Sheets.tool;
    el.replaceChildren(cv, layer); Sheets.marks(el);
  },
  keep() { const s = Sheets.cur(); if (!s) return; s.v = {}; for (const [k, o] of Object.entries(Sheets.doc.annotationStorage.getAll() || {})) if (o && 'value' in o) s.v[k] = o.value; saveSoon(); },
  bar() {
    const s = Sheets.cur(), h = $('#shbar'); if (!s || !h || !Sheets.doc) return; h.onmousedown = e => e.preventDefault(); // keeps the keyboard open
    const n = Sheets.doc.numPages, m = s.m.find(x => x.id === Sheets.sel);
    h.innerHTML = `<div class="row">${n > 1 ? `${btn(icon('prev'), 'shPg', { n: -1 }, 'sq')}<span>${Sheets.at || 1} of ${n}</span>${btn(icon('next'), 'shPg', { n: 1 }, 'sq')}` : ''}${btn(icon('minus'), 'shZoom', { n: -.25 }, 'sq')}${btn(icon('plus'), 'shZoom', { n: .25 }, 'sq')}${fullBtn()}${btn('More', 'shMore')}</div>
    <div class="row">${m ? `<span>${m.k === 'text' ? 'This writing' : 'This tick'}</span>${btn('Smaller', 'shSize', { n: -1 })}${btn('Bigger', 'shSize', { n: 1 })}${btn('Delete', 'shDel', {}, 'danger')}${btn('Done', 'shOk', {}, 'main')}` : [Sheets.hasFields && ['fill', 'Fill in the boxes'], ['text', 'Write anywhere'], ['tick', 'Tick anywhere']].filter(Boolean).map(t => btn(t[1], 'shTool', { t: t[0] }, Sheets.tool === t[0] ? 'on' : '')).join('')}</div>`;
    for (const pg of document.querySelectorAll('.shpg')) pg.dataset.tool = Sheets.tool; Bars.draw();
  },
  // ---------- writing that is not in a form box ----------
  marks(only) {
    const s = Sheets.cur(); if (!s) return; if (!only) { for (const e of document.querySelectorAll('.shpg')) if (e.firstChild) Sheets.marks(e); return; }
    const pg = only, k = pg.k; for (const e of pg.querySelectorAll('.mk')) e.remove();
    for (const m of s.m.filter(x => x.p === +pg.dataset.n)) {
      const e = document.createElement('div'); e.className = 'mk ' + m.k + (m.id === Sheets.sel ? ' sel' : ''); e.dataset.id = m.id; e.style.cssText = `left:${m.x * k}px;top:${m.y * k}px;font-size:${m.s * k}px`;
      if (m.k === 'text') e.textContent = m.v; else e.innerHTML = '<svg viewBox="0 0 10 10" role="img" aria-label="Tick"><path d="M1 1l8 8M9 1l-8 8"/></svg>';
      e.onpointerdown = Sheets.grab; pg.append(e);
    }
  },
  // Drag a mark to move it, tap it to change it.
  grab(e) {
    const el = e.currentTarget, s = Sheets.cur(), m = s?.m.find(x => x.id === el.dataset.id); if (!m || el.isContentEditable) return;
    e.preventDefault(); const x0 = e.clientX, y0 = e.clientY, { k, size } = el.closest('.shpg'); let moved = false; try { el.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    el.onpointermove = v => { const dx = v.clientX - x0, dy = v.clientY - y0; if (!moved && Math.hypot(dx, dy) < 7) return; moved = true; el.style.left = m.x * k + dx + 'px'; el.style.top = m.y * k + dy + 'px'; };
    el.onpointercancel = () => { el.onpointermove = el.onpointerup = null; Sheets.marks(); };
    el.onpointerup = v => {
      el.onpointermove = el.onpointerup = null; Sheets.last = Date.now();
      if (moved) { m.x = clamp(m.x + (v.clientX - x0) / k, 0, size.width - 4); m.y = clamp(m.y + (v.clientY - y0) / k, 0, size.height - 4); save(); return Sheets.marks(); }
      if (m.k === 'tick' && Sheets.tool === 'tick') { s.m = s.m.filter(x => x !== m); save(); return Sheets.marks(); }
      Sheets.pick(m.id);
    };
  },
  pick(id) {
    document.activeElement?.blur(); Sheets.sel = id; Sheets.marks(); Sheets.bar();
    const s = Sheets.cur(), m = s.m.find(x => x.id === id), el = $(`.mk[data-id="${id}"]`); if (!m || m.k !== 'text' || !el) return;
    el.contentEditable = 'plaintext-only'; if (!el.isContentEditable) el.contentEditable = 'true'; el.focus(); const r = getSelection(); r.selectAllChildren(el); r.collapseToEnd();
    el.oninput = () => { m.v = el.innerText.replace(/\n$/, ''); saveSoon(); };
    el.onblur = () => { el.contentEditable = 'false'; Sheets.tidy(); };
  },
  // Writing left empty is taken away again.
  tidy() { const s = Sheets.cur(); if (!s) return; const gone = s.m.filter(m => m.k === 'text' && !m.v.trim()); if (!gone.length) return; s.m = s.m.filter(m => !gone.includes(m)); for (const m of gone) { $(`.mk[data-id="${m.id}"]`)?.remove(); if (Sheets.sel === m.id) { Sheets.sel = null; Sheets.bar(); } } saveSoon(); typingSoon(); }, // the browser says nothing when what had the keyboard is removed
  // True while a box or some writing on the sheet has the keyboard.
  typing() { const e = document.activeElement; return !!e?.closest('#shbox') && (e.isContentEditable || e.matches('textarea,input:not([type=checkbox]):not([type=radio])')); },
  tap(e) {
    const s = Sheets.cur(); if (!s || e.target.closest('.mk') || Date.now() - Sheets.last < 80) return;
    // A tap away from what you were typing only finishes it. It must not start more writing, or the keyboard never closes.
    if (Sheets.was && !e.target.matches('input,select,textarea')) { Sheets.was = false; return A.shOk(); }
    const pg = e.currentTarget, r = pg.getBoundingClientRect(), k = pg.k; if (!k) return;
    if (Sheets.tool === 'fill') {
      if (Sheets.sel) A.shOk(); if (e.target.matches('input,select,textarea')) return;
      // Tick boxes on a printed sheet are tiny, so a tap close by counts.
      let best = null, d = 22; for (const f of pg.querySelectorAll('.annotationLayer input,.annotationLayer select,.annotationLayer textarea')) { const b = f.getBoundingClientRect(), n = Math.hypot(Math.max(b.left - e.clientX, 0, e.clientX - b.right), Math.max(b.top - e.clientY, 0, e.clientY - b.bottom)); if (n < d) { d = n; best = f; } }
      if (best) /checkbox|radio/.test(best.type) ? best.click() : best.focus(); return;
    }
    const x = (e.clientX - r.left) / k, y = (e.clientY - r.top) / k, z = s.s || Math.max(8, Math.round(pg.size.width / 50)), m = { id: uid(), p: +pg.dataset.n, k: Sheets.tool, s: z };
    if (Sheets.tool === 'tick') { Object.assign(m, { x: x - z / 2, y: y - z / 2 }); s.m.push(m); Sheets.sel = null; save(); Sheets.marks(); return Sheets.bar(); }
    document.activeElement?.blur(); s.m.push(Object.assign(m, { x, y: y - z * .67, v: '' })); Sheets.pick(m.id);
  },
  // The on-screen keyboard has just covered part of the page: keep what is being typed in sight.
  reveal() { const e = document.activeElement; if (e?.closest('#shbox') && e.offsetHeight < $('#panel').clientHeight) { if (innerHeight < 560) Bars.set(true); e.scrollIntoView({ block: 'center' }); } },
  // ---------- a filled copy as a normal PDF ----------
  async pdf(s) {
    await Sheets.load(s); Sheets.sync(s); const st = Sheets.doc.annotationStorage, keys = []; if (!Object.keys(s.v).length && !s.m.length) return Sheets.doc.getData();
    const c = document.createElement('canvas').getContext('2d');
    try {
      for (const m of s.m) {
        const text = m.k === 'text', f = text ? m.s : m.s * 1.3, val = text ? m.v : 'X'; if (!val.trim()) continue;
        const v = (await Sheets.doc.getPage(m.p)).getViewport({ scale: 1 }); c.font = `${f}px Arial, sans-serif`;
        const lines = val.split('\n'), w = Math.max(...lines.map(l => c.measureText(l).width)) * 1.15 + 4, h = lines.length * f * 1.35 + 2, x = text ? m.x : m.x + m.s / 2 - .3335 * f, y = text ? m.y : m.y + m.s / 2 - .641 * f;
        const a = v.convertToPdfPoint(x, y), b = v.convertToPdfPoint(x + w, y + h), key = 'pdfjs_internal_editor_' + keys.length; keys.push(key);
        st.setValue(key, { annotationType: 3, color: INK, fontSize: f, value: val, pageIndex: m.p - 1, rotation: v.rotation, rect: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])] });
      }
      return await Sheets.doc.saveDocument();
    } finally { for (const k of keys) st.remove(k); }
  },
  add(b) { const f = Books.list.find(x => x.id === b); if (!f) return; const s = { id: uid(), b, n: f.n, page: 1, v: {}, m: [] }; Sheets.all().push(s); C.sheet = s.id; save(); }
};
const openPdf = (L, buf) => L.getDocument({ data: new Uint8Array(buf.slice(0)), standardFontDataUrl: './lib/standard_fonts/', useSystemFonts: false, isEvalSupported: false }).promise;
const fullBtn = () => btn(ui.full ? 'Show the record' : 'Full screen', 'full', {}, 'wide-only');

function sheetTab() {
  const g = G[C.game], s = Sheets.cur(), l = Sheets.all(), own = l.length > 0;
  const strip = `<div class="row shelf">${own ? btn('My character', 'shOpen', { id: '' }, s ? '' : 'on') : ''}${l.map(x => btn(esc(x.n), 'shOpen', { id: x.id }, x === s ? 'on' : '')).join('')}${btn(icon('plus') + ' Add a sheet PDF', 'shAdd')}</div>`;
  if (s) return `${slimBar}<div class="banner">${strip}<div id="shbar" class="pdfbar"></div></div><p id="shmsg" class="hint">Opening…</p><div id="shbox" data-id="${s.id}"></div>`;
  return own ? strip + g.sheet() : g.sheet() + strip;
}
A.shOpen = d => { C.sheet = d.id; save(); setTab('sheet'); };
A.shPg = d => { Sheets.sel = null; if (Sheets.view?.on) Sheets.view.go(Sheets.at + +d.n); Sheets.bar(); };
A.shZoom = d => { if (!Sheets.view?.on) return; Sheets.zoom = Sheets.view.zoom = clamp(Sheets.zoom + +d.n, 1, 3); return Sheets.page(); };
A.shTool = d => { Sheets.tool = d.t; Sheets.bar(); };
A.shOk = () => { document.activeElement?.blur(); Sheets.sel = null; Sheets.marks(); Sheets.bar(); };
A.shSize = d => { const s = Sheets.cur(), m = s.m.find(x => x.id === Sheets.sel); if (!m) return; m.s = s.s = clamp(m.s + +d.n, 5, 60); saveSoon(); const e = $(`.mk[data-id="${m.id}"]`); if (e) e.style.fontSize = m.s * e.closest('.shpg').k + 'px'; };
A.shDel = () => { const s = Sheets.cur(); s.m = s.m.filter(x => x.id !== Sheets.sel); Sheets.sel = null; save(); Sheets.marks(); Sheets.bar(); };
A.shMore = () => { const s = Sheets.cur(); sheet(s.n, `<label>Name<div class="with"><input id="shn" value="${esc(s.n)}">${btn('Save name', 'shName')}</div></label><div class="opts long">${[['shSave', 'Save a filled copy', 'A normal PDF in Downloads that you can print or share'], ['shClear', 'Clear the sheet', 'Rub out everything and start again'], ['shOut', 'Take this sheet away from this character', 'The blank PDF stays in the app']].map(x => `<button data-a="${x[0]}"><b>${x[1]}</b><span>${x[2]}</span></button>`).join('')}</div>`); };
A.shName = () => { const s = Sheets.cur(); s.n = $('#shn').value.trim() || s.n; closeSheet(); save(); setTab('sheet'); };
A.shSave = async () => { closeSheet(); const s = Sheets.cur(); toast('Making the PDF…'); let out; try { out = await Sheets.pdf(s); } catch (e) { console.error(e); return toast('That sheet could not be made into a PDF.'); } saveFile(fname([C.hero.name, s.n].filter(Boolean).join(' ')) + '.pdf', out, 'application/pdf'); };
A.shClear = () => confirmBox('Clear the sheet?', 'Everything you filled in on it goes. Undo brings it back.', 'Clear it', () => { const s = Sheets.cur(); s.v = {}; s.m = []; Sheets.sel = null; save(); return Sheets.page(); });
A.shOut = () => confirmBox('Take this sheet out?', 'What you filled in goes with it. Undo brings it back.', 'Take it out', () => { C.sheets = Sheets.all().filter(x => x.id !== C.sheet); C.sheet = C.sheets[0]?.id || ''; save(); setTab('sheet'); });
A.shAdd = () => { const l = Books.list.filter(b => b.kind === 'sheet'); if (!l.length) return pickPdf('sheet'); sheet('Add a character sheet', `<p class="hint">Use a blank copy of one you already have, or add another.</p><div class="toc">${l.map(b => btn(`<span>${esc(b.n)}</span>`, 'pdfTo', { b: b.id, kind: 'sheet' })).join('')}</div><div class="row end">${btn(icon('plus') + ' Add another PDF', 'pickPdf', { kind: 'sheet' }, 'main')}</div>`); };
A.full = () => { ui.full = !ui.full; setTab(ui.tab); };

// ---------- adding PDFs ----------
const PDFKIND = { book: ['The rulebook', 'Read it beside your game, and find moves in it.'], sheet: ['A character sheet', 'Fill it in on the screen. It saves as you go.'] };
A.add = () => sheet('What are you adding?', `<div class="opts long">${Object.entries(PDFKIND).map(([k, t]) => `<button data-a="pickPdf" data-kind="${k}"><b>${t[0]}</b><span>${t[1]}</span></button>`).join('')}<button data-a="restore"><b>A character you backed up</b><span>A file that ends in backup.json, made by this app</span></button></div><p class="hint">You can also open your Files app, hold a PDF, tap <b>Share</b> and choose <b>Solo RPG table</b>.</p>`);
function pickPdf(kind) { const i = $('#file'); i.accept = 'application/pdf,.pdf'; i.value = ''; i.onchange = async () => { const f = i.files[0]; if (!f) return; closeSheet(); toast('Adding the PDF…'); return addPdf(f.name, await f.arrayBuffer().catch(() => null), kind); }; i.click(); }
A.pickPdf = d => pickPdf(d.kind); A.addBook = () => pickPdf('book');
const isPdf = buf => new TextDecoder('latin1').decode(buf.slice(0, 1024)).includes('%PDF');
async function addPdf(name, buf, kind) {
  if (!buf) return toast('That file could not be read.'); if (!isPdf(buf)) return toast('That file is not a PDF.');
  let looks = 'book', id = '';
  if (buf.byteLength < 60e6) try { const doc = await openPdf(await Books.lib(), buf); if (doc.numPages <= 4 || (doc.numPages <= 12 && await doc.getFieldObjects())) looks = 'sheet'; id = uid(); await coverOf(id, doc).catch(() => {}); doc.destroy(); } catch (e) { console.warn(e); return toast(e.name === 'PasswordException' ? 'That PDF is locked with a password. Save a copy without one, then add that.' : 'That PDF looks damaged and could not be opened.'); }
  const n = name.replace(/\.pdf$/i, ''); let b = Books.list.find(x => x.n === n && x.size === buf.byteLength);
  if (!b) { b = { id: id || uid(), n, size: buf.byteLength, page: 1, marks: [] }; try { await DB.put('books', b.id, buf); } catch { return toast('That PDF could not be saved. The device may be out of space.'); } Books.list.push(b); } else if (id) DB.del('books', id + ':cover').catch(() => {});
  b.kind = kind || looks; Books.keep(); if (kind) return placePdf(b.id, kind);
  sheet('What is this PDF?', `<p><b>${esc(n)}</b></p><div class="opts long">${[looks, looks === 'book' ? 'sheet' : 'book'].map((k, i) => `<button data-a="pdfTo" data-b="${b.id}" data-kind="${k}"><b>${PDFKIND[k][0]}</b><span>${i ? PDFKIND[k][1] : 'It looks like this one. ' + PDFKIND[k][1]}</span></button>`).join('')}</div>`);
}
A.pdfTo = d => { const b = Books.list.find(x => x.id === d.b); b.kind = d.kind; Books.keep(); closeSheet(); placePdf(d.b, d.kind); };
// The rulebook goes to every character that has none. A sheet belongs to one character.
function placePdf(id, kind) {
  if (C) return usePdf(id); const l = games(); if (!l.length) return A.bookFor({ b: id });
  if (kind === 'book') { for (const x of l) { const c = LS.get('sr:c:' + x.id); if (c && !Books.list.some(b => b.id === c.book)) { c.book = id; LS.set('sr:c:' + x.id, c); x.pdf = id; } } LS.set('sr:index', index); home(); return toast('It is in the app. Open a character, then Rulebook.'); }
  const b = Books.list.find(x => x.id === id);
  sheet('Who is it for?', `<p><b>${esc(b.n)}</b> is in the app and ready to use.</p><div class="toc">${l.map(x => btn(`<span>${esc(x.hero || x.name || 'New character')}</span>`, 'bookFor', { id: x.id, b: id })).join('')}${btn(`<span><b>A new character</b></span>`, 'bookFor', { b: id })}</div>`);
}
function usePdf(id) {
  const book = Books.list.find(x => x.id === id).kind !== 'sheet'; if (book) C.book = id; else Sheets.add(id);
  save(); if (!C.iw.made && book) { setTab('play'); return toast('Rulebook added. Now make your character.'); }
  setTab(book ? 'book' : 'sheet'); toast(book ? 'Rulebook added.' : 'Sheet added.');
}
A.bookFor = d => { closeSheet(); if (d.id) A.open({ id: d.id }); else A.newGame(); if (C) usePdf(d.b); };

// ---------- everything imported, in one place ----------
const usedBy = id => index.filter(x => { const c = LS.get('sr:c:' + x.id); return c && (c.book === id || c.sheets?.some(s => s.b === id)); }).map(x => x.hero || x.name || 'New character');
A.libItem = d => { const b = Books.list.find(x => x.id === d.id), u = usedBy(b.id); sheet(b.n, `<p class="hint">${u.length ? 'Used by: ' + esc(u.join(', ')) + '.' : 'Not used yet.'}</p><label>Name<div class="with"><input id="ln" value="${esc(b.n)}">${btn('Save name', 'libName', { id: b.id })}</div></label><div class="row end">${btn('Remove', 'libDel', { id: b.id }, 'danger')}${btn('Use it', 'libUse', { id: b.id }, 'main')}</div>`); };
A.libUse = d => { closeSheet(); placePdf(d.id); };
A.libName = d => { const b = Books.list.find(x => x.id === d.id); b.n = $('#ln').value.trim() || b.n; Books.keep(); closeSheet(); home(); };
A.libDel = d => { const u = usedBy(d.id), sh = Books.list.find(x => x.id === d.id)?.kind === 'sheet'; confirmBox('Remove this PDF?', `It is only removed from this app. Your original file is not touched.${u.length ? ` <b>${esc(u.join(', '))}</b> uses it${sh ? ', and what you filled in there will no longer open' : ''}.` : ''}`, 'Remove it', () => { dropPdf(d.id); home(); }); };
function dropPdf(id) { for (const k of [id, id + ':cover']) DB.del('books', k).catch(() => {}); Books.list = Books.list.filter(b => b.id !== id); Books.keep(); if (Books.id === id) { Books.doc?.destroy(); Books.doc = Books.id = null; } }
