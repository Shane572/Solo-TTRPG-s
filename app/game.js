'use strict';
// Playing Ironsworn: making a character step by step, the Now screen, the character sheet, vows, journeys, fights and assets.
const DEB = { wounded: 'Badly hurt. Health cannot rise', shaken: 'Despairing. Spirit cannot rise', unprepared: 'Out of supplies. Supply cannot rise', encumbered: 'Carrying too much', maimed: 'A permanent injury', corrupted: 'A permanent darkness', cursed: 'Marked by death, until you finish the quest', tormented: 'Haunted by a vision, until you finish the quest' };
const fresh = () => ({ stats: { edge: 0, heart: 0, iron: 0, shadow: 0, wits: 0 }, health: 5, spirit: 5, supply: 5, momentum: 2, deb: {}, xp: 0, spent: 0, assets: [], friends: [], tracks: [], truths: {}, due: [], turn: null, next: null, duel: null, camp: false, over: '', step: 0, made: false });
// Opens games from every earlier version. Nothing written in them is thrown away.
const KNOWN = ['ironsworn', 'book'];
function fit(c) {
  if (c.game === 'book') {
    c.game = 'ironsworn'; const l = (c.bk?.fields || []).filter(x => x.t !== 'head' && x.v !== '').map(x => `${x.n}: ${x.t === 'track' ? `${x.v} of ${x.max}` : x.t === 'check' ? (x.v ? 'yes' : 'no') : x.v}`);
    if (l.length && !c.moved) c.hero.gear = [c.hero.gear, 'From your old simple sheet:\n' + l.join('\n')].filter(Boolean).join('\n\n'); c.moved = true;
  }
  const w = c.iw = { ...fresh(), ...c.iw }; for (const k of ['people', 'threads', 'places', 'tables', 'log']) c[k] ||= []; c.hero ||= { name: '' };
  if (w.bonds) { for (let i = w.friends.length; i < w.bonds; i++) w.friends.push({ id: uid(), n: '' }); delete w.bonds; }
  const lost = w.assets.filter(a => !asset(a.id)); if (lost.length) { c.hero.gear = [c.hero.gear, 'Assets from the Delve expansion: ' + lost.map(a => cap(a.id.replace(/_/g, ' '))).join(', ')].filter(Boolean).join('\n\n'); w.assets = w.assets.filter(a => asset(a.id)); }
  for (const a of w.assets) { if (!a.k) { a.k = uid(); if (a.id === 'commander' && !a.ct?.[0]) a.ct = [4]; } a.ct ||= []; }
  for (const t of w.tracks) if (t.kind === 'delve') { t.kind = 'journey'; t.note = 'A site from the Delve expansion'; }
  return c;
}

const M = (id, cls = '', label, data = {}) => btn(label || esc(mv(id).n), 'move', { id, ...data }, cls);
const meters = () => { const w = W(); return ['health', 'spirit', 'supply'].map(k => step(cap(k), `${w[k]}<small>/${topOf(k)}</small>`, 'meter', `data-k="${k}"`)).join('') + step('Momentum', `${signed(w.momentum) || 0}<small>/${maxMom()}</small>`, 'meter', 'data-k="momentum"'); };
const redo = () => { if ($('#sheet').dataset.name === 'move' && T()) showMove(); };
// By the rules, health and spirit go down through a move. The plain buttons are for putting mistakes right.
A.meter = d => { const w = W(), m = change(d.k, +d.n, false); if (m) toast(m + '.'); else if (S.coach && w.made && +d.n < 0 && !w.turn && { health: 1, spirit: 1 }[d.k]) toast(`If your character was ${d.k === 'health' ? 'hurt, make the Endure Harm' : 'shaken, make the Endure Stress'} move instead.`); save(); draw(); redo(); };
A.deb = d => { const w = W(); w.deb[d.k] = !w.deb[d.k]; w.momentum = Math.min(w.momentum, maxMom()); save(); draw(); };
A.init = d => { const t = trackOf(d.id); if (t) t.init = !!+d.v; save(); draw(); };
A.xp = d => { W().xp = Math.max(W().spent, W().xp + +d.n); save(); draw(); };

