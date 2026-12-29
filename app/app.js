'use strict';
// Screens: the shelf, the play table, dice tray, tables, notes, sketchbook and PDF reader.
const TABS = [['story', 'Record'], ['play', 'Now'], ['moves', 'Moves'], ['sheet', 'Character'], ['tables', 'Oracle'], ['learn', 'Learn'], ['book', 'Rulebook'], ['notes', 'Notes'], ['map', 'Map']];

// ---------- first screen: your characters and your PDFs ----------
const games = () => index.filter(x => KNOWN.includes(x.game));
const pdfFor = x => { if (x.pdf != null) return x.pdf; const c = LS.get('sr:c:' + x.id); return c?.book || c?.sheets?.[0]?.b || ''; };
function home() {
  C = null; undoStack = []; lastJson = ''; document.body.dataset.game = 'home'; document.title = 'Solo RPG table';
  const go = games(), pdfs = (t, l) => l.length ? `<div><h3>${t}</h3><div class="row">${l.map(b => btn(esc(b.n), 'libItem', { id: b.id })).join('')}</div></div>` : '';
  $('#app').innerHTML = `<main class="home"><header><h1>${go.length ? 'Your characters' : 'Ironsworn'}</h1><div class="row">${btn('How to play', 'learn')}${go.length ? btn(icon('plus') + ' Add a PDF', 'add') + btn(icon('plus') + ' New character', 'newGame', {}, 'main') : ''}</div></header><div id="upd"></div>
  ${go.length ? `<section class="games" aria-label="Your characters">${go.map(x => `<div class="game"><button data-a="open" data-id="${x.id}"><span class="cover" data-pdf="${esc(pdfFor(x))}">${COVER}</span><b>${esc(x.hero || x.name || 'New character')}</b>${x.hero && x.name && x.name !== x.hero ? `<span>${esc(x.name)}</span>` : ''}<small>${when(x.updated)}</small></button><button class="dot" data-a="saveMenu" data-id="${x.id}" aria-label="Options for ${esc(x.hero || x.name)}">${icon('more')}</button></div>`).join('')}</section>`
    : `<section class="welcome"><div class="cover">${COVER}</div><div><h2>Learn Ironsworn by playing it</h2><p>Make a character step by step, then play. The app rolls the dice, explains the rules as they come up, and keeps track of your numbers. You write the story in your own notebook.</p><div class="row">${btn('Make a character', 'newGame', {}, 'main big-btn')}${btn('Read the lessons first', 'learn', {}, 'big-btn')}</div><p>Have the rulebook or a character sheet as a PDF? Add it, and it opens in here too.</p><div class="row">${btn(icon('plus') + ' Add the rulebook', 'pickPdf', { kind: 'book' })}${btn(icon('plus') + ' Add a character sheet', 'pickPdf', { kind: 'sheet' })}</div><p class="hint">Or open your Files app, hold the PDF, tap <b>Share</b> and choose <b>Solo RPG table</b>.</p><div class="row">${btn('Open a backup', 'restore', {}, 'quiet')}</div></div></section>`}
  ${Books.list.length ? `<section class="pdfs"><h2>Your PDFs</h2>${pdfs('Rulebooks', Books.list.filter(b => b.kind !== 'sheet'))}${pdfs('Character sheets', Books.list.filter(b => b.kind === 'sheet'))}</section>` : ''}</main>`; drawUpd(); covers();
}
// Each game shows the front page of its PDF. The small picture is made once and kept beside the PDF.
async function coverOf(id, doc) {
  const had = await DB.get('books', id + ':cover'); if (had) return had;
  const mine = !doc; if (mine) { const b = await DB.get('books', id); if (!b) return ''; doc = await openPdf(await Books.lib(), b); }
  try { const p = await doc.getPage(1), v = p.getViewport({ scale: 400 / p.getViewport({ scale: 1 }).width }), cv = document.createElement('canvas'); cv.width = v.width; cv.height = Math.min(v.height, 640); await p.render({ canvasContext: cv.getContext('2d'), viewport: v }).promise; const url = cv.toDataURL('image/jpeg', .8); await DB.put('books', id + ':cover', url); return url; } finally { if (mine) doc.destroy(); }
}
async function covers() { for (const e of document.querySelectorAll('.cover[data-pdf]')) { if (!e.isConnected || !e.dataset.pdf) continue; try { const u = await coverOf(e.dataset.pdf); if (u) e.innerHTML = `<img src="${u}" alt="">`; } catch (x) { console.warn(x); } } }
// ---------- updates (the Android app finds and installs them, this only shows it) ----------
let U = { s: 'idle' };
const updText = () => ({ checking: 'Checking…', latest: 'You have the latest version.', available: `Version ${U.build} is ready. ${(U.size / 1048576).toFixed(1)} MB.`, downloading: `Downloading… ${U.p}%`, waiting: 'Tap Update when Android asks. The app closes to update, so open it again after. Your characters stay.', failed: esc(U.msg || '') })[U.s] || 'The app looks for a new version when it opens.';
const updBtn = () => U.build && ['available', 'waiting', 'failed'].includes(U.s) ? btn(U.s === 'available' ? 'Update' : 'Try again', 'updGo', {}, 'main') : '';
function drawUpd() { const h = $('#upd'), m = $('#updrow'); if (h) h.innerHTML = updBtn() || U.s === 'downloading' ? `<b>Update available</b><span>${updText()}</span>${updBtn()}` : ''; if (m) m.innerHTML = `<span><b>Version ${Native.build()}</b><small>${updText()}</small></span>${updBtn() || btn('Check for updates', 'updCheck')}`; }
window.onUpdate = o => { U = o; drawUpd(); };
A.updCheck = () => Native.checkUpdate(); A.updGo = () => { if (C) save(); Native.installUpdate(); };
// Every new character can use the rulebook that is already in the app.
const usualBook = () => { const l = Books.list.filter(b => b.kind !== 'sheet'), used = index.map(x => LS.get('sr:c:' + x.id)?.book).find(id => l.some(b => b.id === id)); return used || (l.find(b => /ironsworn|rule/i.test(b.n)) || l[0])?.id || ''; };
A.newGame = () => { closeSheet(); if (C) save(); const book = usualBook(); C = { id: uid(), game: 'ironsworn', book, name: '', created: Date.now(), hero: { name: '' }, log: [], people: [], threads: [], places: [], tables: [], favs: ['1d6', '2d10', '1d100'], askq: '', draft: '' }; G.ironsworn.create(); lastJson = ''; undoStack = []; save(); enter(); };
A.open = d => { const c = LS.get('sr:c:' + d.id); if (!c) return toast('That game could not be read.'); C = fit(c); lastJson = JSON.stringify(C); undoStack = []; enter(); };
A.saveMenu = d => { const x = index.find(i => i.id === d.id); sheet(x.hero || x.name || 'New character', `<label>A label, if you want one<input id="rnm" value="${esc(x.name)}" placeholder="My first try"></label><div class="row">${btn('Save', 'rename', d, 'main')}${btn('Delete this character', 'delGame', d, 'danger')}</div>`); };
A.rename = d => { const c = LS.get('sr:c:' + d.id), x = index.find(i => i.id === d.id); c.name = x.name = $('#rnm').value.trim(); LS.set('sr:c:' + d.id, c); LS.set('sr:index', index); closeSheet(); home(); };
A.delGame = d => confirmBox('Delete this character?', 'The record, notes, filled-in sheets and maps go with it. The PDFs stay in the app. This cannot be undone.', 'Delete it', () => { LS.del('sr:c:' + d.id); index = index.filter(i => i.id !== d.id); LS.set('sr:index', index); DB.del('sketch', d.id).catch(() => {}); home(); });
A.home = () => { save(); closeSheet(); home(); };

