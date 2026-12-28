'use strict';
// Shared foundations: saving, dice, tables, the journal and pop-up sheets. Each game plugs into G.
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const rnd = n => { const a = new Uint32Array(1), lim = Math.floor(4294967296 / n) * n; do crypto.getRandomValues(a); while (a[0] >= lim); return a[0] % n + 1; };
const pick = a => a[rnd(a.length) - 1];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : '';
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1) - 1; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const G = {}, A = {};           // games, and click actions
let C = null;                   // the open campaign
const ui = { tab: 'play', open: new Set(), shown: 120, q: '', filter: 'all' };

// ---------- saving ----------
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); return true; } catch { toast('This device is out of space for the app. Save a backup from the menu, then delete an old story.'); return false; } },
  del(k) { try { localStorage.removeItem(k); } catch { /* nothing to remove */ } }
};
const S = Object.assign({ own: false, coach: true, big: false }, LS.get('sr:settings', {}));
const saveSettings = () => LS.set('sr:settings', S);
let index = LS.get('sr:index', []), undoStack = [], lastJson = '', saveTimer = 0;
function save() {
  if (!C) return;
  clearTimeout(saveTimer);
  const j = JSON.stringify(C);
  if (j === lastJson) return;
  if (lastJson) { undoStack.push(lastJson); if (undoStack.length > 30) undoStack.shift(); }
  C.updated = Date.now();
  lastJson = JSON.stringify(C);
  if (!LS.set('sr:c:' + C.id, lastJson)) return;
  index = index.filter(x => x.id !== C.id);
  index.unshift({ id: C.id, game: C.game, name: C.name, hero: C.hero.name, updated: C.updated, sub: G[C.game].sub ? G[C.game].sub(C) : '' });
  LS.set('sr:index', index);
}
const saveSoon = () => { clearTimeout(saveTimer); saveTimer = setTimeout(save, 500); };
for (const ev of ['pagehide', 'visibilitychange']) addEventListener(ev, () => { save(); });
A.undo = () => {
  if (!undoStack.length) return toast('Nothing to undo.');
  const j = undoStack.pop(); C = JSON.parse(j); lastJson = j; LS.set('sr:c:' + C.id, j); closeSheet(); draw(); if ($('#shbox')) Sheets.page(); toast('Undone.');
};

// ---------- files too big for localStorage (PDF books, sketches) ----------
const DB = {
  open: () => DB.p ||= new Promise((ok, no) => { const r = indexedDB.open('solo-rpg', 1); r.onupgradeneeded = () => { r.result.createObjectStore('books'); r.result.createObjectStore('sketch'); }; r.onsuccess = () => ok(r.result); r.onerror = () => { DB.p = null; no(r.error); }; }),
  async run(store, mode, fn) { const db = await DB.open(); return new Promise((ok, no) => { const t = db.transaction(store, mode), r = fn(t.objectStore(store)); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error); }); },
  get: (s, k) => DB.run(s, 'readonly', o => o.get(k)), put: (s, k, v) => DB.run(s, 'readwrite', o => o.put(v, k)),
  del: (s, k) => DB.run(s, 'readwrite', o => o.delete(k))
};

// ---------- pop-up sheets ----------
let sheetBack = null;
function sheet(title, html, o = {}) {
  const s = $('#sheet'); s.className = 'open' + (o.wide ? ' wide' : ''); s.dataset.name = o.name || '';
  s.innerHTML = `<div class="shade" data-a="closeSheet"></div><section role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h2>${esc(title)}</h2><button class="x" data-a="closeSheet" aria-label="Close">${icon('x')}</button></header><div class="body">${html}</div></section>`;
  sheetBack = o.onClose || null;
}
function closeSheet() { const s = $('#sheet'); if (!s.classList.contains('open')) return false; s.className = ''; s.innerHTML = ''; const f = sheetBack; sheetBack = null; if (f) f(); return true; }
A.closeSheet = () => closeSheet();
function confirmBox(title, text, yes, fn) { sheet(title, `<p>${text}</p><div class="row end"><button data-a="closeSheet">Cancel</button><button class="main" data-a="yes">${esc(yes)}</button></div>`); A.yes = () => { closeSheet(); fn(); }; }
let toastT; function toast(t) { const e = $('#toast'); e.textContent = t; e.className = 'on'; clearTimeout(toastT); toastT = setTimeout(() => e.className = '', 3200); }