// ---------- vows, journeys and fights ----------
A.trk = d => {
  const w = W(), t = trackOf(d.id); if (!t) return;
  if (d.do === 'mark') { markBy(t, 1); note('Progress', `${t.name}: ${boxes(t)} of 10`); toast(`${t.name}: ${boxes(t)} of 10 boxes.`); }
  if (d.do === 'unmark') markBy(t, -1);
  if (d.do === 'done') { t.done = 'yes'; note(`${KIND[t.kind]} finished`, t.name); }
  if (d.do === 'drop') { t.done = 'given up'; note(`${KIND[t.kind]} given up`, t.name); }
  if (d.do === 'back') { if (t.kind === 'vow' && t.done === 'yes') toast('It is back. Any experience it gave you is still there: change that on the Character screen.'); t.done = ''; }
  save(); draw();
};
// Putting mistakes right, outside the rules: change anything about a vow, journey or fight, or take it away as if it was never made.
let FIXT = null;
A.trkEdit = d => { const t = trackOf(d.id); if (!t) return; FIXT = { id: t.id, name: t.name, rank: t.rank, note: t.note || '', n: boxes(t), old: !!t.old || t.note === 'Background vow' }; fixForm(); };
const fixKeep = () => { if ($('#fxname')) { FIXT.name = $('#fxname').value; if ($('#fxnote')) FIXT.note = $('#fxnote').value; } };
function fixForm() {
  const t = trackOf(FIXT.id), k = t.kind; sheet(`Change this ${k}`, `<p class="hint">For putting a mistake right. No dice, and it does not count as a move.</p>
  <label>${{ vow: 'I swear that I will…', journey: 'Where are you going?', fight: 'Name' }[k]}<input id="fxname" value="${esc(FIXT.name)}" autocomplete="off"></label>
  ${k === 'vow' && t.note !== 'Background vow' ? `<label>Notes<textarea id="fxnote" rows="2">${esc(FIXT.note)}</textarea></label>` : ''}
  ${step('Boxes filled', `${FIXT.n}<small>/10</small>`, 'fxBox')}
  <fieldset><legend>Rank</legend><div class="opts ranks">${[1, 2, 3, 4, 5].map(r => `<button data-a="fxRank" data-r="${r}" class="${FIXT.rank === r ? 'on' : ''}"><b>${RANK[r]}</b><span>${RTXT[k][r]}</span></button>`).join('')}</div></fieldset>
  ${k === 'vow' ? chkRow(FIXT.old, 'fxOld', {}, 'This is an old vow, from before the story') : ''}
  <div class="row end">${btn('Discard it', 'trkDrop', { id: t.id })}${btn('Save changes', 'fxSave', {}, 'main')}</div>`);
}
A.fxRank = d => { fixKeep(); FIXT.rank = +d.r; fixForm(); };
A.fxOld = () => { fixKeep(); FIXT.old = !FIXT.old; fixForm(); };
A.fxBox = d => { fixKeep(); FIXT.n = clamp(FIXT.n + +d.n, 0, 10); fixForm(); };
A.fxSave = () => {
  fixKeep(); const t = trackOf(FIXT.id); if (!t) return closeSheet(); if (!FIXT.name.trim()) { toast('It needs a name.'); return $('#fxname').focus(); }
  t.name = FIXT.name.trim(); t.rank = FIXT.rank; if (FIXT.n !== boxes(t)) t.ticks = FIXT.n * 4;
  if (t.kind === 'vow') { if ($('#fxnote')) t.note = FIXT.note.trim(); t.old = FIXT.old; if (!FIXT.old && t.note === 'Background vow') t.note = ''; }
  save(); closeSheet(); draw(); toast('Changed.');
};
A.trkDrop = d => { const t = trackOf(d.id), k = t?.kind; if (t) confirmBox(`Discard this ${k}?`, `“${esc(t.name)}” is taken away as if it was never made. ${t.done ? 'Anything you gained or lost from it stays as it is' : 'It does not count as ' + { vow: 'fulfilled or forsaken, so you gain no experience and lose no spirit', journey: 'arriving or giving up', fight: 'winning or losing' }[k]}. Changed your mind? Undo brings it back.${t.clears ? ` You stay ${t.clears} until you change that on the Character screen.` : ''}`, 'Discard it', () => {
  const w = W(), q = w.turn; w.tracks = w.tracks.filter(x => x !== t); if (q && (q.track === t.id || q.fight === t.id)) w.turn = null; P = null; save(); draw(); toast('Discarded.'); }); };
