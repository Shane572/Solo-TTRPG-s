'use strict';
// Screens: the shelf, the play table, dice tray, tables, notes, sketchbook and PDF reader.
const ORDER = ['breathless', 'ironsworn', 'firelights', 'book'];
const TABS = [['story', 'Story'], ['play', 'Now'], ['sheet', 'Character'], ['tables', 'Oracle'], ['notes', 'People & plots'], ['map', 'Map'], ['book', 'Book']];

// ---------- shelf ----------
function home() {
  C = null; undoStack = []; lastJson = ''; document.body.dataset.game = 'home'; document.title = 'Solo RPG table';
  const go = index.filter(x => G[x.game]);
  $('#app').innerHTML = `<main class="home"><header><h1>What will you play tonight?</h1><div class="row">${btn('New to this? Start here', 'learn')}${btn('Restore a backup', 'restore')}</div></header><div id="upd"></div>
  ${go.length ? `<section class="cont" aria-label="Your stories">${go.map(x => `<div class="save" data-g="${x.game}"><button data-a="open" data-id="${x.id}"><b>${esc(x.name || G[x.game].name)}</b><span>${esc([x.hero, x.sub].filter(Boolean).join('. ') || G[x.game].name)}</span><small>${when(x.updated)}</small></button><button class="dot" data-a="saveMenu" data-id="${x.id}" aria-label="Options for ${esc(x.name)}">${icon('more')}</button></div>`).join('')}</section>` : ''}
  <section class="posters">${ORDER.map(k => { const g = G[k]; return `<button class="poster" data-a="about" data-g="${k}">${ART[k]}<span class="cap"><b>${g.name}</b><em>${g.tag}</em><span>${g.short}</span></span></button>`; }).join('')}</section></main>`; drawUpd();
}
// ---------- updates (the Android app finds and installs them, this only shows it) ----------
let U = { s: 'idle' };
const updText = () => ({ checking: 'Checking…', latest: 'You have the latest version.', available: `Version ${U.build} is ready. ${(U.size / 1048576).toFixed(1)} MB.`, downloading: `Downloading… ${U.p}%`, waiting: 'Tap Update when Android asks. The app closes to update, so open it again after. Your stories stay.', failed: esc(U.msg || '') })[U.s] || 'The app looks for a new version when it opens.';
const updBtn = () => U.build && ['available', 'waiting', 'failed'].includes(U.s) ? btn(U.s === 'available' ? 'Update' : 'Try again', 'updGo', {}, 'main') : '';
function drawUpd() { const h = $('#upd'), m = $('#updrow'); if (h) h.innerHTML = updBtn() || U.s === 'downloading' ? `<b>Update available</b><span>${updText()}</span>${updBtn()}` : ''; if (m) m.innerHTML = `<span><b>Version ${Native.build()}</b><small>${updText()}</small></span>${updBtn() || btn('Check for updates', 'updCheck')}`; }
window.onUpdate = o => { U = o; drawUpd(); };
A.updCheck = () => Native.checkUpdate(); A.updGo = () => { if (C) save(); Native.installUpdate(); };
A.about = d => { const g = G[d.g]; sheet(g.name, `<p class="hint">By ${esc(g.by)}</p><p>${g.about}</p><p>${g.time}</p>${d.g === 'book' ? '' : `<label>Name this story<input id="nn" value="${esc(g.name)}"></label>`}<div class="row end">${btn('Start a new story', 'newGame', { g: d.g }, 'main big-btn')}</div><details class="sect"><summary>Credits and licence</summary><p class="hint">${esc(g.credit)}</p></details>`); };
A.newGame = d => { const nm = $('#nn')?.value.trim() || G[d.g].name; closeSheet(); C = { id: uid(), game: d.g, name: nm, created: Date.now(), hero: { name: '' }, log: [], people: [], threads: [], places: [], tables: [], favs: ['1d6', '2d6', '1d20', '1d100'], askq: '', draft: '' }; G[d.g].create(); lastJson = ''; undoStack = []; save(); enter(); };
A.open = d => { const c = LS.get('sr:c:' + d.id); if (!c) return toast('That story could not be read.'); C = c; lastJson = JSON.stringify(C); undoStack = []; if (C.fl?.hold?.length) { C.fl.disc.push(...C.fl.hold); C.fl.hold = []; } enter(); };
A.saveMenu = d => { const x = index.find(i => i.id === d.id); sheet(x.name || 'Story', `<label>Name<input id="rnm" value="${esc(x.name)}"></label><div class="row">${btn('Save name', 'rename', d, 'main')}${btn('Delete this story', 'delGame', d, 'danger')}</div>`); };
A.rename = d => { const c = LS.get('sr:c:' + d.id), x = index.find(i => i.id === d.id); c.name = x.name = $('#rnm').value.trim() || x.name; LS.set('sr:c:' + d.id, c); LS.set('sr:index', index); closeSheet(); home(); };
A.delGame = d => confirmBox('Delete this story?', 'The journal, character and maps go with it. This cannot be undone.', 'Delete it', () => { LS.del('sr:c:' + d.id); index = index.filter(i => i.id !== d.id); LS.set('sr:index', index); DB.del('sketch', d.id).catch(() => {}); home(); });
A.home = () => { save(); closeSheet(); home(); };