// ---------- the table ----------
function enter() {
  document.body.dataset.game = C.game; ui.tab = 'play'; ui.q = ''; ui.filter = 'all'; ui.stick = true; ui.shown = 120; ui.full = false; SK.doc = null; Sheets.id = null; MAP.s = 0; MAP.adding = '';
  $('#app').innerHTML = `<div class="play ${S.tuck ? 'tuck' : ''}"><header class="top"><button data-a="home" class="sq" aria-label="Back to your characters">${icon('back')}</button><div class="who"><b id="ttl"></b><small id="sub"></small></div><div id="meters"></div><button data-a="undo" class="sq" aria-label="Undo">${icon('undo')}</button><button data-a="menu" class="sq" aria-label="Menu">${icon('menu')}</button></header>
  <section class="story" aria-label="What happened"><button class="rail" data-a="tuck" aria-label="Show what happened">${icon('fwd')}<span>What happened</span></button><div class="tools"><button data-a="tuck" class="sq wide-only" aria-label="Tuck this away to the side">${icon('side')}</button><input id="find" type="search" placeholder="Search what happened" aria-label="Search what happened">${S.write ? `<button data-a="filter" id="fil">Hide rolls</button><button data-a="scene">${icon('plus')} Scene</button>` : `<button data-a="jot">${icon('pen')} Add a note</button>`}</div><div id="log"></div>${S.write ? `<div class="pen"><textarea id="pen" rows="2" placeholder="Write what happens…" aria-label="Write what happens"></textarea><div class="row"><button data-a="spur" class="quiet">I’m stuck</button><button class="main" data-a="note">${icon('pen')} Add to journal</button></div></div>` : ''}</section>
  <section class="panel" id="panel" aria-live="off"></section>
  <nav class="tabs" aria-label="Sections">${TABS.map(([k, n]) => `<button data-a="tab" data-t="${k}">${n}</button>`).join('')}</nav><button class="fab" data-a="tray" aria-label="Dice">${icon('dice')}</button><button class="main hush" data-a="shOk">${icon('check')} Close keyboard</button></div>`;
  $('.hush').onmousedown = e => e.preventDefault();
  if ($('#pen')) $('#pen').value = C.draft || ''; draw(); $('#panel').scrollTop = 0; $('#panel').addEventListener('scroll', () => { Bars.scroll(); Pages.live?.scroll(); }, { passive: true });
}
function draw() {
  if (!C) return home(); const g = G[C.game];
  $('#ttl').textContent = C.hero.name || C.name || 'New character'; $('#sub').textContent = C.scene || (C.hero.name ? C.name : ''); $('#meters').innerHTML = g.top(C); $('.play').classList.toggle('making', !C.iw.made);
  drawLog(); if (ui.stick) { ui.stick = false; const l = $('#log'); l.scrollTop = l.scrollHeight; }
  drawPanel();
}
// While you read a rulebook or a sheet, the bars at the top shrink to one slim strip.
// Pulling the page back down, tapping the strip's button, or reaching the top brings them back.
const Bars = {
  slim: false, last: 0, moved: 0,
  set(on) {
    const p = $('#panel'), b = $('.banner'), top = $('.top'); if (!p) return;
    if (on && (!b || p.scrollHeight - p.clientHeight < top.offsetHeight + 60)) return; // too short to be worth it
    if (on && !Bars.slim) $('.play').style.setProperty('--top', top.offsetHeight + 'px');
    Bars.slim = on; Bars.moved = 0; $('.play').classList.toggle('slim', on); Bars.draw();
  },
  scroll() {
    const p = $('#panel'), y = p.scrollTop, d = y - Bars.last; Bars.last = y; if (!d || !$('.banner')) return;
    if (y < 8) return Bars.slim && Bars.set(false);
    // Being stopped at the very end is not a pull back, and nothing should cover a box that is being typed in.
    if (d < 0 && (y >= p.scrollHeight - p.clientHeight - 2 || document.activeElement?.closest('#shbox'))) return;
    Bars.moved = d > 0 === Bars.moved > 0 ? Bars.moved + d : d;
    if (!Bars.slim && Bars.moved > 24) Bars.set(true); else if (Bars.slim && Bars.moved < -40) Bars.set(false);
  },
  draw() {
    const h = $('#slim'); if (!h) return; h.onmousedown = e => e.preventDefault();
    const s = $('#shbox') && Sheets.cur(), b = !s && Books.cur(), m = s && s.m.find(x => x.id === Sheets.sel), n = s ? Sheets.doc?.numPages : b?.pages, at = s ? Sheets.at : b?.page, go = s ? 'shPg' : 'pg';
    h.innerHTML = m ? `${btn('Smaller', 'shSize', { n: -1 })}${btn('Bigger', 'shSize', { n: 1 })}${btn('Delete', 'shDel', {}, 'danger')}${btn('Done', 'shOk', {}, 'main')}`
      : `${n > 1 ? `${btn(icon('prev'), go, { n: -1 }, 'sq').replace('<button', '<button aria-label="Page back"')}<span>${at} of ${n}</span>${btn(icon('next'), go, { n: 1 }, 'sq').replace('<button', '<button aria-label="Next page"')}` : ''}<b>${esc((s || b || {}).n)}</b>${btn(icon('down'), 'bars', {}, 'sq').replace('<button', '<button aria-label="Show all the buttons"')}`;
  }
};
A.bars = () => Bars.set(false);
const slimBar = '<div class="slimbar"><div id="slim"></div></div>';
// Tucks the record away to a slim strip at the side, and remembers it. The resize lets PDFs and the map fit the new width.
A.tuck = () => { S.tuck = !S.tuck; saveSettings(); document.activeElement?.blur(); $('.play').classList.toggle('tuck', S.tuck); if (!S.tuck) draw(); dispatchEvent(new Event('resize')); $(S.tuck ? '.rail' : '.tools .sq').focus(); };
function setTab(t) { ui.tab = t; const p = $('.play'); if (!p) return; drawPanel(true); }
function drawPanel(fresh) {
  const p = $('#panel'), g = G[C.game], y = p.scrollTop; $('.play').dataset.tab = ui.tab;
  for (const b of document.querySelectorAll('.tabs button')) b.setAttribute('aria-current', b.dataset.t === ui.tab);
  const t = ui.tab === 'story' ? (ui.last || 'play') : ui.tab; if (ui.tab !== 'story') ui.last = ui.tab;
  $('.play').classList.toggle('full', !!ui.full && (t === 'book' ? !!readable() : t === 'sheet' && !!Sheets.cur()));
  if (t === 'book' && !fresh && $('#pdfbox')) return; if (t === 'sheet' && !fresh && $('#shbox') && $('#shbox').dataset.id === C.sheet) return; if (t === 'map' && !fresh && $('#cv')) return; if (t === 'map' && !fresh && $('#mapbox')) return MAP.marks();
  p.dataset.t = t; p.innerHTML = { play: g.play, moves: movesTab, learn: learnTab, sheet: sheetTab, tables: tablesTab, notes: notesTab, map: mapTab, book: bookTab }[t]();
  p.scrollTop = fresh ? 0 : y; if (fresh || !$('.banner')) Bars.set(false); Bars.last = p.scrollTop; if (t === 'map') { SK.init(); MAP.show(); } if (t === 'book') Books.ready = Books.show(); if (t === 'sheet') Sheets.show();
}
A.tab = d => { closeSheet(); setTab(d.t); };
A.filter = () => { ui.filter = ui.filter === 'all' ? 'w' : 'all'; $('#fil').textContent = ui.filter === 'all' ? 'Hide rolls' : 'Show rolls'; drawLog(); };
const SPUR = ['What can you smell or hear?', 'What do you almost say?', 'What are you afraid is true?', 'What small thing goes right?', 'What has changed since you were last here?', 'Who would you tell about this?', 'What are you hiding?', 'What does this place remind you of?', 'What would make this worse?', 'What do you take with you?', 'What do you want, right now, more than being safe?'];
A.spur = () => sheet('When you are stuck', `<div class="big"><p>${pick(SPUR)}</p></div><p>One line is plenty. Fragments are fine. You can also skip it and just roll.</p><div class="row end">${btn('Another question', 'spur')}${btn('Two random words', 'spark', { t: SPARKS[0][1], h: SPARKS[0][0] })}${btn('Write', 'writeUp', {}, 'main')}</div>`);
A.menu = () => { sheet('Menu', `<div class="opts long">${[['learn', 'How to play Ironsworn', 'Twelve short lessons, with an example of play'], ['exportMd', 'Save the record of what happened', 'A text file you can read, print or share'], ['backup', 'Back up this character', 'The character, record, maps and filled-in sheets. Rulebook PDFs are not included']].map(x => `<button data-a="${x[0]}"><b>${x[1]}</b><span>${x[2]}</span></button>`).join('')}</div><h3>Settings</h3>${[['own', 'I’ll roll my own dice', 'The app asks for the numbers instead of rolling'], ['coach', 'Show beginner tips', 'What to do next, and what a result means'], ['write', 'Write the story in the app', 'Off if you write in a real notebook'], ['big', 'Bigger text', '']].map(x => `<button class="chk ${S[x[0]] ? 'on' : ''}" data-a="set" data-k="${x[0]}" aria-pressed="${!!S[x[0]]}"><i>${S[x[0]] ? icon('check') : ''}</i><span>${x[1]}${x[2] ? `<small>${x[2]}</small>` : ''}</span></button>`).join('')}${window.Native?.build ? '<h3>App</h3><div id="updrow"></div>' : ''}<details class="sect"><summary>Credits and licence</summary><p class="hint">${esc(G[C.game].credit)}</p><p class="hint">PDF reader: PDF.js by Mozilla, Apache License 2.0.</p></details><p class="hint">Your characters live only on this device. Back up the ones you care about.</p>`); drawUpd(); };
A.set = d => { S[d.k] = !S[d.k]; saveSettings(); document.documentElement.classList.toggle('big', S.big); if (d.k === 'write') { const t = ui.tab; enter(); setTab(t); } A.menu(); draw(); };
A.jot = () => { sheet('Add a note', `<p class="hint">A line to remember something by. The story itself can live in your notebook.</p><label>Note<textarea id="jt" rows="4"></textarea></label><div class="row end">${btn('Add it', 'jotGo', {}, 'main')}</div>`); $('#jt').focus(); };
A.jotGo = () => { const b = $('#jt').value.trim(); if (!b) return $('#jt').focus(); log({ k: 'note', b }); closeSheet(); save(); draw(); };

