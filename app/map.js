'use strict';
// The map of the Ironlands, ironlands.jpg, made by the owner of this app. This list says where its places are, so that each one can hold a note.
// name | s settlement, f fort, i location of interest, l land, r region | the symbol | the lettering: a box, or for l and r a line along it. The picture is 1234 wide and 2000 high.
const PLACES = `Whitefall|s|731,666|740,674,819,690
Lostwater|s|648,737|653,742,736,757
Stoneford|s|629,805|635,810,721,826
Gram’s Mill|s|752,816|762,821,850,837
Springbrook|s|1089,755|987,764,1088,780
Fallstar|s|1146,823|1075,828,1141,844
Whitebridge|s|984,888|989,894,1087,910
Greycliff|s|740,937|748,939,823,955
Feywood|s|736,978|656,981,729,997
Aemon’s Fall|s|779,979|788,982,850,1017
Emberreach|s|1073,962|971,963,1067,979
Jaspershale|s|1037,1026|944,1006,1033,1021
Three Rivers|s|729,1126|741,1125,838,1141
Darkwell|s|916,1140|925,1145,1001,1161
Timberwall|s|812,1320|718,1325,807,1341
Deepwater|s|1018,1351|928,1334,1012,1350
Black Harbor|s|785,1520|791,1503,898,1519
Elmcrag|s|550,1453|558,1437,627,1453
Corsadeep|s|222,943|133,942,217,958
Icebreak|s|155,1126|158,1110,226,1126
Somberstrum|s|174,1192|181,1193,284,1209
Harkenbreak|s|364,1157|253,1158,358,1174
Rhiannon|s|362,1217|281,1225,363,1241
Shadowmark|f|501,472|513,479,618,495
Blackhelm|f|428,683|440,686,524,702
Arkenhold|f|628,723|532,728,622,744
Wyvern’s Claw|f|904,697|920,705,1034,721
Raven’s Ford|f|636,908|647,914,706,949
Arrowswade|f|269,925|280,926,382,942
Daggerhold|f|273,1032|160,1026,262,1042
Ithela’s Cairn|f|674,1014|687,1019,748,1054
Lonefort|f|694,1280|704,1288,777,1304
Aurvang’s Spire|i|230,92|240,95,361,111
Lost Antumnos|i|609,107|518,68,602,103
Fell Frost|i|904,141|911,145,989,161
Cliffs of the Hidden Shadow|i|903,300|908,306,1034,340
Ashen Underkeep|i|467,323|477,327,611,343
The Crimson Mines|i|697,469|706,476,852,492
Keep of Undying Gloom|i|984,459|996,462,1124,496
Andor’s Sanctum|i|369,564|225,568,361,584
Eysa’s Lament|i|1116,651|1005,659,1106,675
The Blighted Watch|i|268,711|280,715,404,750
The Fell Supulchre|i|789,1068|797,1076,881,1110
The Ring of Norns|i|436,1102|453,1098,526,1132
Losthall|i|753,1233|761,1237,829,1253
Erisian Sanctuary|i|999,1305|1007,1268,1094,1302
Sacred Fen of Callwen|i|904,1418|808,1426,900,1460
Sithra’s Hollow|i|883,1570|895,1571,1021,1587
Naiads’ Bane|i|307,1468|320,1470,376,1505
Caves of Fury|i|277,1266|166,1275,275,1291
Arnoriya’s Reach|l||1028,60,1163,60
Eddan’s Barrens|l||213,315,339,315
Hexengard|l||265,402,354,402
Vale of the Runes|l||1056,419,1110,419,1056,437,1128,437
Atani Hills|l||482,637,565,649
Silvern Hills|l||893,746,920,785,945,828
Jadina’s Wood|l||489,928,600,928
Shrouded Forest|l||519,1154,654,1154
Glimmering Hills|l||752,1157,820,1168,883,1185
Iron River|l||949,1063,1029,1080
Shattered Wastes|r||705,65,850,92,1000,108,1182,117
Veiled Mountains|r||412,240,530,224,650,218,780,226,897,243
Tempest Hills|r||458,403,650,395,832,406
Hinterlands|r||438,583,580,574,700,588,870,630
Havens|r||668,843,760,852,840,880,940,940
Deep Wilds|r||378,820,430,920,500,1005,595,1112
Ragged Coast|r||314,965,350,1060,420,1180,515,1275
Barrier Islands|r||105,1310,210,1455,320,1545,445,1582
Flooded Lands|r||757,1483,830,1390,930,1290,1045,1200`.split('\n').map(l => {
  const [n, t, at, b] = l.split('|'), v = b.split(',').map(Number), p = at ? at.split(',').map(Number) : null; return { id: n.toLowerCase().replace(/[^a-z]+/g, '_'), n, t, x: p ? p[0] : v[0] - 9, y: p ? p[1] : v[1], sym: !!p, b: v };
});
const PT = { s: 'Settlement', f: 'Fort', i: 'Location of interest', l: 'Land', r: 'Region', own: 'Your own place' }, PW = 1234, PH = 2000;
// What this character has on the map: notes by place, places they added, and where they are now.
const MD = () => { const m = C.map ||= {}; m.notes ||= {}; m.own ||= []; return m; };
const MAP = {
  s: 0, x: 0, y: 0, adding: '',
  all: () => [...PLACES, ...MD().own.map(o => ({ ...o, t: 'own', sym: true, b: null }))],
  get: id => MAP.all().find(p => p.id === id),
  note: id => (MD().notes[id] || '').trim(),
  show() {
    const host = $('#mapland'); if (!host) return;
    host.innerHTML = `<div class="row mapbar">${btn(icon('minus'), 'mapZoom', { n: -1 }, 'sq')}${btn(icon('plus'), 'mapZoom', { n: 1 }, 'sq')}${btn('All places', 'mapList')}${btn(icon('plus') + ' Add a place', 'mapAdd')}</div><p id="maphint" class="note-rule" hidden></p><div id="mapbox" aria-label="Map of the Ironlands"><div id="mapin"><img src="ironlands.jpg" alt="" draggable="false"><div id="mapmarks"></div></div></div>`;
    MAP.wire(); MAP.size(); MAP.marks();
  },
  // The map fills what is left of the screen. s is how many screen pixels one step of the 1234-wide picture takes.
  size() {
    const box = $('#mapbox'), p = $('#panel'); if (!box) return; box.style.height = '0'; const h = Math.max(320, p.clientHeight - (box.offsetTop - p.offsetTop) - 12); box.style.height = h + 'px';
    if (!box.clientWidth) return; MAP.min = Math.min(box.clientWidth / PW, h / PH); if (!MAP.s) { MAP.s = box.clientWidth / PW; const here = MAP.get(MD().here); if (here) return MAP.go(here); MAP.x = 0; MAP.y = -(PH * MAP.s - h) / 2; } MAP.put();
  },
  put() {
    const box = $('#mapbox'); if (!box) return; const w = box.clientWidth, h = box.clientHeight; MAP.s = clamp(MAP.s, MAP.min, 4); const iw = PW * MAP.s, ih = PH * MAP.s;
    MAP.x = iw <= w ? (w - iw) / 2 : clamp(MAP.x, w - iw, 0); MAP.y = ih <= h ? (h - ih) / 2 : clamp(MAP.y, h - ih, 0); const n = $('#mapin'); n.style.width = iw + 'px'; n.style.height = ih + 'px'; n.style.transform = `translate(${MAP.x}px,${MAP.y}px)`;
  },
  // Zooms while the spot under the fingers stays where it is.
  zoom(s, cx, cy) { const o = MAP.s; s = clamp(s, MAP.min, 4); MAP.x = cx - (cx - MAP.x) * s / o; MAP.y = cy - (cy - MAP.y) * s / o; MAP.s = s; MAP.put(); },
  go(p) { const box = $('#mapbox'); if (!box || !p) return; MAP.s = Math.max(MAP.s, .9, MAP.min); MAP.x = box.clientWidth / 2 - p.x * MAP.s; MAP.y = box.clientHeight / 2 - p.y * MAP.s; MAP.put(); },
  // The places are already printed on the map, so only what is yours is drawn on top: notes, your own places, and where you are.
  marks() {
    const m = $('#mapmarks'); if (!m) return; const here = MD().here, at = p => `left:${p.x / PW * 100}%;top:${p.y / PH * 100}%`;
    m.innerHTML = MAP.all().filter(p => p.t === 'own' || p.id === here || MAP.note(p.id)).map(p => `<i class="mk-pin ${p.t === 'own' ? 'own' : ''} ${MAP.note(p.id) ? 'has' : ''} ${p.sym ? '' : 'txt'}" style="${at(p)}">${p.t === 'own' ? `<b>${esc(p.n)}</b>` : ''}${p.id === here ? '<u></u>' : ''}</i>`).join('');
  },
  // The place nearest to a tap, counting its name as part of it.
  near(x, y) {
    const seg = (ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, k = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(x - ax - k * dx, y - ay - k * dy); };
    let best = null, d = 26 / MAP.s; for (const p of MAP.all()) {
      let v = p.sym ? Math.hypot(x - p.x, y - p.y) : 1e9; if (p.b && p.sym) v = Math.min(v, Math.hypot(Math.max(p.b[0] - x, 0, x - p.b[2]), Math.max(p.b[1] - y, 0, y - p.b[3])) + 1); else if (p.b) for (let i = 0; i < p.b.length - 2; i += 2) v = Math.min(v, Math.max(0, seg(p.b[i], p.b[i + 1], p.b[i + 2], p.b[i + 3]) - (p.t === 'r' ? 16 : 9)) + 2);
      if (v < d) { d = v; best = p; } } return best;
  },
  wire() {
    const box = $('#mapbox'), f = new Map(); let moved = 0, gap = 0; const pos = e => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, mid = () => { const [a, b] = [...f.values()]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(a[0] - b[0], a[1] - b[1])]; };
    box.onpointerdown = e => { if (e.button) return; if (!f.size) moved = 0; f.set(e.pointerId, pos(e)); try { box.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } if (f.size === 2) { gap = mid()[2]; moved = 99; } };
    box.onpointermove = e => {
      const o = f.get(e.pointerId); if (!o) return; const p = pos(e); if (f.size > 2) return; if (f.size === 2) { const a = mid(); f.set(e.pointerId, p); const b = mid(); MAP.x += b[0] - a[0]; MAP.y += b[1] - a[1]; if (gap > 10) MAP.zoom(MAP.s * b[2] / (a[2] || 1), b[0], b[1]); return; }
      moved += Math.hypot(p[0] - o[0], p[1] - o[1]); f.set(e.pointerId, p); if (moved > 8) { MAP.x += p[0] - o[0]; MAP.y += p[1] - o[1]; MAP.put(); }
    };
    box.onpointerup = box.onpointercancel = e => { f.delete(e.pointerId); };
    // A place opens on click, the last event of a tap. Opened any earlier, that click would land beside the new window and close it.
    box.onclick = e => { if (moved > 8) return; const [x, y] = pos(e); MAP.tap((x - MAP.x) / MAP.s, (y - MAP.y) / MAP.s); };
    box.onwheel = e => { e.preventDefault(); const [x, y] = pos(e); MAP.zoom(MAP.s * (e.deltaY < 0 ? 1.15 : 1 / 1.15), x, y); };
  },
  tap(x, y) {
    if (x < 0 || y < 0 || x > PW || y > PH) return; if (MAP.adding) { const id = MAP.adding; MAP.adding = ''; $('#maphint').hidden = true; MAP.size(); const m = MD(), o = m.own.find(p => p.id === id); if (o) { o.x = Math.round(x); o.y = Math.round(y); save(); draw(); return toast('Moved.'); } return MAP.form({ x: Math.round(x), y: Math.round(y) }); }
    const p = MAP.near(x, y); if (p) A.place({ id: p.id });
  },
  ask(id, t) { MAP.adding = id; const h = $('#maphint'); if (!h) return; h.hidden = false; h.innerHTML = `${t} <button class="ref" data-a="mapStop">Cancel</button>`; MAP.size(); },
  form(p) { MAP.next = p; sheet('Add a place', `<label>Name<input id="plname" autocomplete="off" placeholder="The burned mill"></label><div class="row end">${btn('Add it', 'mapNew', {}, 'main')}</div>`); $('#plname').focus(); }
};
A.mapTo = d => { S.draw = d.v === 'draw'; saveSettings(); setTab('map'); };
A.mapZoom = d => { const b = $('#mapbox'); MAP.zoom(MAP.s * (+d.n > 0 ? 1.5 : 1 / 1.5), b.clientWidth / 2, b.clientHeight / 2); };
A.mapAdd = () => MAP.ask('new', 'Tap the map where the place is.');
A.mapStop = () => { MAP.adding = ''; $('#maphint').hidden = true; MAP.size(); };
A.mapNew = () => { const n = $('#plname').value.trim(); if (!n) return toast('Give it a name first.'); const id = 'own_' + uid(); MD().own.push({ id, n, ...MAP.next }); save(); draw(); A.place({ id }); };
A.place = d => {
  const p = MAP.get(d.id), m = MD(); if (!p) return; const r = p.t === 'r' && IW.regions.find(r => r.n === p.n), here = m.here === p.id;
  sheet(p.n, `<p class="hint">${PT[p.t]}${here ? '. You are here now' : ''}</p>
  ${p.t === 'own' ? `<label>Name<input data-m="map.own.${m.own.findIndex(o => o.id === p.id)}.n" value="${esc(p.n)}"></label>` : ''}
  <label>Your note<textarea data-m="map.notes.${p.id}" rows="6" placeholder="Who lives here, what happened, what you still want to find out">${esc(m.notes[p.id] || '')}</textarea></label>
  <div class="row">${btn(here ? 'We are not here any more' : 'We are here now', 'mapHere', { id: p.id })}${C.iw?.made && !C.iw.over && !here ? btn('Travel here', 'newTrack', { kind: 'journey', name: p.n }) : ''}</div>
  ${r ? `<details class="sect"><summary>About the ${esc(r.n)}, from the rulebook</summary><div class="rule">${md(r.d)}</div></details>` : ''}
  ${p.t === 'own' ? `<details class="sect"><summary>Fix a mistake</summary><div class="row">${btn('Move it', 'mapMove', { id: p.id })}${btn('Remove it from the map', 'mapDel', { id: p.id })}</div></details>` : ''}
  <div class="row end">${btn('Done', 'closeSheet', {}, 'main big-btn')}</div>`, { name: 'place' });
};
A.mapHere = d => { const m = MD(); m.here = m.here === d.id ? '' : d.id; save(); draw(); A.place(d); };
A.mapMove = d => { closeSheet(); MAP.ask(d.id, 'Tap the map where it should be.'); };
A.mapDel = d => { const p = MAP.get(d.id); confirmBox(`Remove ${esc(p.n)}?`, 'Its note goes too. Undo brings it back.', 'Remove it', () => { const m = MD(); m.own = m.own.filter(o => o.id !== d.id); delete m.notes[d.id]; if (m.here === d.id) m.here = ''; save(); draw(); }); };
A.mapGo = d => { closeSheet(); MAP.go(MAP.get(d.id)); A.place(d); };
const placeRows = q => {
  const l = MAP.all().filter(p => !q || (p.n + ' ' + MAP.note(p.id)).toLowerCase().includes(q)), row = p => btn(`<span><b>${esc(p.n)}</b>${MAP.note(p.id) ? `<small>${esc(MAP.note(p.id).slice(0, 90))}</small>` : ''}</span>${p.id === MD().here ? '<i>You are here</i>' : ''}`, 'mapGo', { id: p.id });
  const part = (t, x) => x.length ? `<h3>${t}</h3><div class="toc places">${x.sort((a, b) => a.n.localeCompare(b.n)).map(row).join('')}</div>` : ''; const has = l.filter(p => MAP.note(p.id)), no = l.filter(p => !MAP.note(p.id));
  return part('With a note', has) + [['own', 'Your own places'], ['s', 'Settlements'], ['f', 'Forts'], ['i', 'Locations of interest'], ['r', 'Regions'], ['l', 'Lands and waters']].map(([k, t]) => part(t, no.filter(p => p.t === k))).join('') || '<p class="hint">No place matches.</p>';
};
A.mapList = () => sheet('All places', `<input id="plq" type="search" placeholder="Find a place or a word in your notes" aria-label="Find a place"><div id="pllist">${placeRows('')}</div>`);
document.addEventListener('input', e => { if (e.target.id === 'plq') $('#pllist').innerHTML = placeRows(e.target.value.trim().toLowerCase()); });