// ---------- the table ----------
function enter() {
  document.body.dataset.game = C.game; ui.tab = 'play'; ui.q = ''; ui.filter = 'all'; ui.stick = true; ui.shown = 120; SK.doc = null;
  $('#app').innerHTML = `<div class="play"><header class="top"><button data-a="home" class="sq" aria-label="Back to the shelf">${icon('back')}</button><div class="who"><b id="ttl"></b><small id="sub"></small></div><div id="meters"></div><button data-a="undo" class="sq" aria-label="Undo">${icon('undo')}</button><button data-a="menu" class="sq" aria-label="Menu">${icon('menu')}</button></header>
  <section class="story" aria-label="Story"><div class="tools"><input id="find" type="search" placeholder="Search the journal" aria-label="Search the journal"><button data-a="filter" id="fil">Hide rolls</button><button data-a="scene">${icon('plus')} Scene</button></div><div id="log"></div><div class="pen"><textarea id="pen" rows="2" placeholder="Write what happens…" aria-label="Write what happens"></textarea><div class="row"><button data-a="spur" class="quiet">I’m stuck</button><button class="main" data-a="note">${icon('pen')} Add to journal</button></div></div></section>
  <section class="panel" id="panel" aria-live="off"></section>
  <nav class="tabs" aria-label="Sections">${TABS.map(([k, n]) => `<button data-a="tab" data-t="${k}">${n}</button>`).join('')}</nav><button class="fab" data-a="tray" aria-label="Dice">${icon('dice')}</button></div>`;
  $('#pen').value = C.draft || ''; draw(); $('#panel').scrollTop = 0;
}
function draw() {
  if (!C) return home(); const g = G[C.game];
  $('#ttl').textContent = C.hero.name || C.name || g.name; $('#sub').textContent = C.scene || (C.hero.name ? C.name : g.tag); $('#meters').innerHTML = g.top(C);
  drawLog(); if (ui.stick) { ui.stick = false; const l = $('#log'); l.scrollTop = l.scrollHeight; }
  drawPanel();
}
function setTab(t) { ui.tab = t; const p = $('.play'); if (!p) return; drawPanel(true); }
function drawPanel(fresh) {
  const p = $('#panel'), g = G[C.game], y = p.scrollTop; $('.play').dataset.tab = ui.tab;
  for (const b of document.querySelectorAll('.tabs button')) b.setAttribute('aria-current', b.dataset.t === ui.tab);
  const t = ui.tab === 'story' ? (ui.last || 'play') : ui.tab; if (ui.tab !== 'story') ui.last = ui.tab;
  if (t === 'book' && !fresh && $('#pdf')) return; if (t === 'map' && !fresh && $('#cv') && !g.map) return;
  p.dataset.t = t; p.innerHTML = { play: g.play, sheet: g.sheet, tables: tablesTab, notes: notesTab, map: mapTab, book: bookTab }[t]();
  p.scrollTop = fresh ? 0 : y; $('.reg.cur')?.scrollIntoView({ block: 'nearest', inline: 'center' }); if (fresh) p.scrollTop = 0; if (t === 'map') SK.init(); if (t === 'book') Books.show();
}
A.tab = d => { closeSheet(); setTab(d.t); };
A.filter = () => { ui.filter = ui.filter === 'all' ? 'w' : 'all'; $('#fil').textContent = ui.filter === 'all' ? 'Hide rolls' : 'Show rolls'; drawLog(); };
const SPUR = ['What can you smell or hear?', 'What do you almost say?', 'What are you afraid is true?', 'What small thing goes right?', 'What has changed since you were last here?', 'Who would you tell about this?', 'What are you hiding?', 'What does this place remind you of?', 'What would make this worse?', 'What do you take with you?', 'What do you want, right now, more than being safe?'];
A.spur = () => sheet('When you are stuck', `<div class="big"><p>${pick(SPUR)}</p></div><p>One line is plenty. Fragments are fine. You can also skip it and just roll.</p><div class="row end">${btn('Another question', 'spur')}${btn('Two random words', 'spark', { t: 'classic/oracles/action_and_theme/action,classic/oracles/action_and_theme/theme', h: 'Two words' })}${btn('Write', 'writeUp', {}, 'main')}</div>`);
A.menu = () => sheet('Menu', `<div class="opts long">${[['learn', 'How solo games work', 'The basics, with an example of play'], ['exportMd', 'Save the journal', 'A text file you can read, print or share'], ['backup', 'Back up this story', 'Everything, so you can restore it on any device']].map(x => `<button data-a="${x[0]}"><b>${x[1]}</b><span>${x[2]}</span></button>`).join('')}</div><h3>Settings</h3>${[['own', 'I’ll roll my own dice', 'The app asks for the numbers instead of rolling'], ['coach', 'Show beginner tips', 'Short explanations on the Now screen'], ['big', 'Bigger text', '']].map(x => `<button class="chk ${S[x[0]] ? 'on' : ''}" data-a="set" data-k="${x[0]}" aria-pressed="${!!S[x[0]]}"><i>${S[x[0]] ? icon('check') : ''}</i><span>${x[1]}${x[2] ? `<small>${x[2]}</small>` : ''}</span></button>`).join('')}${window.Native?.build ? '<h3>App</h3><div id="updrow"></div>' : ''}<details class="sect"><summary>Credits and licence</summary><p class="hint">${esc(G[C.game].credit)}</p><p class="hint">PDF reader: PDF.js by Mozilla, Apache License 2.0.</p></details><p class="hint">Stories live only on this device. Back up the ones you care about.</p>`), window.Native?.build && drawUpd();
A.set = d => { S[d.k] = !S[d.k]; saveSettings(); document.documentElement.classList.toggle('big', S.big); A.menu(); draw(); };