// ---------- dice tray ----------
let tray = { f: '', out: null };
const FACES = [6, 10, 100];
A.tray = () => { sheet('Dice', `<div class="tray">${FACES.map(s => `<button data-a="dAdd" data-s="${s}">${die(s, s === 100 ? '%' : s)}</button>`).join('')}</div><label>Your roll<div class="with"><input id="df" value="${esc(tray.f)}" placeholder="Tap dice above, or type 2d10" autocapitalize="off" autocomplete="off">${btn('Clear', 'dClr')}</div></label><div class="row">${btn('+1', 'dMod', { n: 1 })}${btn('−1', 'dMod', { n: -1 })}</div><div class="row end">${C ? btn('Keep as a favourite', 'dFav') : ''}${btn('Roll', 'dRoll', {}, 'main big-btn')}</div><div id="dout">${tray.out || ''}</div>
  ${C ? `<h3>Favourites</h3><div class="row">${(C.favs || []).map((f, i) => `<span class="fav">${btn(esc(f), 'quick', { f })}${btn(icon('x'), 'dUnfav', { i }, 'dot')}</span>`).join('')}</div>` : ''}
  <p class="hint">Moves and the oracle roll their own dice. This is for anything else.</p>`, { name: 'tray' }); };
const setF = f => { tray.f = f; if ($('#df')) $('#df').value = f; };
A.dAdd = d => { let f = $('#df').value.trim(); const m = f.match(/^(.*?)(\d*)d(\d+)$/i); setF(m && m[3] === d.s ? `${m[1]}${(+m[2] || 1) + 1}d${d.s}` : f ? `${f}+1d${d.s}` : `1d${d.s}`); };
A.dMod = d => { let f = $('#df').value.trim(); if (!f) return; const m = f.match(/^(.*d\d+(?:(?:kh|kl)\d+)?(?:>=?\d+)?)([+-]\d+)?$/i); if (!m) return; const n = (+(m[2] || 0)) + +d.n; setF(m[1] + (n > 0 ? '+' + n : n < 0 ? n : '')); };
A.dClr = () => setF(''); A.dFav = () => { const f = $('#df').value.trim(); if (!f) return; C.favs = [...new Set([...(C.favs || []), f])]; save(); tray.f = f; A.tray(); }; A.dUnfav = d => { C.favs.splice(+d.i, 1); save(); A.tray(); };
A.dRoll = async () => { const f = $('#df').value.trim(); tray.f = f; if (!f) return toast('Tap some dice first.'); try { const r = await rollFormula(f); tray.out = `<div class="result">${diceRow(r.shown)}<h3>${r.text}</h3></div>`; if (C) { log({ k: 'roll', h: f, tl: r.text, b: '', dice: r.shown.map(x => ({ s: x.s, v: x.v })) }); save(); draw(); } $('#dout').innerHTML = tray.out; } catch (e) { toast(e.message); } };
A.quick = async d => { tray.f = d.f; if ($('#sheet').dataset.name !== 'tray' || !$('#df')) A.tray(); setF(d.f); await A.dRoll(); };