// ---------- dice ----------
// Every roll in the app comes through here, so "I'll roll my own dice" works everywhere.
function dice(list, why = 'Roll') {
  if (!S.own) { if (navigator.vibrate) try { navigator.vibrate(18); } catch { /* no motor */ } return Promise.resolve(list.map(d => rnd(typeof d === 'object' ? d.s : d))); }
  return new Promise(ok => {
    const el = $('#owndice');
    el.innerHTML = `<div class="shade"></div><form><h2>Roll your dice</h2><p>${esc(why)}</p><div class="row">${list.map((d, i) => { const s = typeof d === 'object' ? d.s : d; return `<label>${esc(d.l || 'd' + s)}<input id="od${i}" type="number" inputmode="numeric" min="1" max="${s}" required></label>`; }).join('')}</div><div class="row end"><button type="button" data-x="r">Roll for me</button><button class="main">Done</button></div></form>`;
    el.className = 'open';
    const done = v => { el.className = ''; el.innerHTML = ''; ok(v); };
    $('form', el).onsubmit = e => { e.preventDefault(); done(list.map((d, i) => +$('#od' + i).value)); };
    $('[data-x]', el).onclick = () => done(list.map(d => rnd(typeof d === 'object' ? d.s : d)));
    $('#od0').focus();
  });
}
const die = (s, v, cls = '', label = '') => `<span class="die d${s} ${cls}" role="img" aria-label="${label || 'd' + s}: ${v}"><i>${v}</i><small>${label || 'd' + s}</small></span>`;
const diceRow = l => `<div class="dice">${l.map(d => die(d.s, d.v, d.c || '', d.l || '')).join('')}</div>`;

// Understands 2d6+3, 4d6kh3, 2d20kl1, d66, d%, 6d6>=6 (counts successes), and several parts added together.
async function rollFormula(f) {
  const src = f.toLowerCase().replace(/\s+/g, '').replace(/d%/g, 'd100');
  const s = src.replace(/(^|[+-])(?=d)/g, '$11');
  if (!s || !/^([+-]?(\d{1,3}d\d{1,4}((kh|kl)\d+)?(>=?\d+)?|\d+))+$/.test(s)) throw Error('Try something like 2d6+3, 4d6kh3, d100 or 6d6>=6.');
  const shown = []; let total = 0, succ = null; const bits = [];
  for (const m of s.matchAll(/([+-]?)(?:(\d+)d(\d+)(?:(kh|kl)(\d+))?(?:(>=?)(\d+))?|(\d+))/g)) {
    const sg = m[1] === '-' ? -1 : 1;
    if (m[8]) { total += sg * +m[8]; bits.push((sg < 0 ? '−' : '+') + m[8]); continue; }
    const n = +m[2], sides = +m[3];
    if (n < 1 || n > 60 || sides < 2) throw Error('Use 1 to 60 dice, each with 2 or more sides.');
    if (sides === 66 && n === 1) { const [a, b] = await dice([{ s: 6, l: 'tens' }, { s: 6, l: 'ones' }], 'd66'); shown.push({ s: 6, v: a, l: 'tens' }, { s: 6, v: b, l: 'ones' }); total += sg * (a * 10 + b); bits.push(a * 10 + b); continue; }
    const v = await dice(Array(n).fill(sides), f); let keep = v.map(() => true);
    if (m[4]) { const o = v.map((x, i) => [x, i]).sort((a, b) => m[4] === 'kh' ? b[0] - a[0] : a[0] - b[0]).slice(0, +m[5]).map(x => x[1]); keep = v.map((_, i) => o.includes(i)); }
    if (m[6]) { const ok = x => m[6] === '>=' ? x >= +m[7] : x > +m[7]; const k = v.filter((x, i) => keep[i] && ok(x)).length; succ = (succ || 0) + k; keep = keep.map((x, i) => x && ok(v[i])); }
    v.forEach((x, i) => { shown.push({ s: sides, v: x, c: keep[i] ? '' : 'off' }); if (keep[i] && !m[6]) total += sg * x; });
    bits.push(v.join(', '));
  }
  return { shown, total, succ, text: succ != null ? `${succ} success${succ === 1 ? '' : 'es'}` : String(total), detail: bits.join('  ') };
}