// ---------- dice tray ----------
let tray = { f: '', out: null };
const FACES = [4, 6, 8, 10, 12, 20, 100];
A.tray = () => { sheet('Dice', `<div class="tray">${FACES.map(s => `<button data-a="dAdd" data-s="${s}">${die(s, s === 100 ? '%' : s)}</button>`).join('')}</div><label>Your roll<div class="with"><input id="df" value="${esc(tray.f)}" placeholder="Tap dice above, or type 2d6+3" autocapitalize="off" autocomplete="off">${btn('Clear', 'dClr')}</div></label><div class="row">${btn('+1', 'dMod', { n: 1 })}${btn('−1', 'dMod', { n: -1 })}${btn('Keep highest', 'dKeep', { k: 'kh1' })}${btn('Keep lowest', 'dKeep', { k: 'kl1' })}${btn('Count sixes', 'dKeep', { k: '>=6' })}</div><div class="row end">${C ? btn('Keep as a favourite', 'dFav') : ''}${btn('Roll', 'dRoll', {}, 'main big-btn')}</div><div id="dout">${tray.out || ''}</div>
  ${C ? `<h3>Favourites</h3><div class="row">${(C.favs || []).map((f, i) => `<span class="fav">${btn(esc(f), 'quick', { f })}${btn(icon('x'), 'dUnfav', { i }, 'dot')}</span>`).join('')}</div><h3>Cards</h3><div class="row">${btn('Draw a card', 'cDraw')}${btn('Shuffle', 'cShuf')}<span class="hint">${(C.deck || []).length || 52} left in the deck</span></div><div id="cout"></div>` : ''}
  <p class="hint">“4d6kh3” rolls four and keeps the best three. “6d6&gt;=6” counts sixes. “1d66” reads two dice as tens and ones.</p>`, { name: 'tray' }); };
const setF = f => { tray.f = f; if ($('#df')) $('#df').value = f; };
A.dAdd = d => { let f = $('#df').value.trim(); const m = f.match(/^(.*?)(\d*)d(\d+)$/i); setF(m && m[3] === d.s ? `${m[1]}${(+m[2] || 1) + 1}d${d.s}` : f ? `${f}+1d${d.s}` : `1d${d.s}`); };
A.dMod = d => { let f = $('#df').value.trim(); if (!f) return; const m = f.match(/^(.*d\d+(?:(?:kh|kl)\d+)?(?:>=?\d+)?)([+-]\d+)?$/i); if (!m) return; const n = (+(m[2] || 0)) + +d.n; setF(m[1] + (n > 0 ? '+' + n : n < 0 ? n : '')); };
A.dKeep = d => { const f = $('#df').value.trim(), m = f.match(/^(\d*d\d+)(?:kh\d+|kl\d+|>=?\d+)?(.*)$/i); if (!m) return toast('Choose some dice first.'); setF(m[1] + d.k + m[2]); };
A.dClr = () => setF(''); A.dFav = () => { const f = $('#df').value.trim(); if (!f) return; C.favs = [...new Set([...(C.favs || []), f])]; save(); tray.f = f; A.tray(); }; A.dUnfav = d => { C.favs.splice(+d.i, 1); save(); A.tray(); };
A.dRoll = async () => { const f = $('#df').value.trim(); tray.f = f; if (!f) return toast('Tap some dice first.'); try { const r = await rollFormula(f); tray.out = `<div class="result">${diceRow(r.shown)}<h3>${r.text}</h3></div>`; if (C) { log({ k: 'roll', h: f, tl: r.text, b: '', dice: r.shown.map(x => ({ s: x.s, v: x.v })) }); save(); draw(); } $('#dout').innerHTML = tray.out; } catch (e) { toast(e.message); } };
A.quick = async d => { tray.f = d.f; if ($('#sheet').dataset.name !== 'tray' || !$('#df')) A.tray(); setF(d.f); await A.dRoll(); };
A.cDraw = () => { if (!C.deck?.length) A.cShuf(); const c = C.deck.pop(), r = { 1: 'Ace', 11: 'Jack', 12: 'Queen', 13: 'King' }[c.slice(1)] || c.slice(1), s = { S: 'spades', H: 'hearts', D: 'diamonds', C: 'clubs' }[c[0]]; log({ k: 'oracle', h: 'Drew a card', b: `${r} of ${s}` }); save(); draw(); $('#cout').innerHTML = `<div class="big"><p>${r} of ${s}</p></div>`; };
A.cShuf = () => { C.deck = []; for (const s of 'SHDC') for (let i = 1; i <= 13; i++) C.deck.push(s + i); shuffle(C.deck); save(); if ($('#cout')) $('#cout').innerHTML = '<p>Shuffled.</p>'; };