// ---------- oracle tab ----------
function tablesTab() {
  return `${askCard()}<div class="card"><h3>Ideas</h3><p class="hint">For when the answer is not a yes or no.</p><div class="row">${SPARKS.map(([h, t]) => btn(`${icon('dice')} ${h}`, 'spark', { h, t })).join('')}</div></div>
  <div class="card"><h3>Your own tables</h3><p class="hint">Copy a table from a book and roll on it here.</p><div class="row">${C.tables.map(t => `<span class="fav">${btn(esc(t.n), 'tbl', { id: t.id })}${btn(icon('pen'), 'tEdit', { id: t.id }, 'dot')}</span>`).join('')}${btn(icon('plus') + ' New table', 'tEdit')}</div></div>
  ${sect('t-all', 'Every table in the rulebook', Object.entries(tableGroups()).map(([g, l]) => `<h3>${esc(g)}</h3><div class="row">${l.map(([id, t]) => btn(esc(t.n), 'tbl', { id })).join('')}</div>`).join(''))}`;
}
A.tEdit = d => { const t = C.tables.find(x => x.id === d.id); sheet(t ? 'Edit table' : 'New table', `<label>Name<input id="tn" value="${esc(t?.n || '')}" placeholder="Random encounters"></label><label>One result per line<textarea id="tr" rows="10" placeholder="Nothing stirs\nA wolf, limping\nThree soldiers">${esc(t ? t.src : '')}</textarea></label><p class="hint">Uneven chances? Put the numbers first, like “1-3 Nothing stirs” or “20 The dragon”.</p><div class="row end">${t ? btn('Delete', 'tDel', { id: t.id }, 'danger') : ''}${btn('Save', 'tSave', { id: t?.id || '' }, 'main')}</div>`); };
function parseTable(src) { const l = src.split('\n').map(x => x.trim()).filter(Boolean), rx = /^(\d+)(?:\s*[-–]\s*(\d+))?[.):\s]\s*(.+)$/; if (l.length && l.every(x => rx.test(x))) return l.map(x => { const m = x.match(rx), a = +m[1] || 100, b = m[2] ? +m[2] || 100 : a; return [a, b, m[3]]; }); return l.map((x, i) => [i + 1, i + 1, x]); }
A.tSave = d => { const n = $('#tn').value.trim(), src = $('#tr').value, r = parseTable(src); if (!n || r.length < 2) return toast('It needs a name and at least two lines.'); if (r.some(x => x[1] < x[0])) return toast('One of the ranges runs backwards.'); const t = C.tables.find(x => x.id === d.id); if (t) Object.assign(t, { n, src, r }); else C.tables.push({ id: 'my-' + uid(), n, src, r, g: 'Yours' }); closeSheet(); save(); draw(); };
A.tDel = d => { C.tables = C.tables.filter(x => x.id !== d.id); closeSheet(); save(); draw(); };