let N = null;
A.newTrack = d => { N = { kind: d.kind, name: d.name || '', rank: +d.rank || 2, foe: d.foe || '', note: '', add: +d.add || 0, clears: d.clears || '' }; if (d.foe) { N.name = foe(d.foe).n; N.rank = foe(d.foe).rank; } trackForm(); };
const RTXT = { vow: ['', '3 boxes a milestone. Worth 1 experience', '2 boxes a milestone. Worth 2 experience', '1 box a milestone. Worth 3 experience', 'Half a box a milestone. Worth 4 experience', 'A quarter box a milestone. Worth 5 experience'], journey: ['', '3 boxes a waypoint', '2 boxes a waypoint', '1 box a waypoint', 'Half a box a waypoint', 'A quarter box a waypoint'], fight: ['', 'Does 1 harm. Your hits fill 3 boxes per harm', 'Does 2 harm. Your hits fill 2 boxes per harm', 'Does 3 harm. Your hits fill 1 box per harm', 'Does 4 harm. Your hits fill half a box per harm', 'Does 5 harm. Your hits fill a quarter box per harm'] };
function trackForm() {
  const k = N.kind, intro = { vow: 'A vow is a promise your character makes on iron. It is what drives the whole game. Say what you will do, and for whom.', journey: 'You only need this when the way is dangerous or unknown. If it is safe and familiar, just arrive.', fight: 'Who or what is it? Its rank sets how tough it is and how much harm it does.' }[k];
  sheet({ vow: 'Swear an iron vow', journey: 'Set out', fight: 'Enter the fray' }[k], `<p>${intro}</p>
  ${k === 'vow' ? `<div class="row">${btn(icon('dice') + ' Give me a quest from the book', 'hook')}</div>${N.note ? `<blockquote>${md(N.note)}</blockquote>` : ''}` : ''}
  ${k === 'fight' ? `<label>From the book<select id="nfoe" data-c="nFoe"><option value="">Someone else</option>${[...new Set(IW.foes.map(f => f.g))].map(g => `<optgroup label="${g}">${IW.foes.filter(f => f.g === g).map(f => `<option value="${f.id}" ${N.foe === f.id ? 'selected' : ''}>${esc(f.n)}, ${RANK[f.rank].toLowerCase()}</option>`).join('')}</optgroup>`).join('')}</select></label>${N.foe ? foeText(foe(N.foe)) : ''}` : ''}
  <label>${{ vow: 'I swear that I will…', journey: 'Where are you going?', fight: 'Name' }[k]}<input id="nname" value="${esc(N.name)}" autocomplete="off"></label>
  <fieldset><legend>Rank</legend><div class="opts ranks">${(N.clears ? [3, 4] : [1, 2, 3, 4, 5]).map(r => `<button data-a="nRank" data-r="${r}" class="${N.rank === r ? 'on' : ''}"><b>${RANK[r]}</b><span>${RTXT[k][r]}</span></button>`).join('')}</div></fieldset>${N.clears ? '<p class="note-rule">This vow is the price of your life, so it is formidable or extreme. If you miss the roll, your story ends. Finishing the quest is the only way to be free of it.</p>' : k !== 'fight' ? '<p class="hint">New to this? Dangerous is a good size for a first one.</p>' : ''}
  <div class="row end"><button class="main big-btn" data-a="nGo">${{ vow: 'Swear it', journey: 'Set out', fight: 'Fight' }[k]}</button></div>`);
}
const keepN = () => { if ($('#nname')) N.name = $('#nname').value; };
A.nRank = d => { keepN(); N.rank = +d.r; trackForm(); };
A.nFoe = (d, el) => { keepN(); N.foe = el.value; if (el.value) { const f = foe(el.value); N.name = f.n; N.rank = f.rank; } trackForm(); };
A.hook = () => { keepN(); const was = N.note; do N.note = pick([...IW.foes.map(f => f.q), ...IW.truths.flatMap(t => t.o.map(o => o.q))].filter(Boolean)); while (N.note === was); trackForm(); };
A.nGo = () => {
  keepN(); if (!N.name.trim()) { toast('Give it a name first.'); return $('#nname').focus(); }
  const t = { id: uid(), kind: N.kind, name: N.name.trim(), rank: N.rank, ticks: 0, note: plain(N.note), ...(N.clears ? { clears: N.clears } : {}), ...(N.kind === 'fight' ? { foe: N.foe, init: !!W().duel?.init, can: false, ...(W().duel?.open ? { open: 1 } : {}), ...(W().duel?.bare ? { bare: 1 } : {}) } : {}) };
  W().tracks.push(t); note({ vow: 'Iron vow', journey: 'Journey begins', fight: 'A fight' }[N.kind], `${t.name} (${RANK[t.rank].toLowerCase()})`); if (N.kind === 'fight' && W().duel) { W().duel = null; save(); closeSheet(); draw(); return toast(`The duel begins. ${t.init ? 'You have' : t.name + ' has'} the initiative.`); } save(); draw();
  A.move({ id: { vow: 'swear_an_iron_vow', journey: 'undertake_a_journey', fight: 'enter_the_fray' }[N.kind], track: t.id, add: N.add });
};
const foeText = f => `<div class="foe"><h3>${esc(f.n)}</h3><p class="hint">${f.g}. ${RANK[f.rank]}: it does ${f.rank} harm.</p><p><b>Looks like:</b> ${esc(f.feat.join('; '))}</p><p><b>Wants to:</b> ${esc(f.dr.join('; ').toLowerCase())}</p><p><b>Fights by:</b> ${esc(f.tac.join('; ').toLowerCase())}</p><details><summary>Read more</summary><div class="rule">${md(f.d)}</div></details></div>`;
A.lore = d => { const f = foe(d.id); sheet(f.n, foeText(f) + `<div class="row">${C?.iw?.made ? btn('Fight it', 'newTrack', { kind: 'fight', foe: f.id }, 'main') : ''}${btn('All foes', 'foes')}</div>`); };
A.foes = () => sheet('Foes', `<p class="hint">Every foe in the Ironsworn rulebook. Tap one to read about it.</p>${[...new Set(IW.foes.map(f => f.g))].map(g => `<h3>${g}</h3><div class="row">${IW.foes.filter(f => f.g === g).map(f => btn(`${esc(f.n)} <small>${f.rank} harm</small>`, 'lore', { id: f.id })).join('')}</div>`).join('')}`);
A.regions = () => sheet('The Ironlands', IW.regions.map(r => `<details class="sect"><summary>${esc(r.n)}</summary><div class="rule">${md(r.d)}</div></details>`).join(''));
A.waypoint = async () => { const a = (await rollTable('place/descriptor')).text, b = (await rollTable('place/location')).text; log({ k: 'oracle', h: 'Waypoint', b: `${a} ${b.toLowerCase()}` }); save(); draw(); const back = W().turn; sheet('Waypoint', `<div class="big"><p>${esc(a)} ${esc(b.toLowerCase())}</p></div><p class="hint">What is it, and does anything about it catch your interest? Most waypoints only need a line in your notebook.</p><div class="row end">${btn('Roll again', 'waypoint')}${back ? btn('Back to the move', 'move', { id: back.id }, 'main') : btn('Done', 'closeSheet', {}, 'main')}</div>`); };