// ---------- oracle tab ----------
function tablesTab() {
  const g = G[C.game], gr = g.groups();
  return `${g.ask()}<div class="card"><h3>Quick sparks</h3><p class="hint">For when the answer is not a yes or no.</p><div class="row">${gr[0][1].map(x => { const [h, t] = x.split('|'); return btn(`${icon('dice')} ${h}`, 'spark', { h, t }); }).join('')}${btn(`${icon('dice')} Meet someone`, 'person')}${gr[1] ? btn(gr[1][0], gr[1][1]) : ''}</div></div>
  <div class="card"><h3>Your own tables</h3><p class="hint">Copy a table from a book and roll on it here.</p><div class="row">${C.tables.map(t => `<span class="fav">${btn(esc(t.n), 'tbl', { id: t.id })}${btn(icon('pen'), 'tEdit', { id: t.id }, 'dot')}</span>`).join('')}${btn(icon('plus') + ' New table', 'tEdit')}</div></div>
  ${Object.entries(g.lists()).map(([n, ids]) => sect('t-' + n, esc(n), `<div class="row">${ids.map(id => btn(esc(TBL(id).n), 'tbl', { id })).join('')}</div>`, C.game === 'breathless' && n === 'Breathless')).join('')}`;
}
A.tEdit = d => { const t = C.tables.find(x => x.id === d.id); sheet(t ? 'Edit table' : 'New table', `<label>Name<input id="tn" value="${esc(t?.n || '')}" placeholder="Random encounters"></label><label>One result per line<textarea id="tr" rows="10" placeholder="Nothing stirs\nA wolf, limping\nThree soldiers">${esc(t ? t.src : '')}</textarea></label><p class="hint">Uneven chances? Put the numbers first, like “1-3 Nothing stirs” or “20 The dragon”.</p><div class="row end">${t ? btn('Delete', 'tDel', { id: t.id }, 'danger') : ''}${btn('Save', 'tSave', { id: t?.id || '' }, 'main')}</div>`); };
function parseTable(src) { const l = src.split('\n').map(x => x.trim()).filter(Boolean), rx = /^(\d+)(?:\s*[-–]\s*(\d+))?[.):\s]\s*(.+)$/; if (l.length && l.every(x => rx.test(x))) return l.map(x => { const m = x.match(rx), a = +m[1] || 100, b = m[2] ? +m[2] || 100 : a; return [a, b, m[3]]; }); return l.map((x, i) => [i + 1, i + 1, x]); }
A.tSave = d => { const n = $('#tn').value.trim(), src = $('#tr').value, r = parseTable(src); if (!n || r.length < 2) return toast('It needs a name and at least two lines.'); if (r.some(x => x[1] < x[0])) return toast('One of the ranges runs backwards.'); const t = C.tables.find(x => x.id === d.id); if (t) Object.assign(t, { n, src, r }); else C.tables.push({ id: 'my-' + uid(), n, src, r, g: 'Yours' }); closeSheet(); save(); draw(); };
A.tDel = d => { C.tables = C.tables.filter(x => x.id !== d.id); closeSheet(); save(); draw(); };
A.person = async () => { const n = await G[C.game].person(), modern = C.game === 'breathless', job = (await rollTable(modern ? 'occupations' : 'classic/oracles/character/role')).text, de = (await rollTable('classic/oracles/character/descriptor')).text, go = (await rollTable('classic/oracles/character/goal')).text, di = (await rollTable('delve/oracles/character/disposition')).text; const p = { id: uid(), n, note: `${job}. ${de}. Seems ${di.toLowerCase()}. Wants to ${go[0].toLowerCase() + go.slice(1)}.` }; A.keepP = () => { C.people.push(p); log({ k: 'sys', h: `Met ${p.n}`, b: p.note }); closeSheet(); save(); draw(); toast(`${p.n} is in People & plots.`); };
  sheet(n, `<div class="who-card"><p><b>${esc(job)}</b></p><p>Strikes you as ${esc(de.toLowerCase())}.</p><p>Towards you: ${esc(di.toLowerCase())}.</p><p>What they really want: ${esc(go.toLowerCase())}.</p></div><p class="hint">You do not have to learn all of this at once. Let it come out as you play.</p><div class="row end">${btn('Someone else', 'person')}${btn('Keep them', 'keepP', {}, 'main')}</div>`); };

// ---------- people & plots ----------
const LISTS = { threads: ['Open questions', 'What are you trying to do or find out? These pull the story along.', 'Who opened the gate?'], people: ['People', 'Everyone with a name.', 'Name'], places: ['Places', 'Anywhere you might come back to.', 'Name'] };
function notesTab() {
  return Object.entries(LISTS).map(([k, [t, h, ph]]) => `<section class="card"><h3>${t}</h3><p class="hint">${h}</p>${C[k].map((x, i) => `<div class="ln ${x.done ? 'done' : ''}"><button class="tick ${x.done ? 'on' : ''}" data-a="lDone" data-k="${k}" data-i="${i}" aria-pressed="${!!x.done}" aria-label="${k === 'people' ? 'Gone or dead' : 'Finished'}">${x.done ? icon('check') : ''}</button><div><input data-m="${k}.${i}.n" value="${esc(x.n)}" aria-label="Name"><textarea data-m="${k}.${i}.note" rows="${x.note ? 2 : 1}" placeholder="Notes" aria-label="Notes">${esc(x.note || '')}</textarea></div>${btn(icon('x'), 'lDel', { k, i }, 'dot')}</div>`).join('')}<form class="with" data-f="${k}"><input id="new-${k}" placeholder="${ph}" aria-label="Add to ${t}"><button>${icon('plus')} Add</button></form>${k === 'people' ? `<div class="row">${btn(icon('dice') + ' Meet someone', 'person')}</div>` : k === 'threads' && C.threads.filter(x => !x.done).length > 1 ? `<div class="row">${btn(icon('dice') + ' Pick one at random', 'lPick')}</div>` : ''}</section>`).join('') + `<section class="card"><h3>Loose notes</h3><textarea data-m="loose" rows="8" aria-label="Loose notes">${esc(C.loose || '')}</textarea></section>`;
}
A.lDone = d => { const x = C[d.k][d.i]; x.done = !x.done; save(); draw(); }; A.lDel = d => { C[d.k].splice(+d.i, 1); save(); draw(); toast('Removed. Undo brings it back.'); };
A.lPick = () => { const x = pick(C.threads.filter(x => !x.done)); sheet('This one comes back', `<div class="big"><p>${esc(x.n)}</p></div><p class="hint">How does it show up right now?</p>`); };