// ---------- people & plots ----------
const LISTS = { threads: ['Open questions', 'What are you trying to do or find out? These pull the story along.', 'Who opened the gate?'], people: ['People', 'Everyone with a name.', 'Name'], places: ['Places', 'Anywhere you might come back to.', 'Name'] };
function notesTab() {
  const pills = `<nav class="pills">${btn('Notes', 'notesTo', { v: '' }, ui.gear ? '' : 'on')}${btn('Gear', 'notesTo', { v: 'gear' }, ui.gear ? 'on' : '')}</nav>`;
  // The same text as the gear box on the Character screen, so there is only ever one list.
  if (ui.gear) return `${pills}<section class="card"><h3>Gear</h3><p class="hint">What you carry, in your own words. It never changes a roll. You will find the same text on the Character tab.</p><textarea data-m="hero.gear" rows="16" placeholder="A worn cloak, my mother’s knife, the letter from Whitefall" aria-label="Gear">${esc(C.hero.gear || '')}</textarea></section>`;
  return pills + Object.entries(LISTS).map(([k, [t, h, ph]]) => `<section class="card"><h3>${t}</h3><p class="hint">${h}</p>${C[k].map((x, i) => `<div class="ln ${x.done ? 'done' : ''}"><button class="tick ${x.done ? 'on' : ''}" data-a="lDone" data-k="${k}" data-i="${i}" aria-pressed="${!!x.done}" aria-label="${k === 'people' ? 'Gone or dead' : 'Finished'}">${x.done ? icon('check') : ''}</button><div><input data-m="${k}.${i}.n" value="${esc(x.n)}" aria-label="Name"><textarea data-m="${k}.${i}.note" rows="${x.note ? 2 : 1}" placeholder="Notes" aria-label="Notes">${esc(x.note || '')}</textarea></div>${btn(icon('x'), 'lDel', { k, i }, 'dot')}</div>`).join('')}<form class="with" data-f="${k}"><input id="new-${k}" placeholder="${ph}" aria-label="Add to ${t}"><button>${icon('plus')} Add</button></form>${k === 'people' ? `<div class="row">${btn(icon('dice') + ' Someone new', 'person')}</div>` : k === 'threads' && C.threads.filter(x => !x.done).length > 1 ? `<div class="row">${btn(icon('dice') + ' Pick one at random', 'lPick')}</div>` : ''}</section>`).join('') + `<section class="card"><h3>Loose notes</h3><textarea data-m="loose" rows="8" aria-label="Loose notes">${esc(C.loose || '')}</textarea></section>`;
}
A.notesTo = d => { ui.gear = d.v === 'gear'; setTab('notes'); };
A.lDone = d => { const x = C[d.k][d.i]; x.done = !x.done; save(); draw(); }; A.lDel = d => { C[d.k].splice(+d.i, 1); save(); draw(); toast('Removed. Undo brings it back.'); };
A.lPick = () => { const x = pick(C.threads.filter(x => !x.done)); sheet('This one comes back', `<div class="big"><p>${esc(x.n)}</p></div><p class="hint">How does it show up right now?</p>`); };