// ---------- rule text ----------
function md(t) {
  const inl = s => s.replace(/\{\{table:([^}]+)\}\}/g, (_, id) => /collections/.test(id) ? '' : `<button class="mini" data-a="tbl" data-id="${id}">${icon('dice')} Roll on this table</button>`)
    .replace(/\[([^\]]+)\]\(id:([^)]+)\)/g, (_, l, id) => id.includes('/moves/') && !id.includes('/oracles/') ? `<button class="ref" data-a="move" data-id="${id.split('/').pop()}">${l}</button>` : id.includes('/oracles/') ? `<button class="ref" data-a="tbl" data-id="${id}">${l}</button>` : `<button class="ref" data-a="lore" data-id="${id}">${l}</button>`)
    .replace(/__(.+?)__/g, '<b>$1</b>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  return esc(t).split(/\n\n+/).map(b => {
    if (/^\s*\* /.test(b)) return `<ul>${b.split('\n').map(l => `<li>${inl(l.replace(/^\s*\* /, ''))}</li>`).join('')}</ul>`;
    if (/\n-+\|/.test(b)) { const l = b.split('\n').map(x => x.split('|').map(y => y.trim())); return `<table><tr>${l[0].map(x => `<th>${x}</th>`).join('')}</tr>${l.slice(2).map(r => `<tr>${r.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</table>`; }
    return `<p>${inl(b).replace(/\n/g, '<br>')}</p>`;
  }).join('');
}
const plain = t => String(t).replace(/\{\{[^}]+\}\}/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/__|\*\*/g, '').trim();

// ---------- tables ----------
const TBL = id => IW.tables[id] || (G[C?.game]?.tables || {})[id] || (C?.tables || []).find(t => t.id === id);
const sizeOf = t => Math.max(...t.r.map(r => r[1]));
async function rollTable(id, depth = 0) {
  const t = TBL(id); if (!t) return { n: '?', text: '', v: 0, s: 100 };
  const s = sizeOf(t), [v] = await dice([{ s, l: 'd' + s }], t.n), row = t.r.find(r => v >= r[0] && v <= r[1]);
  let text = row ? row[2] : 'Nothing listed for this number.';
  if (depth < 4) {
    for (const m of [...text.matchAll(/\{\{text:([^}]+)\}\}/g)]) text = text.replace(m[0], (await rollTable(m[1], depth + 1)).text);
    if (row && row[3]) text = id.endsWith('/place') ? (await rollTable(row[3], depth + 1)).text : `${text} For example: ${(await rollTable(row[3], depth + 1)).text}`;
  }
  return { n: t.n, text: plain(text), raw: text, v, s };
}
A.tbl = async d => {
  if (d.id.includes('/delve_the_depths')) d = { id: d.id };
  const r = await rollTable(d.id), t = TBL(d.id);
  log({ k: 'oracle', h: t.n, b: r.text, dice: [{ s: r.s, v: r.v }] }); save(); draw();
  sheet(t.n, `${diceRow([{ s: r.s, v: r.v }])}<div class="big">${md(r.raw)}</div><p class="hint">What could that mean in your story right now? Your first idea is usually good enough.</p><div class="row end"><button data-a="tbl" data-id="${esc(d.id)}">Roll again</button><button class="main" data-a="writeUp">Write about it</button></div><details><summary>See the whole table</summary><table class="tt">${t.r.map(x => `<tr class="${r.v >= x[0] && r.v <= x[1] ? 'hit' : ''}"><td>${x[0] === x[1] ? x[0] : x[0] + '–' + x[1]}</td><td>${esc(plain(x[2]) || 'Roll the parts')}</td></tr>`).join('')}</table></details>`);
};
A.writeUp = () => { closeSheet(); setTab('story'); setTimeout(() => $('#pen')?.focus(), 60); };

// ---------- journal ----------
function log(e) { e.id = uid(); e.t = Date.now(); C.log.push(e); ui.stick = true; return e; }
function when(t) { const d = new Date(t), n = new Date(); return d.toLocaleString([], d.toDateString() === n.toDateString() ? { hour: 'numeric', minute: '2-digit' } : { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); }
const TIER = ['Miss', 'Weak hit', 'Strong hit'];
function entry(e) {
  if (e.k === 'scene') return `<article class="scene" data-id="${e.id}"><h3>${esc(e.h)}</h3>${e.b ? `<p>${esc(e.b)}</p>` : ''}<button class="dot" data-a="entry" data-id="${e.id}" aria-label="Edit scene">${icon('more')}</button></article>`;
  if (e.k === 'note') return `<article class="note" data-id="${e.id}">${esc(e.b).split('\n').map(p => p ? `<p>${p}</p>` : '').join('')}<button class="dot" data-a="entry" data-id="${e.id}" aria-label="Edit note">${icon('more')}</button></article>`;
  return `<article class="chip ${e.k}${e.tier != null ? ' t' + e.tier : ''}" data-id="${e.id}"><div><b>${esc(e.h)}</b>${e.tl || e.tier != null ? `<em>${esc(e.tl || TIER[e.tier])}</em>` : ''}${e.b ? `<span>${esc(e.b)}</span>` : ''}</div>${e.dice ? `<span class="nums">${e.dice.map(d => `<i title="d${d.s}">${d.v}</i>`).join('')}</span>` : ''}<button class="dot" data-a="entry" data-id="${e.id}" aria-label="Edit entry">${icon('more')}</button></article>`;
}
function drawLog() {
  const q = ui.q.toLowerCase();
  const l = C.log.filter(e => (ui.filter === 'all' || e.k === 'note' || e.k === 'scene') && (!q || ((e.h || '') + ' ' + (e.b || '')).toLowerCase().includes(q)));
  const v = l.slice(-ui.shown), box = $('#log'); if (!box) return;
  let day = '';
  box.innerHTML = (l.length > v.length ? `<button class="more" data-a="earlier">Show earlier entries</button>` : '') + (v.length ? v.map(e => { const d = new Date(e.t).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' }); const h = d !== day ? `<h4 class="day">${d}</h4>` : ''; day = d; return h + entry(e); }).join('') : `<p class="empty">${q ? 'No entries match.' : 'Your story will be written here. Rolls add themselves; you write the rest.'}</p>`);
}
A.earlier = () => { ui.shown += 200; drawLog(); };
A.note = () => { const p = $('#pen'), t = p.value.trim(); if (!t) return p.focus(); log({ k: 'note', b: t }); p.value = ''; C.draft = ''; ui.stick = true; save(); draw(); };
A.entry = d => {
  const e = C.log.find(x => x.id === d.id); if (!e) return;
  sheet('Edit entry', `<p class="hint">${when(e.t)}</p>${e.h != null ? `<label>Heading<input id="eh" value="${esc(e.h)}"></label>` : ''}<label>Text<textarea id="eb" rows="7">${esc(e.b || '')}</textarea></label><div class="row end"><button class="danger" data-a="delEntry" data-id="${e.id}">Delete</button><button class="main" data-a="saveEntry" data-id="${e.id}">Save</button></div>`);
};
A.saveEntry = d => { const e = C.log.find(x => x.id === d.id); if ($('#eh')) e.h = $('#eh').value; e.b = $('#eb').value; closeSheet(); save(); draw(); };
A.delEntry = d => { C.log = C.log.filter(x => x.id !== d.id); closeSheet(); save(); draw(); toast('Deleted. Undo brings it back.'); };
A.scene = () => {
  sheet('Start a scene', `<p>A scene is one place and one situation, like a scene in a film. Say where you are and what is about to happen.</p><label>Where, or a title<input id="sh" placeholder="The bridge at dusk"></label><label>What is going on? What do you want here?<textarea id="sb" rows="4" placeholder="I need to get across before the light goes."></textarea></label><div class="row"><button data-a="sceneIdea">${icon('dice')} Give me an idea</button></div><p id="sidea" class="hint"></p><div class="row end"><button class="main" data-a="sceneGo">Begin</button></div>`);
};
A.sceneIdea = async () => { const g = G[C.game], place = await g.place(), a = await rollTable('classic/oracles/action_and_theme/action'), b = await rollTable('classic/oracles/action_and_theme/theme'); if (!$('#sh')) return; $('#sh').value = place; $('#sidea').textContent = `Two words to spark it: ${a.text} and ${b.text}. What is happening here?`; };
A.sceneGo = () => { const h = $('#sh').value.trim() || 'A new scene'; log({ k: 'scene', h, b: $('#sb').value.trim() }); C.scene = h; ui.stick = true; closeSheet(); save(); draw(); };

// ---------- files in and out ----------
const toB64 = bytes => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => no(r.error); r.readAsDataURL(new Blob([bytes])); });
const fromB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
async function saveFile(name, text, type = 'text/plain') {
  if (window.Native?.saveFile) return typeof text === 'string' ? Native.saveFile(name, type, text) : Native.saveBytes(name, type, await toB64(text));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const fname = s => (s || 'story').replace(/[^\w -]+/g, '').trim().replace(/\s+/g, '-').slice(0, 50) || 'story';
A.exportMd = () => {
  const L = [`# ${C.name}`, `*${G[C.game].name}. ${C.hero.name || ''}*`, ''];
  for (const e of C.log) L.push(e.k === 'scene' ? `\n## ${e.h}\n${e.b || ''}` : e.k === 'note' ? `\n${e.b}\n` : `> **${e.h}**${e.tl || e.tier != null ? ` (${e.tl || TIER[e.tier]})` : ''} ${e.b || ''}${e.dice ? ` [${e.dice.map(d => d.v).join(', ')}]` : ''}\n`);
  saveFile(fname(C.name) + '.md', L.join('\n'), 'text/markdown');
};
A.backup = async () => { save(); let sk = null; try { sk = await DB.get('sketch', C.id); } catch { /* no sketches */ }
  const files = []; for (const id of new Set((C.sheets || []).map(s => s.b))) { const m = Books.list.find(b => b.id === id), b = await DB.get('books', id).catch(() => null); if (m && b) files.push({ id, n: m.n, size: m.size, kind: 'sheet', data: await toB64(b) }); }
  saveFile(fname(C.name) + '-backup.json', JSON.stringify({ app: 'solo-rpg', v: 1, campaign: C, sketch: sk || null, files }), 'application/json'); };
A.restore = () => { const i = $('#file'); i.accept = '.json,application/json'; i.value = ''; i.onchange = async () => { if (i.files[0]) closeSheet(), restoreText(await i.files[0].text()); }; i.click(); };
async function restoreText(text) {
  if (C) save();
  try { const j = JSON.parse(text); if (j.app !== 'solo-rpg' || !j.campaign || !G[j.campaign.game]) throw 0;
    const c = j.campaign; if (index.some(x => x.id === c.id)) { c.id = uid(); c.name += ' (copy)'; }
    if (j.sketch) await DB.put('sketch', c.id, j.sketch);
    for (const f of j.files || []) if (!Books.list.some(b => b.id === f.id)) { await DB.put('books', f.id, fromB64(f.data)); Books.list.push({ id: f.id, n: f.n, size: f.size, kind: f.kind, page: 1, marks: [] }); Books.keep(); }
    C = c; lastJson = ''; save(); C = null; home(); toast('Story restored.');
  } catch { toast('That file is not a backup from this app.'); }
}

// ---------- small building blocks ----------
const ICONS = { x: 'M5 5l14 14M19 5L5 19', more: 'M5 12h.01M12 12h.01M19 12h.01', dice: 'M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10', back: 'M15 5l-7 7 7 7', undo: 'M8 5L4 9l4 4M4 9h10a6 6 0 010 12h-3', menu: 'M4 7h16M4 12h16M4 17h16', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', pen: 'M4 20l4-1L20 7l-3-3L5 16z', prev: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', check: 'M5 13l4 4L19 7' };
const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`;
const step = (label, val, a, attrs = '', sub = '') => `<div class="step"><span>${label}${sub ? `<small>${sub}</small>` : ''}</span><button data-a="${a}" data-n="-1" ${attrs} aria-label="${esc(plain(label))} down">${icon('minus')}</button><b>${val}</b><button data-a="${a}" data-n="1" ${attrs} aria-label="${esc(plain(label))} up">${icon('plus')}</button></div>`;
const sect = (key, title, html, open = false) => `<details class="sect" data-k="${key}" ${ui.open.has(key) || (open && !ui.open.has('!' + key)) ? 'open' : ''}><summary>${title}</summary><div>${html}</div></details>`;
const coachCard = (title, text, btns = '') => `<section class="coach"><h3>${title}</h3>${S.coach ? `<p>${text}</p>` : ''}<div class="row">${btns}</div></section>`;
const btn = (label, a, data = {}, cls = '') => `<button class="${cls}" data-a="${a}" ${Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}>${label}</button>`;