// ---------- sketchbook ----------
const PENS = ['#1d1b1a', '#a3231c', '#1f5f7a', '#3c6b35', '#8a6a2f'], STAMPS = { house: 'M-16 14V-4L0-18 16-4V14zM-4 14V2H4V14', camp: 'M-18 14L0-16 18 14zM-6 14L0 2 6 14', skull: 'M-13-2a13 13 0 1126 0c0 6-4 7-4 11H-9c0-4-4-5-4-11zM-6-1h.1M6-1h.1M-4 15v-5M4 15v-5M0 15v-5', door: 'M-9 16V-14H9V16zM4 1h.1', tree: 'M0 16V4M-12 4L0-18 12 4z', cross: 'M-12-12L12 12M12-12L-12 12', star: 'M0-16L4-5 16-5 6 3 10 15 0 8-10 15-6 3-16-5-4-5z', stairs: 'M-15 13V5H-5V-3H5V-11H15' };
const SK = {
  doc: null, tool: 'pen', col: 0, w: 3, pen: false, VW: 1600, VH: 1150,
  async init() { const cv = $('#cv'); if (!cv) return; if (!SK.doc) { let d; try { d = await DB.get('sketch', C.id); } catch { toast('Sketches cannot be saved on this device.'); } SK.doc = d || { pages: [{ n: 'Map', s: [] }], cur: 0 }; } if (!$('#cv')) return; SK.size(); SK.bar(); cv.onpointerdown = SK.down; cv.onpointermove = SK.move; cv.onpointerup = cv.onpointercancel = SK.up; },
  size() { const cv = $('#cv'), r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); if (!r.width) return; cv.width = r.width * d; cv.height = r.width * SK.VH / SK.VW * d; SK.k = cv.width / SK.VW; SK.all(); },
  page: () => SK.doc.pages[SK.doc.cur],
  stroke(x, s) { x.save(); x.scale(SK.k, SK.k); x.lineCap = x.lineJoin = 'round'; x.strokeStyle = x.fillStyle = PENS[s.c]; if (s.st) { x.translate(s.x, s.y); x.scale(1.9, 1.9); x.lineWidth = 2; x.stroke(new Path2D(STAMPS[s.st])); } else if (s.tx) { x.font = '600 34px Georgia, serif'; x.fillText(s.tx, s.x, s.y); } else { const p = s.p; x.lineWidth = s.w; x.beginPath(); x.moveTo(p[0], p[1]); if (p.length === 2) x.lineTo(p[0] + .1, p[1]); for (let i = 2; i < p.length - 2; i += 2) x.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2); if (p.length > 2) x.lineTo(p[p.length - 2], p[p.length - 1]); x.stroke(); } x.restore(); },
  all() { const cv = $('#cv'), x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height); for (const s of SK.page().s) SK.stroke(x, s); },
  at(e) { const r = $('#cv').getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * SK.VW), Math.round((e.clientY - r.top) / r.height * SK.VH)]; },
  down(e) { if (e.pointerType === 'pen') SK.pen = true; if (SK.pen && e.pointerType === 'touch') return; e.preventDefault(); const [x, y] = SK.at(e);
    if (SK.tool in STAMPS) { SK.page().s.push({ st: SK.tool, c: SK.col, x, y }); SK.all(); return SK.store(); } if (SK.tool === 'text') { SK.tx = [x, y]; return sheet('Label', `<label>Text<input id="lbl" maxlength="60"></label><div class="row end">${btn('Place it', 'skText', {}, 'main')}</div>`); }
    try { e.target.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } SK.id = e.pointerId; if (SK.tool === 'rub') return SK.rub(x, y); SK.cur = { c: SK.col, w: SK.w, p: [x, y] }; SK.page().s.push(SK.cur); SK.all(); },
  move(e) { if (e.pointerId !== SK.id) return; const l = e.getCoalescedEvents?.() || []; for (const v of l.length ? l : [e]) { const [x, y] = SK.at(v); if (SK.tool === 'rub') SK.rub(x, y); else if (SK.cur) { const p = SK.cur.p; if (Math.hypot(x - p[p.length - 2], y - p[p.length - 1]) > 2.5) p.push(x, y); } } if (SK.cur) SK.all(); },
  up(e) { if (e.pointerId !== SK.id) return; if (e.type === 'pointerup') SK.move(e); SK.id = SK.cur = null; SK.store(); },
  rub(x, y) { const l = SK.page().s, n = l.length; SK.page().s = l.filter(s => s.p ? !s.p.some((v, i) => i % 2 === 0 && Math.hypot(v - x, s.p[i + 1] - y) < 24) : Math.hypot(s.x - x, s.y - y) > 40); if (SK.page().s.length !== n) SK.all(); },
  store() { DB.put('sketch', C.id, SK.doc).catch(() => toast('The sketch could not be saved. The device may be full.')); },
  bar() { $('#skbar').innerHTML = `<div class="row">${SK.doc.pages.map((p, i) => btn(esc(p.n), 'skPage', { i }, i === SK.doc.cur ? 'on' : '')).join('')}${btn(icon('plus') + ' Page', 'skNew')}</div><div class="row">${[['pen', 'Pen'], ['rub', 'Eraser'], ['text', 'Label']].map(t => btn(t[1], 'skTool', { t: t[0] }, SK.tool === t[0] ? 'on' : '')).join('')}${PENS.map((c, i) => `<button class="ink ${SK.col === i ? 'on' : ''}" style="--c:${c}" data-a="skCol" data-i="${i}" aria-label="${['Black', 'Red', 'Blue', 'Green', 'Brown'][i]} ink"></button>`).join('')}${[[3, 'Thin'], [9, 'Thick']].map(w => btn(w[1], 'skW', { w: w[0] }, SK.w === w[0] ? 'on' : '')).join('')}</div><div class="row">${Object.entries(STAMPS).map(([k, p]) => `<button class="stamp ${SK.tool === k ? 'on' : ''}" data-a="skTool" data-t="${k}" aria-label="${k} stamp"><svg viewBox="-22 -22 44 44"><path d="${p}"/></svg></button>`).join('')}${btn('Undo stroke', 'skUndo')}${btn('Rename', 'skName')}${btn('Clear page', 'skClear', {}, 'danger')}</div>`; }
};
const mapTab = () => { const g = G[C.game]; return `${g.map ? g.map() : ''}<h3>Sketchbook</h3><p class="hint">Draw maps or write by hand, with a finger or a pen. Once you use a pen, touches are ignored so you can rest your palm.</p><div id="skbar"></div><canvas id="cv" aria-label="Sketch page"></canvas>`; };
A.skTool = d => { SK.tool = d.t; SK.bar(); }; A.skCol = d => { SK.col = +d.i; if (SK.tool === 'rub') SK.tool = 'pen'; SK.bar(); }; A.skW = d => { SK.w = +d.w; SK.bar(); };
A.skUndo = () => { SK.page().s.pop(); SK.all(); SK.store(); }; A.skPage = d => { SK.doc.cur = +d.i; SK.bar(); SK.all(); SK.store(); }; A.skNew = () => { SK.doc.pages.push({ n: 'Page ' + (SK.doc.pages.length + 1), s: [] }); SK.doc.cur = SK.doc.pages.length - 1; SK.bar(); SK.all(); SK.store(); };
A.skText = () => { const t = $('#lbl').value.trim(); closeSheet(); if (t) { SK.page().s.push({ tx: t, c: SK.col, x: SK.tx[0], y: SK.tx[1] }); SK.all(); SK.store(); } };
A.skName = () => sheet('Rename page', `<label>Name<input id="pn" value="${esc(SK.page().n)}"></label><div class="row end">${SK.doc.pages.length > 1 ? btn('Delete page', 'skDel', {}, 'danger') : ''}${btn('Save', 'skNameGo', {}, 'main')}</div>`); A.skNameGo = () => { SK.page().n = $('#pn').value.trim() || SK.page().n; closeSheet(); SK.bar(); SK.store(); };
A.skDel = () => { SK.doc.pages.splice(SK.doc.cur, 1); SK.doc.cur = 0; closeSheet(); SK.bar(); SK.all(); SK.store(); }; A.skClear = () => confirmBox('Clear this page?', 'Everything drawn on it will go.', 'Clear it', () => { SK.page().s = []; SK.all(); SK.store(); });