// ---------- assets ----------
A.advance = () => { const w = W(), x = w.xp - w.spent; sheet('Advance', `<p class="trig">${esc(plain(mv('advance').trig))}</p><p>You have <b>${x} experience</b> to spend. You earn it by fulfilling vows.</p><div class="opts long"><button data-a="assets" data-pay="3" ${x < 2 ? 'disabled' : ''}><b>Add a new asset: 3 experience${has('animal_kin', 1) || has('ritualist', 2) || has('weaponmaster', 1) ? ' (some cost you 1 less)' : ''}</b><span>${x < 2 ? 'Not enough yet' : 'Choose from all 78'}</span></button><button data-a="upgrade" ${x < 1 ? 'disabled' : ''}><b>Upgrade an asset you have: 2 experience</b><span>${x < 1 ? 'Not enough yet' : 'Tap the ability you want, on the Character screen'}</span></button></div>`); };
A.upgrade = () => { closeSheet(); setTab('sheet'); toast('Scroll to your assets and tap the box beside an ability.'); };
let AF = { c: 'Path', pay: 0 };
const abil = a => `<ul>${a.ab.map(b => `<li class="${b.on ? 'on' : ''}">${b.n ? `<b>${esc(b.n)}:</b> ` : ''}${flat(b.t)}</li>`).join('')}</ul>`;
A.assets = d => { AF.pay = +d.pay || 0; if (d.c) AF.c = d.c; const have = W().assets.map(a => a.id); sheet('Assets', `<p>Assets are what make your character special: talents, companions and rituals.${W().made ? '' : ` Choose three. You have ${have.length}.`}</p><nav class="pills">${['Path', 'Combat Talent', 'Companion', 'Ritual'].map(c => btn(c, 'assets', { c, pay: AF.pay }, AF.c === c ? 'on' : '')).join('')}</nav>${IW.assets.filter(a => a.c === AF.c).map(a => `<div class="asset"><h3>${esc(a.n)}</h3>${a.req ? `<div class="hint">${flat(a.req)}</div>` : ''}${abil(a)}${have.includes(a.id) ? '<p class="hint">You have this one.</p>' : btn(AF.pay ? `Take it: ${price(a.id, 3)} experience` : 'Take it', 'takeAsset', { id: a.id }, 'main')}</div>`).join('')}`, { wide: true }); if (d.c) $('#sheet .body').scrollTop = 0; };
// A new asset starts with the abilities that are already filled in on its card, or your choice of one.
const addAsset = (w, id) => { const a = asset(id), on = a.ab.map(b => b.on); if (!on.some(Boolean)) on[0] = true; w.assets.push({ id, k: uid(), on, hp: a.hp, name: '', ct: a.ct.map(() => id === 'commander' ? 4 : 0) }); };
A.takeAsset = d => { const w = W(), left = w.xp - w.spent; if (w.assets.some(a => a.id === d.id)) return; if (w.made && !AF.pay) AF.pay = 3; const cost = AF.pay ? price(d.id, 3) : 0; if (left < cost) return toast(`That costs ${cost} experience, and you have ${left}.`); w.spent += cost; addAsset(w, d.id); if (w.made) note('New asset', asset(d.id).n); save(); draw(); if (AF.pay || w.assets.length >= 3) { closeSheet(); toast(`${asset(d.id).n} added.`); if (asset(d.id).c === 'Companion') A.petSetup({ i: w.assets.length - 1 }); else setUp(d.id, w.assets[w.assets.length - 1].on.indexOf(true)); } else { const y = $('#sheet .body').scrollTop; A.assets({ pay: 0 }); $('#sheet .body').scrollTop = y; toast(`${asset(d.id).n} added. ${3 - w.assets.length} to go.`); } };
A.dropAsset = d => { const a = W().assets[d.i]; if (!W().made) { W().assets.splice(+d.i, 1); save(); return draw(); } confirmBox(`Remove ${esc(asset(a.id).n)}?`, 'Undo brings it back.', 'Remove it', () => { W().assets.splice(+d.i, 1); save(); draw(); }); };
A.ability = d => {
  const w = W(), a = w.assets[d.i], x = asset(a.id), j = +d.j;
  if (!w.made) { if (x.ab.some(b => b.on)) return toast('This card starts with that ability. You can earn the others later.'); a.on = a.on.map((_, i) => i === j); }
  else if (a.on[j]) return confirmBox('Take this ability off?', `You get the ${price(a.id, 2)} experience back.`, 'Take it off', () => { a.on[j] = false; w.spent = Math.max(0, w.spent - price(a.id, 2)); save(); draw(); });
  else { const cost = price(a.id, 2); if (w.xp - w.spent < cost) return toast(`Upgrading costs ${cost} experience, and you have ${w.xp - w.spent}.`); return confirmBox(`Upgrade ${esc(x.n)}?`, `${flat(x.ab[j].t)}</p><p>This costs ${cost} experience. You have ${w.xp - w.spent}.`, 'Upgrade it', () => { a.on[j] = true; w.spent += cost; note('Asset upgraded', x.n); for (const k of ['health', 'spirit']) w[k] = Math.min(w[k], topOf(k)); save(); draw(); setUp(a.id, j); }); }
  save(); draw();
};
// Some abilities change your character once, when you get them.
const setUp = (id, j) => { const s = SETUP[`${id}.${j}`]; if (!s || !W().made) return; sheet(asset(id).n, `<p>${flat(asset(id).ab[j].t)}</p><p>${s === 'stats' ? 'This changes your stats once. Do it now:' : s}</p>${s === 'stats' ? Object.keys(STATS).map(k => step(cap(k), W().stats[k], 'statSet', `data-k="${k}" data-id="${id}" data-j="${j}"`)).join('') : ''}<div class="row end">${btn('Done', 'closeSheet', {}, 'main')}</div>`); };
A.statSet = d => { const s = W().stats; s[d.k] = clamp(s[d.k] + +d.n, 0, 5); save(); draw(); setUp(d.id, +d.j); };
A.raise = d => { const w = W(); w.stats[d.k] = Math.min(5, w.stats[d.k] + 1); delete w.raise; note('A stat goes up', `${cap(d.k)} is now ${w.stats[d.k]}`); save(); draw(); };
A.aHp = d => { const a = W().assets[d.i]; a.hp = clamp(a.hp + +d.n, 0, maxHp(a)); save(); draw(); };
A.aCt = d => { const a = W().assets[d.i], c = asset(a.id).ct[d.j]; a.ct[d.j] = clamp((a.ct[d.j] || 0) + +d.n, 0, c.max || 1); save(); draw(); };
const assetList = () => W().assets.map((a, i) => { const x = asset(a.id); return `<div class="asset"><header><h3>${esc(x.n)}</h3><small>${x.c}</small>${btn(icon('x'), 'dropAsset', { i }, 'dot')}</header>${x.f.map((f, j) => field(a, i, f, j)).join('')}${x.hp ? step('Health', `${a.hp}/${maxHp(a)}`, 'aHp', `data-i="${i}"`) : ''}${x.ct.filter(() => a.id !== 'ironclad').map((c, j) => step(cap(c.l), c.max ? `${a.ct[j] || 0}/${c.max}` : a.ct[j] ? 'Yes' : 'No', 'aCt', `data-i="${i}" data-j="${j}"`)).join('')}<ul>${x.ab.map((b, j) => `<li><button class="tick ${a.on[j] ? 'on' : ''}" data-a="ability" data-i="${i}" data-j="${j}" aria-pressed="${!!a.on[j]}" aria-label="Ability ${j + 1}">${a.on[j] ? icon('check') : ''}</button><div>${b.n ? `<b>${esc(b.n)}:</b> ` : ''}${flat(b.t)}</div></li>`).join('')}</ul>${cardLive(a, i)}</div>`; }).join('');