// ---------- sketchbook ----------
const PENS = ['#1d1b1a', '#a3231c', '#1f5f7a', '#3c6b35', '#8a6a2f'], STAMPS = { house: 'M-16 14V-4L0-18 16-4V14zM-4 14V2H4V14', camp: 'M-18 14L0-16 18 14zM-6 14L0 2 6 14', skull: 'M-13-2a13 13 0 1126 0c0 6-4 7-4 11H-9c0-4-4-5-4-11zM-6-1h.1M6-1h.1M-4 15v-5M4 15v-5M0 15v-5', door: 'M-9 16V-14H9V16zM4 1h.1', tree: 'M0 16V4M-12 4L0-18 12 4z', cross: 'M-12-12L12 12M12-12L-12 12', star: 'M0-16L4-5 16-5 6 3 10 15 0 8-10 15-6 3-16-5-4-5z', stairs: 'M-15 13V5H-5V-3H5V-11H15' };
const SK = {
  doc: null, tool: 'pen', col: 0, w: 3, pen: false, VW: 1600, VH: 1150,
  async init() { const cv = $('#cv'); if (!cv) return; if (!SK.doc) { let d; try { d = await DB.get('sketch', C.id); } catch { toast('Sketches cannot be saved on this device.'); } SK.doc = d || { pages: [{ n: 'Map', s: [] }], cur: 0 }; } if (!$('#cv')) return; SK.size(); SK.bar(); cv.onpointerdown = SK.down; cv.onclick = SK.label; cv.onpointermove = SK.move; cv.onpointerup = cv.onpointercancel = SK.up; },
  size() { const cv = $('#cv'), r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); if (!r.width) return; cv.width = r.width * d; cv.height = r.width * SK.VH / SK.VW * d; SK.k = cv.width / SK.VW; SK.all(); },
  page: () => SK.doc.pages[SK.doc.cur],
  stroke(x, s) { x.save(); x.scale(SK.k, SK.k); x.lineCap = x.lineJoin = 'round'; x.strokeStyle = x.fillStyle = PENS[s.c]; if (s.st) { x.translate(s.x, s.y); x.scale(1.9, 1.9); x.lineWidth = 2; x.stroke(new Path2D(STAMPS[s.st])); } else if (s.tx) { x.font = '600 34px Georgia, serif'; x.fillText(s.tx, s.x, s.y); } else { const p = s.p; x.lineWidth = s.w; x.beginPath(); x.moveTo(p[0], p[1]); if (p.length === 2) x.lineTo(p[0] + .1, p[1]); for (let i = 2; i < p.length - 2; i += 2) x.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2); if (p.length > 2) x.lineTo(p[p.length - 2], p[p.length - 1]); x.stroke(); } x.restore(); },
  all() { const cv = $('#cv'), x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height); for (const s of SK.page().s) SK.stroke(x, s); },
  at(e) { const r = $('#cv').getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * SK.VW), Math.round((e.clientY - r.top) / r.height * SK.VH)]; },
  down(e) { if (e.pointerType === 'pen') SK.pen = true; if (SK.pen && e.pointerType === 'touch') return; e.preventDefault(); const [x, y] = SK.at(e);
    if (SK.tool in STAMPS) { SK.page().s.push({ st: SK.tool, c: SK.col, x, y }); SK.all(); return SK.store(); } if (SK.tool === 'text') { SK.tx = [x, y]; SK.ask = true; return; }
    try { e.target.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } SK.id = e.pointerId; if (SK.tool === 'rub') return SK.rub(x, y); SK.cur = { c: SK.col, w: SK.w, p: [x, y] }; SK.page().s.push(SK.cur); SK.all(); },
  // Opened on click, the last event of a tap: any earlier and that click closes the window again.
  label() { if (!SK.ask) return; SK.ask = false; sheet('Label', `<label>Text<input id="lbl" maxlength="60"></label><div class="row end">${btn('Place it', 'skText', {}, 'main')}</div>`); },
  move(e) { if (e.pointerId !== SK.id) return; const l = e.getCoalescedEvents?.() || []; for (const v of l.length ? l : [e]) { const [x, y] = SK.at(v); if (SK.tool === 'rub') SK.rub(x, y); else if (SK.cur) { const p = SK.cur.p; if (Math.hypot(x - p[p.length - 2], y - p[p.length - 1]) > 2.5) p.push(x, y); } } if (SK.cur) SK.all(); },
  up(e) { if (e.pointerId !== SK.id) return; if (e.type === 'pointerup') SK.move(e); SK.id = SK.cur = null; SK.store(); },
  rub(x, y) { const l = SK.page().s, n = l.length; SK.page().s = l.filter(s => s.p ? !s.p.some((v, i) => i % 2 === 0 && Math.hypot(v - x, s.p[i + 1] - y) < 24) : Math.hypot(s.x - x, s.y - y) > 40); if (SK.page().s.length !== n) SK.all(); },
  store() { DB.put('sketch', C.id, SK.doc).catch(() => toast('The sketch could not be saved. The device may be full.')); },
  bar() { $('#skbar').innerHTML = `<div class="row">${SK.doc.pages.map((p, i) => btn(esc(p.n), 'skPage', { i }, i === SK.doc.cur ? 'on' : '')).join('')}${btn(icon('plus') + ' Page', 'skNew')}</div><div class="row">${[['pen', 'Pen'], ['rub', 'Eraser'], ['text', 'Label']].map(t => btn(t[1], 'skTool', { t: t[0] }, SK.tool === t[0] ? 'on' : '')).join('')}${PENS.map((c, i) => `<button class="ink ${SK.col === i ? 'on' : ''}" style="--c:${c}" data-a="skCol" data-i="${i}" aria-label="${['Black', 'Red', 'Blue', 'Green', 'Brown'][i]} ink"></button>`).join('')}${[[3, 'Thin'], [9, 'Thick']].map(w => btn(w[1], 'skW', { w: w[0] }, SK.w === w[0] ? 'on' : '')).join('')}</div><div class="row">${Object.entries(STAMPS).map(([k, p]) => `<button class="stamp ${SK.tool === k ? 'on' : ''}" data-a="skTool" data-t="${k}" aria-label="${k} stamp"><svg viewBox="-22 -22 44 44"><path d="${p}"/></svg></button>`).join('')}${btn('Undo stroke', 'skUndo')}${btn('Rename', 'skName')}${btn('Clear page', 'skClear', {}, 'danger')}</div>`; }
};
const mapTab = () => { const pills = `<nav class="pills">${btn('The Ironlands', 'mapTo', { v: 'land' }, S.draw ? '' : 'on')}${btn('Sketchbook', 'mapTo', { v: 'draw' }, S.draw ? 'on' : '')}</nav>`; return !S.draw ? pills + '<div id="mapland"></div>' : `${pills}<p class="hint">Draw maps or write by hand, with a finger or a pen. Once you use a pen, touches are ignored so you can rest your palm.</p><div id="skbar"></div><canvas id="cv" aria-label="Sketch page"></canvas>`; };
A.skTool = d => { SK.tool = d.t; SK.bar(); }; A.skCol = d => { SK.col = +d.i; if (SK.tool === 'rub') SK.tool = 'pen'; SK.bar(); }; A.skW = d => { SK.w = +d.w; SK.bar(); };
A.skUndo = () => { SK.page().s.pop(); SK.all(); SK.store(); }; A.skPage = d => { SK.doc.cur = +d.i; SK.bar(); SK.all(); SK.store(); }; A.skNew = () => { SK.doc.pages.push({ n: 'Page ' + (SK.doc.pages.length + 1), s: [] }); SK.doc.cur = SK.doc.pages.length - 1; SK.bar(); SK.all(); SK.store(); };
A.skText = () => { const t = $('#lbl').value.trim(); closeSheet(); if (t) { SK.page().s.push({ tx: t, c: SK.col, x: SK.tx[0], y: SK.tx[1] }); SK.all(); SK.store(); } };
A.skName = () => sheet('Rename page', `<label>Name<input id="pn" value="${esc(SK.page().n)}"></label><div class="row end">${SK.doc.pages.length > 1 ? btn('Delete page', 'skDel', {}, 'danger') : ''}${btn('Save', 'skNameGo', {}, 'main')}</div>`); A.skNameGo = () => { SK.page().n = $('#pn').value.trim() || SK.page().n; closeSheet(); SK.bar(); SK.store(); };
A.skDel = () => { SK.doc.pages.splice(SK.doc.cur, 1); SK.doc.cur = 0; closeSheet(); SK.bar(); SK.all(); SK.store(); }; A.skClear = () => confirmBox('Clear this page?', 'Everything drawn on it will go.', 'Clear it', () => { SK.page().s = []; SK.all(); SK.store(); });