// ---------- rulebooks ----------
const Books = {
  list: LS.get('sr:books', []), doc: null, id: null, zoom: 1, busy: null,
  keep() { LS.set('sr:books', Books.list); }, cur: () => Books.list.find(b => b.id === Books.id),
  async lib() { if (!Books.pdf) { Books.pdf = await import('./lib/pdf.min.mjs'); Books.pdf.GlobalWorkerOptions.workerSrc = './lib/pdf.worker.min.mjs'; } return Books.pdf; },
  async show() { if (C.book && Books.list.some(b => b.id === C.book)) { try { await Books.load(C.book); } catch { if ($('#pdfmsg')) $('#pdfmsg').textContent = 'This PDF could not be opened. Remove it and add it again.'; } } },
  async load(id) { const L = await Books.lib(); if (Books.id !== id || !Books.doc) { const b = await DB.get('books', id); if (!b) throw Error('missing'); Books.doc?.destroy(); Books.doc = await L.getDocument({ data: new Uint8Array(b.slice(0)), standardFontDataUrl: './lib/standard_fonts/', useSystemFonts: false, isEvalSupported: false }).promise; Books.id = id; } const m = Books.cur(); m.pages = Books.doc.numPages; Books.keep(); await Books.page(m.page || 1); },
  async page(n) {
    if (!Books.doc) return; const m = Books.cur(); m.page = clamp(n, 1, Books.doc.numPages); Books.keep(); const cv = $('#pdf'); if (!cv) return;
    Books.busy?.cancel(); const p = await Books.doc.getPage(m.page); if (!$('#pdfbox')) return; const w = $('#pdfbox').clientWidth, v0 = p.getViewport({ scale: 1 }), dpr = Math.min(2, devicePixelRatio || 1), sc = w / v0.width * Books.zoom, v = p.getViewport({ scale: sc * dpr }); if (!$('#pdf')) return;
    cv.width = v.width; cv.height = v.height; cv.style.width = v.width / dpr + 'px'; Books.busy = p.render({ canvasContext: cv.getContext('2d'), viewport: v }); try { await Books.busy.promise; } catch (e) { if (e.name !== 'RenderingCancelledException') throw e; }
    if ($('#pdfpg')) { $('#pdfpg').value = m.page; $('#pdfof').textContent = `of ${m.pages}`; $('#pdfmark').textContent = m.marks?.some(x => x.p === m.page) ? 'Marked' : 'Mark page'; } if ($('#pdfmsg')) $('#pdfmsg').textContent = '';
  }
};
const readable = () => Books.list.find(x => x.id === C.book);
function bookTab() {
  const b = readable();
  return `<div class="row shelf">${Books.list.map(x => btn(esc(x.n), 'bkOpen', { id: x.id }, x.id === C.book ? 'on' : '')).join('')}${btn(icon('plus') + ' Add a PDF', 'addBook')}${b ? btn('Show the rules summary', 'bkOpen', { id: '' }) : ''}</div>${b ? `<div class="pdfbar row">${btn(icon('prev'), 'pg', { n: -1 }, 'sq')}<input id="pdfpg" type="number" inputmode="numeric" min="1" value="${b.page || 1}" aria-label="Page"><span id="pdfof">of ${b.pages || '…'}</span>${btn(icon('next'), 'pg', { n: 1 }, 'sq')}${btn(icon('minus'), 'pz', { n: -.25 }, 'sq')}${btn(icon('plus'), 'pz', { n: .25 }, 'sq')}<button id="pdfmark" data-a="pmark">Mark page</button>${btn('Find', 'pfind')}${btn('Contents', 'pcont')}</div><p id="pdfmsg" class="hint">Opening…</p><div id="pdfbox"><canvas id="pdf"></canvas></div><div class="row">${btn('Remove this PDF from the app', 'bkDel', { id: b.id }, 'danger')}</div>` : `<div class="rules">${G[C.game].rules()}</div>`}`;
}
A.addBook = () => { const i = $('#file'); i.accept = 'application/pdf,.pdf'; i.value = ''; i.onchange = async () => { const f = i.files[0]; if (f) { toast('Adding the book…'); addPdf(f.name, await f.arrayBuffer().catch(() => null)); } }; i.click(); };
const isPdf = buf => new TextDecoder('latin1').decode(buf.slice(0, 1024)).includes('%PDF');
async function addPdf(name, buf) {
  if (!buf) return toast('That file could not be read.'); if (!isPdf(buf)) return toast('That file is not a PDF.');
  const id = uid(), n = name.replace(/\.pdf$/i, '');
  try { await DB.put('books', id, buf); } catch { return toast('That PDF could not be saved. The device may be out of space.'); }
  Books.list.push({ id, n, page: 1, marks: [] }); Books.keep();
  if (C) { C.book = id; save(); setTab('book'); return toast('Book added.'); }
  sheet('Book added', `<p><b>${esc(n)}</b> is ready to read. Which story is it for?</p><div class="toc">${index.filter(x => G[x.game]).map(x => btn(`<span>${esc(x.name || G[x.game].name)}</span>`, 'bookFor', { id: x.id, b: id })).join('')}${btn('<span>A new story</span>', 'bookFor', { b: id })}</div>`);
}
A.bookFor = d => { closeSheet(); if (d.id) A.open({ id: d.id }); else A.newGame({ g: 'book' }); if (!C) return; C.book = d.b; save(); if (d.id) setTab('book'); };
// On Android, a file can also arrive from another app: Share, or Open with.
window.onIncoming = async () => {
  const name = window.Native?.incoming?.(); if (!name) return; toast('Opening the file…');
  let buf = null; try { const r = await fetch('incoming?' + Date.now()); if (r.ok) buf = await r.arrayBuffer(); } catch { /* handled below */ }
  if (!buf) return toast('That file could not be read.'); if (isPdf(buf)) return addPdf(name, buf); restoreText(new TextDecoder().decode(buf));
};
window.noPicker = pdf => sheet('Use your Files app', `<p>This tablet has no file picker for apps to use, but there is another way in.</p><ol><li>Open your tablet’s <b>Files</b> app.</li><li>Find the ${pdf ? 'PDF' : 'backup. The app saves them in Downloads, in the Solo RPG folder'}.</li><li>Hold it, then choose <b>Share</b> or <b>Open with</b>, and pick <b>Solo RPG table</b>.</li></ol>`);
A.bkOpen = d => { C.book = d.id; save(); setTab('book'); }; A.bkDel = d => confirmBox('Remove this PDF?', 'It is only removed from this app. Your original file is not touched.', 'Remove it', () => { DB.del('books', d.id).catch(() => {}); Books.list = Books.list.filter(b => b.id !== d.id); Books.keep(); if (Books.id === d.id) { Books.doc?.destroy(); Books.doc = Books.id = null; } C.book = ''; save(); setTab('book'); });
A.pg = d => { $('#panel').scrollTop = 0; Books.page((Books.cur()?.page || 1) + +d.n); }; A.pz = d => { Books.zoom = clamp(Books.zoom + +d.n, 1, 3); Books.page(Books.cur().page); }; A.pgo = d => { closeSheet(); $('#panel').scrollTop = 0; Books.page(+d.p); };
A.pmark = () => { const m = Books.cur(); if (!m) return; m.marks ||= []; const i = m.marks.findIndex(x => x.p === m.page); if (i >= 0) { m.marks.splice(i, 1); Books.keep(); return Books.page(m.page); } sheet('Mark this page', `<label>What is on it?<input id="mk" placeholder="Combat rules"></label><div class="row end">${btn('Mark it', 'pmarkGo', {}, 'main')}</div>`); };
A.pmarkGo = () => { const m = Books.cur(); m.marks.push({ p: m.page, n: $('#mk').value.trim() || 'Page ' + m.page }); m.marks.sort((a, b) => a.p - b.p); Books.keep(); closeSheet(); Books.page(m.page); };
A.pcont = async () => { if (!Books.doc) return; const m = Books.cur(), out = []; const o = (await Books.doc.getOutline()) || []; const go = async (l, d) => { for (const x of l) { if (out.length > 300) return; try { const dest = typeof x.dest === 'string' ? await Books.doc.getDestination(x.dest) : x.dest; if (dest) out.push([x.title, await Books.doc.getPageIndex(dest[0]) + 1, d]); } catch { /* broken link in the PDF */ } if (d < 1 && x.items) await go(x.items, d + 1); } }; await go(o, 0);
  sheet('Contents', `${m.marks?.length ? `<h3>Your marked pages</h3><div class="toc">${m.marks.map(x => btn(`${esc(x.n)}<i>${x.p}</i>`, 'pgo', { p: x.p })).join('')}</div>` : ''}<h3>From the book</h3><div class="toc">${out.map(x => btn(`${esc(x[0])}<i>${x[1]}</i>`, 'pgo', { p: x[1] }, x[2] ? 'in' : '')).join('') || '<p class="hint">This PDF has no list of contents. Mark the pages you use most.</p>'}</div>`); };