// ---------- making a character, one step at a time ----------
const PRE = [['A fighter', 'iron', 'edge', 'heart'], ['A sneak', 'shadow', 'edge', 'wits'], ['A leader', 'heart', 'iron', 'wits'], ['A seeker', 'wits', 'heart', 'shadow'], ['A hunter', 'edge', 'wits', 'iron']];
const setStats = p => { const s = W().stats; for (const k in s) s[k] = 1; s[p[1]] = 3; s[p[2]] = s[p[3]] = 2; };
A.preset = d => { setStats(PRE[d.i]); save(); draw(); };
A.stat = d => { const s = W().stats; s[d.k] = s[d.k] === +d.v ? 0 : +d.v; save(); draw(); };
const statsLeft = () => { const l = [3, 2, 2, 1, 1]; let bad = false; for (const v of Object.values(W().stats)) if (v) { const i = l.indexOf(v); if (i < 0) bad = true; else l.splice(i, 1); } return { l, bad }; };
A.iwName = async () => { C.hero.name = (await rollTable('name/ironlander/' + pick(['a', 'b']))).text; save(); draw(); };
A.randHero = async () => {
  const own = S.own, w = W(); S.own = false; try {
    if (!C.hero.name.trim()) await A.iwName(); setStats(pick(PRE)); w.assets = []; const best = Object.entries(w.stats).sort((a, b) => b[1] - a[1])[0][0];
    addAsset(w, { iron: 'swordmaster', edge: 'archer', shadow: 'cutthroat', heart: 'hound', wits: 'slayer' }[best]); for (const c of shuffle(['Path', 'Companion', 'Combat Talent']).slice(0, 2)) { let x; do x = pick(IW.assets.filter(a => a.c === c)); while (w.assets.some(a => a.id === x.id)); addAsset(w, x.id); }
    C.hero.look ||= `${(await rollTable('character/descriptor')).text}. Wants to ${(await rollTable('character/goal')).text.replace('Roll twice', 'Find a home').toLowerCase()}.`; w.step = 6;
  } finally { S.own = own; } save(); draw(); $('#panel').scrollTop = 0;
};
A.truth = d => { const w = W(); w.truths[d.i] = +d.j; save(); draw(); }; A.truthsRoll = () => { IW.truths.forEach((t, i) => W().truths[i] = rnd(t.o.length) - 1); save(); draw(); };
const truthList = () => IW.truths.map((t, i) => `<fieldset><legend>${esc(t.n)}</legend><div class="opts long">${t.o.map((o, j) => `<button data-a="truth" data-i="${i}" data-j="${j}" class="${W().truths[i] === j ? 'on' : ''}"><span>${esc(plain(o.d))}</span></button>`).join('')}</div></fieldset>`).join('');
const friendList = () => W().friends.map((x, i) => `<div class="with"><input data-m="iw.friends.${i}.n" value="${esc(x.n)}" placeholder="A person or a village" aria-label="Bond ${i + 1}">${btn(icon('x'), 'frDel', { i }, 'dot')}</div>`).join('');
A.frAdd = () => { const w = W(); if (!w.made && w.friends.length >= 3) return toast('You can start with up to three bonds.'); w.friends.push({ id: uid(), n: '' }); save(); draw(); }; A.frDel = d => { W().friends.splice(+d.i, 1); save(); draw(); };
const STEPS = [
  ['Welcome to the Ironlands', () => `<p>You will play an <b>Ironsworn</b>: someone who swears vows on iron and has to keep them, in a cold and dangerous land. There is no game master. You decide what your character does, and the dice decide how it goes.</p><p>Making a character takes about ten minutes, in six short steps. Keep your notebook beside you and write down anything you like.</p>${C.sheets?.length ? '<p class="hint">Already have a character on your PDF sheet? Choose <b>Make my own</b> and copy it across. The PDF stays under Character.</p>' : ''}<div class="opts long"><button data-a="wizGo" data-n="1"><b>Make my own character</b><span>The best way to learn what everything means</span></button><button data-a="randHero"><b>${icon('dice')} Make one for me</b><span>Start playing right away. You can change anything afterwards</span></button></div>`],
  ['Your world', () => `<p>What is true about your Ironlands? The rulebook gives three choices for each of ${IW.truths.length} questions. There are no wrong answers. You can also skip this and decide as you play.</p><div class="row">${btn(icon('dice') + ' Choose for me', 'truthsRoll')}</div>${truthList()}`],
  ['Who are you?', () => `<label>Name<div class="with"><input data-m="hero.name" value="${esc(C.hero.name)}">${btn(icon('dice') + ' Pick a name', 'iwName')}</div></label><label>In a line, who are they?<input data-m="hero.look" value="${esc(C.hero.look || '')}" placeholder="A gravedigger’s daughter who came back"></label><p class="hint">You do not need a whole history. You will find out more as you play.</p>`],
  ['Your five stats', () => { const { l, bad } = statsLeft(); return `<p>Stats are what you add to the dice. Give out one <b>3</b>, two <b>2s</b> and two <b>1s</b>.</p><div class="row">${PRE.map((p, i) => btn(p[0], 'preset', { i })).join('')}</div><div class="statpick">${Object.keys(STATS).map(k => `<div><span><b>${cap(k)}</b><small>${STATS[k]}</small></span><div class="row">${[1, 2, 3].map(v => btn(v, 'stat', { k, v }, W().stats[k] === v ? 'on' : '')).join('')}</div></div>`).join('')}</div><p class="${bad ? 'warn' : 'hint'}">${bad ? 'That is not quite right yet. You need one 3, two 2s and two 1s.' : l.length ? `Still to give out: ${l.join(', ')}.` : 'All given out.'}</p>`; }],
  ['Three assets', () => `<p>Assets are cards with special abilities. You start with <b>three</b>. Pick what sounds fun: a talent, an animal companion or a ritual. You start with one ability on each, and can earn the rest later.</p><p class="hint">For a first game, a companion such as the Hound or the Kindred and one Combat Talent are easy to use.</p>${assetList()}<div class="row">${btn(`${icon('plus')} Choose assets (${W().assets.length} of 3)`, 'assets', {}, W().assets.length < 3 ? 'main' : '')}</div>`],
  ['People you know', () => `<p>You may start with up to <b>three bonds</b>. A bond is a person or a village you are close to. Bonds help on some rolls, and they decide how your story ends.</p>${friendList()}<div class="row">${W().friends.length < 3 ? btn(icon('plus') + ' Add a bond', 'frAdd') : ''}</div><p class="hint">Not sure? Leave it empty.</p>`],
  ['An old promise', () => `<p>You begin with one vow from your past. It is huge, so it is <b>extreme</b> or <b>epic</b>, and it may take your whole life. You do not need to work on it now.</p><label>Long ago, I swore that I would…<input data-m="iw.bg" value="${esc(W().bg || '')}" placeholder="Find out who burned my village"></label><div class="opts">${[4, 5].map(r => `<button data-a="bgRank" data-r="${r}" class="${(W().bgRank || 4) === r ? 'on' : ''}"><b>${RANK[r]}</b><span>${r === 4 ? 'Years of your life' : 'A lifetime'}</span></button>`).join('')}</div><h3>${esc(C.hero.name || 'Your character')}</h3><p>${Object.entries(W().stats).map(([k, v]) => `${cap(k)} ${v}`).join(', ')}.</p><p>${esc(W().assets.map(x => asset(x.id).n).join(', '))}.</p><h3>You start with</h3><p>Health 5, spirit 5, supply 5 and momentum +2. The app has set these for you.</p>`]
];
A.wizGo = d => { const n = +d.n, w = W(); if (n > w.step && w.step === 2 && !C.hero.name.trim()) return toast('Give your character a name first.'); if (n > w.step && w.step === 3) { const { l, bad } = statsLeft(); if (l.length || bad) return toast('Give out 3, 2, 2, 1 and 1 first.'); } if (n > w.step && w.step === 4 && w.assets.length !== 3) return toast(w.assets.length < 3 ? 'Choose three assets first.' : 'You can only start with three. Remove one.'); w.step = n; save(); draw(); $('#panel').scrollTop = 0; };
A.bgRank = d => { W().bgRank = +d.r; save(); draw(); };
A.iwDone = () => {
  const w = W(), { l, bad } = statsLeft(); if (!C.hero.name.trim()) { w.step = 2; draw(); return toast('Your character needs a name.'); } if (l.length || bad) { w.step = 3; draw(); return toast('Give out your stats first.'); } if (w.assets.length !== 3) { w.step = 4; draw(); return toast('Choose three assets.'); }
  w.made = true; w.friends = w.friends.filter(x => x.n.trim()); if (w.bg?.trim()) w.tracks.push({ id: uid(), kind: 'vow', name: w.bg.trim(), rank: w.bgRank || 4, ticks: 0, old: true }); log({ k: 'scene', h: `${C.hero.name} sets out`, b: C.hero.look || '' }); ui.tab = 'play'; save(); draw(); $('#panel').scrollTop = 0;
};
const creation = () => { const n = clamp(W().step, 0, STEPS.length - 1), last = STEPS.length - 1; return `<section class="card wiz">${n ? `<small>Step ${n} of ${last}</small><div class="wizbar"><i style="width:${n / last * 100}%"></i></div>` : ''}<h2>${STEPS[n][0]}</h2>${STEPS[n][1]()}${n ? `<div class="row wizend">${btn('Back', 'wizGo', { n: n - 1 })}${n < last ? btn(n === 1 && !Object.keys(W().truths).length ? 'Skip this' : 'Next', 'wizGo', { n: n + 1 }, 'main big-btn') : btn('Begin', 'iwDone', {}, 'main big-btn')}</div>` : ''}</section>`; };