// ---------- rulebooks ----------
const Books = {
  list: LS.get('sr:books', []), doc: null, id: null, zoom: 1, view: null,
  keep() { LS.set('sr:books', Books.list); }, cur: () => Books.list.find(b => b.id === Books.id),
  async lib() { if (!Books.pdf) { Books.pdf = await import('./lib/pdf.min.mjs'); Books.pdf.GlobalWorkerOptions.workerSrc = './lib/pdf.worker.min.mjs'; } return Books.pdf; },
  async show() { if (C.book && Books.list.some(b => b.id === C.book)) { try { await Books.load(C.book); } catch { if ($('#pdfmsg')) $('#pdfmsg').textContent = 'This PDF could not be opened. Remove it and add it again.'; } } },
  async load(id) { const L = await Books.lib(); if (Books.id !== id || !Books.doc) { const b = await DB.get('books', id); if (!b) throw Error('missing'); Books.doc?.destroy(); Books.doc = await openPdf(L, b); Books.id = id; Books.zoom = 1; } Books.shown = false; const m = Books.cur(), box = $('#pdfbox'); m.pages = Books.doc.numPages; Books.keep(); if (!box) return;
    if ($('#pdfmsg')) $('#pdfmsg').textContent = '';
    Books.view = new Pages(box, Books.doc, { zoom: Books.zoom, draw: Books.draw, moved: Books.moved }); await Books.view.start(m.at || [m.page || 1, 0]); },
  // The page being read, and the exact spot on it, are remembered for each book.
  moved(n, at) { const m = Books.cur(); if (!m) return; const turned = m.page !== n; m.page = n; m.at = at; clearTimeout(Books.later); Books.later = setTimeout(Books.keep, 400); if (turned || !Books.shown) Books.label(); Books.shown = true; },
  label() { const m = Books.cur(), i = $('#pdfpg'); if (!m || !i) return; if (document.activeElement !== i) i.value = m.page; $('#pdfof').textContent = `of ${m.pages}`; $('#pdfmark').textContent = m.marks?.some(x => x.p === m.page) ? 'Marked' : 'Mark page'; Bars.draw(); },
  page(n) { if (Books.view?.on) Books.view.go(n); },
  async draw(page, el, width, task) { const { cv, big } = Pages.canvas(page, width); await task(page.render({ canvasContext: cv.getContext('2d'), viewport: big })); el.replaceChildren(cv); }
};
const readable = () => Books.list.find(x => x.id === C.book);
function bookTab() {
  const b = readable();
  return `${b ? slimBar + '<div class="banner">' : ''}<div class="row shelf">${Books.list.filter(x => x.kind !== 'sheet' || x.id === C.book).map(x => btn(esc(x.n), 'bkOpen', { id: x.id }, x.id === C.book ? 'on' : '')).join('')}${btn(icon('plus') + ' Add a PDF', 'addBook')}</div>${b ? `<div class="pdfbar row">${btn(icon('prev'), 'pg', { n: -1 }, 'sq')}<input id="pdfpg" type="number" inputmode="numeric" min="1" value="${b.page || 1}" aria-label="Page"><span id="pdfof">of ${b.pages || '…'}</span>${btn(icon('next'), 'pg', { n: 1 }, 'sq')}${btn(icon('minus'), 'pz', { n: -.25 }, 'sq')}${btn(icon('plus'), 'pz', { n: .25 }, 'sq')}<button id="pdfmark" data-a="pmark">Mark page</button>${btn('Find', 'pfind')}${btn('Contents', 'pcont')}${fullBtn()}</div></div><p id="pdfmsg" class="hint">Opening…</p><div id="pdfbox"></div>` : `<section class="card"><h2>Your rulebook</h2><p>Add your Ironsworn PDF to read it beside your game. Each move then gets a button that finds it in the book.</p><p>You can learn and play without it. The official wording of every move, asset and foe is already in the app.</p><div class="row">${btn(icon('plus') + ' Add the rulebook PDF', 'addBook', {}, 'main')}${btn('Go to the lessons', 'tab', { t: 'learn' })}</div></section>`}`;
}
// On Android, a file can also arrive from another app: Share, or Open with.
window.onIncoming = async () => {
  const name = window.Native?.incoming?.(); if (!name) return; toast('Opening the file…');
  let buf = null; try { const r = await fetch('incoming?' + Date.now()); if (r.ok) buf = await r.arrayBuffer(); } catch { /* handled below */ }
  if (!buf) return toast('That file could not be read.'); if (isPdf(buf)) return addPdf(name, buf); restoreText(new TextDecoder().decode(buf));
};
window.noPicker = pdf => sheet('Use your Files app', `<p>This tablet has no file picker for apps to use, but there is another way in.</p><ol><li>Open your tablet’s <b>Files</b> app.</li><li>Find the ${pdf ? 'PDF' : 'backup. The app saves them in Downloads, in the Solo RPG folder'}.</li><li>Hold it, then choose <b>Share</b> or <b>Open with</b>, and pick <b>Solo RPG table</b>.</li></ol>`);
A.bkOpen = d => { C.book = d.id; save(); setTab('book'); }; A.bkDel = d => confirmBox('Remove this PDF?', 'It is only removed from this app. Your original file is not touched.', 'Remove it', () => { dropPdf(d.id); C.book = ''; save(); setTab('book'); });
A.pg = d => Books.page((Books.cur()?.page || 1) + +d.n); A.pz = d => { if (!Books.doc || !Books.cur()) return; Books.zoom = Books.view.zoom = clamp(Books.zoom + +d.n, 1, 3); Books.view.refresh(); }; A.pgo = d => { closeSheet(); Books.page(+d.p); };
A.pmark = () => { const m = Books.cur(); if (!m) return; m.marks ||= []; const i = m.marks.findIndex(x => x.p === m.page); if (i >= 0) { m.marks.splice(i, 1); Books.keep(); return Books.label(); } sheet('Mark this page', `<label>What is on it?<input id="mk" placeholder="Combat rules"></label><div class="row end">${btn('Mark it', 'pmarkGo', {}, 'main')}</div>`); };
A.pmarkGo = () => { const m = Books.cur(); m.marks.push({ p: m.page, n: $('#mk').value.trim() || 'Page ' + m.page }); m.marks.sort((a, b) => a.p - b.p); Books.keep(); closeSheet(); Books.label(); };
A.pcont = async () => { if (!Books.doc) return; const m = Books.cur(), out = []; const o = (await Books.doc.getOutline()) || []; const go = async (l, d) => { for (const x of l) { if (out.length > 300) return; try { const dest = typeof x.dest === 'string' ? await Books.doc.getDestination(x.dest) : x.dest; if (dest) out.push([x.title, await Books.doc.getPageIndex(dest[0]) + 1, d]); } catch { /* broken link in the PDF */ } if (d < 1 && x.items) await go(x.items, d + 1); } }; await go(o, 0);
  sheet('Contents', `${m.marks?.length ? `<h3>Your marked pages</h3><div class="toc">${m.marks.map(x => btn(`${esc(x.n)}<i>${x.p}</i>`, 'pgo', { p: x.p })).join('')}</div>` : ''}<h3>From the book</h3><div class="toc">${out.map(x => btn(`${esc(x[0])}<i>${x[1]}</i>`, 'pgo', { p: x[1] }, x[2] ? 'in' : '')).join('') || '<p class="hint">This PDF has no list of contents. Mark the pages you use most.</p>'}</div><div class="row">${btn('Remove this PDF from the app', 'bkDel', { id: m.id }, 'danger')}</div>`); };