A.pfind = () => sheet('Find in the book', `<form class="with" data-f="pfind"><input id="pq" placeholder="grapple" aria-label="Word to find"><button class="main">Find</button></form><div id="pres" class="toc"></div>`);
let findRun = 0;
async function findInBook(q) { const run = ++findRun, box = $('#pres'); let hits = 0; box.innerHTML = '<p class="hint" id="pst"></p>'; q = q.toLowerCase(); for (let i = 1; i <= Books.doc.numPages && hits < 80; i++) { if (run !== findRun || !$('#pst')) return; if (i % 5 === 1) $('#pst').textContent = `Looking at page ${i} of ${Books.doc.numPages}…`; const t = (await (await Books.doc.getPage(i)).getTextContent()).items.map(x => x.str).join(' ').replace(/\s+/g, ' '), k = t.toLowerCase().indexOf(q); if (k >= 0) { hits++; box.insertAdjacentHTML('beforeend', btn(`<span>${esc(t.slice(Math.max(0, k - 40), k + q.length + 50))}</span><i>${i}</i>`, 'pgo', { p: i })); } } if ($('#pst')) $('#pst').textContent = hits ? `Found on ${hits} page${hits === 1 ? '' : 's'}.` : 'Not found. If the book is a scan, its words cannot be searched.'; }