// ---------- the Now screen ----------
function trackCard(t) {
  let b = ''; const f = t.kind === 'fight' && foe(t.foe), full = boxes(t);
  if (t.kind === 'fight') b = `<p class="init ${t.init ? 'you' : ''}">${t.init ? 'You have the initiative.' : `${esc(t.name)} has the initiative.`} <button class="ref" data-a="init" data-id="${t.id}" data-v="${t.init ? 0 : 1}">Switch</button></p><p class="hint">It does ${hits(t)} harm.${t.open ? ' That is 1 more, for your boast.' : ''}${t.bare ? ' You hold no iron, so your harm is 1.' : ''}${f ? ` It might ${esc(f.tac[t.ticks % f.tac.length].toLowerCase())}.` : ''}</p><div class="row">${t.init ? M('strike', 'main', '', { track: t.id }) : M('clash', 'main', '', { track: t.id })}${M('secure_an_advantage')}${M('face_danger')}${!t.init && !t.tide ? M('turn_the_tide', '', '', { track: t.id }) : ''}${M('endure_harm', '', 'I got hurt', { amt: hits(t) })}${t.can ? M('end_the_fight', full >= 6 ? 'main' : '', '', { track: t.id }) : ''}${f ? btn('About this foe', 'lore', { id: f.id }) : ''}</div>${t.can ? '<p class="hint">You just scored a strong hit, so you may try to End the Fight now. The more boxes are filled, the better your chance.</p>' : ''}`;
  if (t.kind === 'journey') b = `<div class="row">${M('undertake_a_journey', 'main', 'Travel on', { track: t.id })}${M('make_camp')}${M('reach_your_destination', full >= 7 ? 'main' : '', 'Arrive: Reach Your Destination', { track: t.id })}</div>`;
  if (t.kind === 'vow') b = `${t.note && t.note !== 'Background vow' ? `<p class="hint">${esc(t.note)}</p>` : ''}<div class="row">${M('reach_a_milestone', '', '', { track: t.id })}${M('fulfill_your_vow', full >= 7 ? 'main' : '', '', { track: t.id })}</div>`;
  return `<section class="card trk ${t.kind}"><header><small>${t.old || t.note === 'Background vow' ? 'Old vow' : KIND[t.kind]}, ${RANK[t.rank].toLowerCase()}</small><h3>${esc(t.name)}</h3></header>${bar(t.ticks, t.name)}${b}<details class="sect fix" data-k="fix${t.id}" ${ui.open.has('fix' + t.id) ? 'open' : ''}><summary>Fix a mistake</summary><div class="row">${btn('Rename or change', 'trkEdit', { id: t.id })}${btn('Discard it', 'trkDrop', { id: t.id })}</div><div class="row">${btn('Mark progress', 'trk', { id: t.id, do: 'mark' })}${btn('Take a mark off', 'trk', { id: t.id, do: 'unmark' })}${t.kind === 'vow' ? M('forsake_your_vow', '', '', { track: t.id }) : btn(t.kind === 'fight' ? 'The fight is over' : 'Give up', 'trk', { id: t.id, do: t.kind === 'fight' ? 'done' : 'drop' })}</div></details></section>`;
}
function coach() {
  const w = W(), v = live('vow').filter(t => !t.old && t.note !== 'Background vow'), f = live('fight')[0], done = w.tracks.some(t => t.done);
  if (f) return coachCard(f.init ? 'It is your moment' : 'Defend yourself', f.init ? 'You have the initiative, so you choose what happens. Strike to hurt them, or Secure an Advantage to build momentum. After a strong hit you may try to End the Fight.' : 'They are acting and you are reacting. Picture what they do to you. Then Clash to fight back, or Face Danger to dodge, block or run.');
  if (w.health === 0) return coachCard('You are at the edge', 'At 0 health, more harm could kill you. Get away from danger and heal.', M('heal') + M('sojourn') + M('make_camp'));
  if (w.spirit === 0) return coachCard('Your spirit is broken', 'At 0 spirit, more stress could end your story. Rest, or find company.', M('make_camp') + M('sojourn'));
  if (!v.length) return coachCard(done ? 'What needs doing next?' : 'Swear your first vow', done ? 'Your last vow is settled. Rest, spend experience, visit people you know. Then find the next trouble that somebody has to deal with.' : 'Every story begins with trouble. Something has just happened, close to home, and somebody has to act. Picture it, write a line or two in your notebook, then swear to put it right. No idea? The app can give you a quest from the book.', btn('Swear an iron vow', 'newTrack', { kind: 'vow' }, 'main') + (done ? M('sojourn') + (w.xp - w.spent >= 2 ? M('advance') : '') : ''));
  if (live('journey').length) return coachCard('On the road', 'Each roll takes you to a new waypoint. Picture the place and write a line about it. When the track is well filled, choose to arrive.');
  if (Math.min(w.health, w.spirit, w.supply) <= 2) return coachCard('You are worn down', 'You can push on, but this is a good time to recover.', (w.health <= 2 ? M('heal') : '') + (w.supply <= 2 ? M('resupply') : '') + M('make_camp') + M('sojourn', '', 'Find a village: Sojourn'));
  if (v.some(t => boxes(t) >= 8)) return coachCard('The end is near', 'One of your vows is nearly full. When you have done what you swore to do, fulfill it.', v.filter(t => boxes(t) >= 8).map(t => M('fulfill_your_vow', 'main', `Fulfill “${esc(t.name)}”`, { track: t.id })).join(''));
  return coachCard('What do you do?', 'Look at your vow. What is the next step? Say it in plain words, write it down, then tap what fits. If nothing risky is happening, no roll is needed.', M('gather_information', '', 'Look for answers') + btn('Travel somewhere', 'newTrack', { kind: 'journey' }) + M('compel', '', 'Persuade someone') + M('face_danger', '', 'Do something risky') + M('secure_an_advantage', '', 'Prepare or get ready') + btn('Something attacks', 'newTrack', { kind: 'fight' }) + btn('Ask the oracle', 'tab', { t: 'tables' }) + btn('Something else', 'tab', { t: 'moves' }));
}
const openMove = () => { const w = W(); return w.turn ? `<section class="card todo"><h3>Finish your move</h3><p>You are half way through <b>${mv(w.turn.id).n}</b>.</p><div class="row">${M(w.turn.id, 'main', 'Go back to it')}</div></section>` : ''; };
const dues = () => { const w = W(); return w.due.length || w.duel || w.raise ? `<section class="card todo"><h3>Still to do, by the rules</h3>${w.raise ? `<p>You are redeemed. Improve one stat by 1:</p><div class="row">${Object.keys(STATS).map(k => btn(`${cap(k)} ${w.stats[k]}`, 'raise', { k })).join('')}</div>` : ''}${w.duel ? `<div class="row">${btn('Choose your foe for the duel', 'newTrack', { kind: 'fight' }, w.due.length ? '' : 'main')}</div>` : ''}${w.due.map(d => `<div class="row">${btn(`${mv(d.id).n}${d.amt ? ` (${d.amt})` : ''}`, 'move', { id: d.id, k: d.k }, 'main')}${btn('Skip', 'dueSkip', { k: d.k }, 'quiet')}</div>`).join('')}</section>` : ''; };
const ready = () => { const w = W(), l = []; if (w.next) l.push(`<div class="row"><span>${esc(nextSay())} From ${esc(w.next.from)}</span>${btn('Drop it', 'nextDrop', {}, 'quiet')}</div>`); if (w.camp) l.push('<p><b>+1</b> when you next Undertake a Journey</p>'); return l.length ? `<section class="card">${l.join('')}</section>` : ''; };
const over = () => { const w = W(); return `<section class="card todo"><h2>${esc(C.hero.name)} ${w.over}</h2><p>${w.over === 'retired' ? 'Write the last page of the story in your notebook.' : 'Write the ending in your notebook. It is part of the game, and many good stories end this way.'}</p><div class="row">${btn('Start a new character', 'newGame', {}, 'main')}${btn('That was a mistake, keep playing', 'notOver')}</div></section>`; };
A.notOver = () => { W().over = ''; save(); draw(); };
const order = { fight: 0, journey: 1, vow: 2 };
const nowTab = () => { const w = W(); if (!w.made) return creation(); if (w.over) return over(); return openMove() + dues() + ready() + coach() + petCard() + live().sort((a, b) => order[a.kind] - order[b.kind] || !!a.old - !!b.old).map(trackCard).join('') + `<div class="row">${btn(icon('plus') + ' New vow', 'newTrack', { kind: 'vow' })}${btn(icon('plus') + ' New journey', 'newTrack', { kind: 'journey' })}${btn(icon('plus') + ' New fight', 'newTrack', { kind: 'fight' })}</div>` + (w.tracks.some(t => t.done) ? sect('finished', 'Finished', w.tracks.filter(t => t.done).map(t => `<div class="row"><span>${esc(t.name)} <small>${KIND[t.kind].toLowerCase()}, ${t.done === 'yes' ? 'finished' : t.done}</small></span>${btn('Bring back', 'trk', { id: t.id, do: 'back' }, 'quiet')}${btn('Remove', 'trkDrop', { id: t.id }, 'quiet')}</div>`).join('')) : ''); };