A.pfind = () => sheet('Find in the book', `<form class="with" data-f="pfind"><input id="pq" placeholder="grapple" aria-label="Word to find"><button class="main">Find</button></form><div id="pres" class="toc"></div>`);
let findRun = 0;
async function findInBook(q) { const run = ++findRun, box = $('#pres'); let hits = 0; box.innerHTML = '<p class="hint" id="pst"></p>'; q = q.toLowerCase(); for (let i = 1; i <= Books.doc.numPages && hits < 80; i++) { if (run !== findRun || !$('#pst')) return; if (i % 5 === 1) $('#pst').textContent = `Looking at page ${i} of ${Books.doc.numPages}…`; const t = (await (await Books.doc.getPage(i)).getTextContent()).items.map(x => x.str).join(' ').replace(/\s+/g, ' '), k = t.toLowerCase().indexOf(q); if (k >= 0) { hits++; box.insertAdjacentHTML('beforeend', btn(`<span>${esc(t.slice(Math.max(0, k - 40), k + q.length + 50))}</span><i>${i}</i>`, 'pgo', { p: i })); } } if ($('#pst')) $('#pst').textContent = hits ? `Found on ${hits} page${hits === 1 ? '' : 's'}.` : 'Not found. If the book is a scan, its words cannot be searched.'; }

// ---------- wiring ----------
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const f = A[b.dataset.a]; if (f) Promise.resolve(f({ ...b.dataset }, b)).catch(err => { console.error(err); toast('Something went wrong with that. Undo, or try again.'); }); });
document.addEventListener('input', e => { const t = e.target; if (t.id === 'pen') { C.draft = t.value; return saveSoon(); } if (t.id === 'find') { ui.q = t.value; return drawLog(); } if (t.dataset.m) { const ks = t.dataset.m.split('.'), l = ks.pop(); let o = C; for (const k of ks) o = o[k]; o[l] = t.dataset.num ? +t.value || 0 : t.value; if (['hero.name', 'name'].includes(t.dataset.m)) $('#ttl').textContent = C.hero.name || C.name || 'New character'; saveSoon(); } });
document.addEventListener('change', e => { const t = e.target; if (t.dataset.c && A[t.dataset.c]) A[t.dataset.c]({ ...t.dataset }, t); if (t.id === 'pdfpg') Books.page(+t.value || 1); });
document.addEventListener('submit', e => { const f = e.target.dataset.f; if (!f) return; e.preventDefault(); if (f === 'pfind') { const q = $('#pq').value.trim(); if (q && Books.doc) findInBook(q); return; } const i = $('#new-' + f), v = i.value.trim(); if (!v) return; C[f].push({ id: uid(), n: v, note: '' }); save(); draw(); $('#new-' + f).focus(); });
document.addEventListener('toggle', e => { const d = e.target; if (d.dataset?.k) { ui.open.delete(d.dataset.k); ui.open.delete('!' + d.dataset.k); ui.open.add((d.open ? '' : '!') + d.dataset.k); } }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target.id === 'pen') A.note(); });
// While something on a sheet is being typed in, a button to close the keyboard stands where the dice are.
const typingSoon = () => setTimeout(() => $('.play')?.classList.toggle('typing', Sheets.typing()));
for (const n of ['focusin', 'focusout']) addEventListener(n, typingSoon);
// Closing the keyboard with its own key or the back button finishes the writing too.
const kb = { w: 0, tall: 0, h: 0 };
function kbCheck() { const w = innerWidth, h = innerHeight; if (w !== kb.w) Object.assign(kb, { w, tall: h, h }); kb.tall = Math.max(kb.tall, h); const shut = kb.h < kb.tall - 120 && h > kb.tall - 40; kb.h = h; if (shut && Sheets.typing()) A.shOk(); }
kbCheck();
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { kbCheck(); if (!C) return; if ($('#cv') && SK.doc) SK.size(); if ($('#mapbox')) MAP.size(); const v = Pages.live; if (v?.on && Math.abs(v.box.clientWidth - v.wide) > 2) v.refresh(); else if (v?.on) { v.update(); Sheets.reveal(); } }, 250); });
// The Android back button: close what is open, then step back towards the shelf.
window.onBack = () => { if ($('#owndice').classList.contains('open')) return true; if (closeSheet()) return true; if (C && $('.play.full')) { A.full(); return true; } if (C && ui.tab !== 'play') { setTab('play'); return true; } if (C) { A.home(); return true; } return false; };
document.documentElement.classList.toggle('big', S.big);
home();
if (window.Native?.ready) { Native.ready(); onIncoming(); }
if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.Native) navigator.serviceWorker.register('sw.js').catch(() => {});