// ---------- learning ----------
A.learn = () => sheet('How solo games work', `<p>A tabletop roleplaying game is a story you play instead of read. You decide what one person does. Rules and dice decide what the world does back.</p><p>In a group, one player is the <b>game master</b>, who describes the world and answers questions. Playing alone, an <b>oracle</b> does that job: a table or a die that answers for you. So you get to be surprised.</p>
<h3>What a session looks like</h3><ol><li><b>Set a scene.</b> Where are you, and what do you want?</li><li><b>Say what your character does.</b></li><li><b>Wondering if something is true?</b> Ask the oracle.</li><li><b>Could it go wrong?</b> Roll.</li><li><b>Write down what happened.</b> One line is enough.</li><li>When that situation is settled, set the next scene.</li></ol>
<h3>What it sounds like</h3><blockquote><p>I’m in the pharmacy, in <i>Breathless</i>. I want antibiotics. Is anybody else in here? I say that’s likely, and roll a d8: 1. “No, and”. Nobody, <i>and</i> it has been cleaned out very neatly.</p><p>I check the back room anyway. The door is stuck and I’m making noise, so that’s Bash. My d8 comes up 3: I get through, but it costs me. The shelf comes down with it. Everybody on the street heard that.</p><p>I write: “Someone took everything and swept the floor after. Then I dropped a shelf on it.” Now I have a question I want answered: who sweeps up?</p></blockquote>
<h3>Which one first?</h3><p><b>Breathless</b> is the easiest and takes under an hour. <b>Firelights</b> tells you what to do at each step and has a clear ending. <b>Ironsworn</b> is the deepest, and the one people play for years.</p>
<h3>Advice that helps</h3><ul><li>If two readings are possible, take the more interesting one.</li><li>Give everyone a name. Names turn into plots.</li><li>If you are bored, end the scene. If you are stuck, make something worse.</li><li>You cannot do it wrong. Change any result you do not like, and leave out any subject you do not want.</li></ul>`);

// ---------- wiring ----------
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const f = A[b.dataset.a]; if (f) Promise.resolve(f({ ...b.dataset }, b)).catch(err => { console.error(err); toast('Something went wrong with that. Undo, or try again.'); }); });
document.addEventListener('input', e => { const t = e.target; if (t.id === 'pen') { C.draft = t.value; return saveSoon(); } if (t.id === 'find') { ui.q = t.value; return drawLog(); } if (t.dataset.m) { const ks = t.dataset.m.split('.'), l = ks.pop(); let o = C; for (const k of ks) o = o[k]; o[l] = t.dataset.num ? +t.value || 0 : t.value; if (['hero.name', 'name'].includes(t.dataset.m)) $('#ttl').textContent = C.hero.name || C.name || G[C.game].name; saveSoon(); } });
document.addEventListener('change', e => { const t = e.target; if (t.dataset.c && A[t.dataset.c]) A[t.dataset.c]({ ...t.dataset }, t); if (t.id === 'pdfpg') Books.page(+t.value || 1); });
document.addEventListener('submit', e => { const f = e.target.dataset.f; if (!f) return; e.preventDefault(); if (f === 'pfind') { const q = $('#pq').value.trim(); if (q && Books.doc) findInBook(q); return; } const i = $('#new-' + f), v = i.value.trim(); if (!v) return; C[f].push({ id: uid(), n: v, note: '' }); save(); draw(); $('#new-' + f).focus(); });
document.addEventListener('toggle', e => { const d = e.target; if (d.dataset?.k) { ui.open.delete(d.dataset.k); ui.open.delete('!' + d.dataset.k); ui.open.add((d.open ? '' : '!') + d.dataset.k); } }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target.id === 'pen') A.note(); });
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (!C) return; if ($('#cv') && SK.doc) SK.size(); if ($('#pdf') && Books.doc) Books.page(Books.cur().page); }, 250); });
// The Android back button: close what is open, then step back towards the shelf.
window.onBack = () => { if ($('#owndice').classList.contains('open')) return true; if (closeSheet()) return true; if (C && ui.tab !== 'play') { setTab('play'); return true; } if (C) { A.home(); return true; } return false; };
document.documentElement.classList.toggle('big', S.big);
home();
if (window.Native?.ready) { Native.ready(); onIncoming(); }
if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.Native) navigator.serviceWorker.register('sw.js').catch(() => {});