// ---------- the character sheet ----------
const statRow = () => `<div class="stats">${Object.keys(STATS).map(k => `<div class="stat"><span>${cap(k)}</span><b>${W().stats[k]}</b><small>${STATS[k]}</small></div>`).join('')}</div>`;
A.statEdit = () => sheet('Change your stats', `<p class="hint">Stats do not change during normal play. Use this to fix a mistake.</p>${Object.keys(STATS).map(k => step(cap(k), W().stats[k], 'statFix', `data-k="${k}"`)).join('')}`);
A.statFix = d => { const s = W().stats; s[d.k] = clamp(s[d.k] + +d.n, 0, 5); save(); draw(); A.statEdit(); };
const heroSheet = () => {
  const w = W(), left = w.xp - w.spent; if (!w.made) return creation(); return `<div class="card"><label>Name<input data-m="hero.name" value="${esc(C.hero.name)}"></label><label>Who are they?<textarea data-m="hero.look" rows="2">${esc(C.hero.look || '')}</textarea></label>${statRow()}<div class="row">${btn('Change stats', 'statEdit', {}, 'quiet')}</div></div>
  <div class="card tall"><h3>Condition</h3>${meters()}<p class="hint">Momentum can go up to +${maxMom()}. When you burn it, it goes back to +${resetMom()}.</p></div>
  <div class="card"><h3>Assets</h3>${assetList()}<div class="row">${btn(icon('plus') + ' Add an asset (3 experience)', 'advance')}</div></div>
  <div class="card"><h3>Experience</h3>${step('Earned', w.xp, 'xp')}<p>${left} to spend. ${left >= 2 ? M('advance', 'main') : 'You earn it by fulfilling vows.'}</p></div>
  <div class="card"><h3>Bonds</h3>${bar(w.friends.length, 'Bonds')}<p class="hint">Each bond fills a quarter of a box.</p>${friendList()}<div class="row">${M('forge_a_bond')}${M('test_your_bond')}${btn(icon('plus') + ' Add without rolling', 'frAdd', {}, 'quiet')}</div></div>
  <div class="card"><h3>Debilities</h3><p class="hint">Lasting trouble. Each one lowers the highest your momentum can go by 1. The app marks these when a rule says so.</p><div class="opts debs">${Object.entries(DEB).map(([k, d]) => `<button data-a="deb" data-k="${k}" class="${w.deb[k] ? 'on' : ''}" aria-pressed="${!!w.deb[k]}"><b>${cap(k)}</b><span>${d}</span></button>`).join('')}</div></div>
  <div class="card"><label>Gear and other notes<textarea data-m="hero.gear" rows="4">${esc(C.hero.gear || '')}</textarea></label></div>${sect('truths', 'Your world’s truths', truthList())}<div class="row">${M('write_your_epilogue', 'quiet', 'End the story: Write Your Epilogue')}</div>`;
};
G.ironsworn = {
  credit: 'The map of the Ironlands was made by the owner of this app. Ironsworn was created by Shawn Tomkin (ironswornrpg.com). Moves, assets and oracles are licensed under Creative Commons Attribution 4.0 (creativecommons.org/licenses/by/4.0). Foes, truths and regions are licensed under Creative Commons Attribution-NonCommercial-ShareAlike 4.0 (creativecommons.org/licenses/by-nc-sa/4.0). The data comes from the Datasworn project and is reformatted for this app. This app is free and is not connected to the publisher.',
  create() { C.iw = fresh(); }, top: () => W().made ? meters() : '', play: nowTab, sheet: heroSheet
};
