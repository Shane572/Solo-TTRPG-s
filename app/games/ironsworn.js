'use strict';
// Ironsworn + Delve by Shawn Tomkin. All rules text comes from the official data in data-ironsworn.js.
{
const RANK = ['', 'Troublesome', 'Dangerous', 'Formidable', 'Extreme', 'Epic'], TICKS = [0, 12, 8, 4, 2, 1];
const STATS = { edge: 'Quick, agile, good at range', heart: 'Courage, charm, loyalty', iron: 'Strength, close combat', shadow: 'Stealth and deception', wits: 'Knowledge and observation' };
const DEB = { wounded: 'Badly hurt; health cannot rise', shaken: 'Despairing; spirit cannot rise', unprepared: 'Out of supplies; supply cannot rise', encumbered: 'Carrying too much', maimed: 'Permanent injury', corrupted: 'Permanent darkness', cursed: 'Marked by death', tormented: 'Haunted by a vision' };
const KIND = { vow: 'Vow', journey: 'Journey', delve: 'Delve', fight: 'Fight' };
const FIN = { vow: 'fulfill_your_vow', journey: 'reach_your_destination', delve: 'locate_your_objective', fight: 'end_the_fight' };
const mv = id => IW.moves.find(m => m.id === id), asset = id => IW.assets.find(a => a.id === id), foe = id => IW.foes.find(f => f.id === id);
const h = () => C.iw, debs = () => Object.values(h().deb).filter(Boolean).length;
const maxMom = () => 10 - debs(), resetMom = () => Math.max(0, 2 - debs());
const live = k => h().tracks.filter(t => !t.done && (!k || t.kind === k));
const fight = () => live('fight')[0];
const boxes = t => Math.floor(t.ticks / 4);
const bar = ticks => `<div class="track" role="img" aria-label="${Math.floor(ticks / 4)} of 10 boxes">${Array.from({ length: 10 }, (_, i) => `<i class="p${clamp(ticks - i * 4, 0, 4)}"></i>`).join('')}</div>`;
const mark = (t, n = 1) => { t.ticks = clamp(t.ticks + TICKS[t.rank] * n, 0, 40); };
let R = null; // the move being made

function change(k, n) {
  const w = h(), lock = { health: 'wounded', spirit: 'shaken', supply: 'unprepared' }[k];
  if (k === 'momentum') { w.momentum = clamp(w.momentum + n, -6, maxMom()); return; }
  if (n > 0 && w.deb[lock]) { toast(`You are ${lock}, so ${k} cannot go up until that is cleared.`); return; }
  const was = w[k], want = was + n; w[k] = clamp(want, 0, 5);
  if (want < 0 && k !== 'supply') { w.momentum = clamp(w.momentum + want, -6, maxMom()); toast(`${cap(k)} is at 0, so the rest came off momentum.`); }
  if (k === 'supply' && w[k] === 0 && !w.deb.unprepared) { w.deb.unprepared = true; w.momentum = Math.min(w.momentum, maxMom()); toast('Supply is gone. You are now unprepared.'); }
}
const value = u => u === 'asset_control' ? Math.max(0, ...h().assets.filter(a => asset(a.id).c === 'Companion').map(a => a.hp)) : u in STATS ? h().stats[u] : h()[u] ?? 0;
const nice = u => u === 'asset_control' ? 'companion health' : u;

// ---- the move window ----
A.move = d => { const m = mv(d.id); if (!m) return; if (m.id === 'ask_the_oracle') { closeSheet(); setTab('tables'); return; } R = { m, add: +d.add || 0, track: d.track || null, used: [] }; showMove(); };
function helpers(m) {
  const l = []; for (const a of h().assets) asset(a.id).ab.forEach((b, i) => { if (a.on[i] && b.t.includes('/' + m.id + ')')) l.push(`<li><b>${esc(asset(a.id).n)}:</b> ${md(b.t).replace(/<\/?p>/g, '')}</li>`); });
  return l.length ? `<details class="sect" open><summary>Your assets that can help</summary><ul>${l.join('')}</ul></details>` : '';
}
function showMove() {
  const m = R.m, w = h(); let act = '';
  const suffer = { endure_harm: 'health', endure_stress: 'spirit' }[m.id];
  if (R.res) return showResult();
  if (suffer) act += `<p>First take the ${suffer === 'health' ? 'harm' : 'stress'}. In a fight that is your foe’s rank${fight() ? ` (${fight().rank})` : ''}; otherwise 1 is a scrape and 3 is grim. You are at ${w[suffer]} ${suffer}.</p><div class="row">${[1, 2, 3, 4, 5].map(n => btn('−' + n, 'suffer', { k: suffer, n }, R.suffered === n ? 'on' : '')).join('')}</div>`;
  if (m.type === 'action_roll') {
    act += `<div class="adds">${step('Bonus', (R.add > 0 ? '+' : '') + R.add, 'mvAdd', '', 'from assets, bonds or a good position')}</div>${helpers(m)}<h3>${m.opts.length > 1 ? 'How do you do it?' : 'Roll'}</h3><div class="opts">${m.opts.map((o, i) => { const vs = o.u.map(value), v = o.m === 'lowest' ? Math.min(...vs) : Math.max(...vs), u = o.u[vs.indexOf(v)]; return `<button data-a="mvRoll" data-i="${i}" data-u="${u}" data-v="${v}"><b>+${nice(u)} <i>${v}</i></b><span>${esc(o.t || (o.m === 'highest' ? 'Whichever is higher' : STATS[u] || ''))}</span></button>`; }).join('')}</div>`;
  } else if (m.type === 'progress_roll') {
    const k = Object.keys(FIN).find(x => FIN[x] === m.id), ts = live(k);
    act += ts.length ? `<p>You roll two ten-sided dice against your filled boxes. Beat both and it goes your way. Bonuses and momentum do not count here.</p><div class="opts">${ts.map(t => `<button data-a="mvProg" data-id="${t.id}"><b>${esc(t.name)}</b><span>${boxes(t)} of 10 boxes</span></button>`).join('')}</div>` : `<p>You have no ${KIND[k].toLowerCase()} under way.</p>`;
  } else if (m.type === 'special_track') { const b = m.id === 'write_your_epilogue' ? w.bonds : w.failure; act += `<p>You have ${Math.floor(b / 4)} full boxes.</p><div class="row">${btn('Roll the dice', 'mvSpecial', { v: Math.floor(b / 4) }, 'main')}</div>`; }
  if (m.id === 'reach_a_milestone') act += `<div class="opts">${live('vow').map(t => `<button data-a="trk" data-id="${t.id}" data-do="mark" data-close="1"><b>${esc(t.name)}</b><span>Mark progress (${boxes(t)} of 10)</span></button>`).join('') || '<p>You have no open vows.</p>'}</div>`;
  if (m.id === 'swear_an_iron_vow' && !R.track) act = `<div class="row">${btn('Write the vow', 'newTrack', { kind: 'vow' }, 'main')}</div>`;
  if (m.id === 'undertake_a_journey' && !live('journey').length) act = `<div class="row">${btn('Set out on a journey', 'newTrack', { kind: 'journey' }, 'main')}</div>`;
  if (m.id === 'enter_the_fray' && !fight()) act = `<div class="row">${btn('Choose your foe', 'newTrack', { kind: 'fight' }, 'main')}</div>`;
  if (m.id === 'discover_a_site') act = `<div class="row">${btn('Choose the place', 'newTrack', { kind: 'delve' }, 'main')}</div>`;
  if (m.id === 'advance') act = `<div class="row">${btn('Spend experience', 'advance', {}, 'main')}</div>`;
  if (m.id === 'reveal_a_danger') act = `<div class="row">${btn('Reveal a danger', 'danger', {}, 'main')}</div>`;
  if (m.id === 'find_an_opportunity') act = `<div class="row">${btn('Find an opportunity', 'tbl', { id: 'delve/oracles/moves/find_an_opportunity' }, 'main')}${btn('Take +1 momentum', 'meter', { k: 'momentum', n: 1 })}</div>`;
  if (m.id === 'forsake_your_vow') act = `<div class="opts">${live('vow').map(t => `<button data-a="forsake" data-id="${t.id}"><b>${esc(t.name)}</b><span>Give it up and lose ${t.rank} spirit</span></button>`).join('') || '<p>You have no open vows.</p>'}</div>`;
  if (m.id === 'wield_a_rarity') act += '<p class="hint">Rarities are unique treasures described in the Delve book.</p>';
  const rules = md(m.text), quick = m.type === 'action_roll' || m.type === 'progress_roll';
  sheet(m.n, `${m.trig ? `<p class="trig">${esc(plain(m.trig)).replace(/\.\.\.$/, '…')}</p>` : ''}${act}${quick ? `<details class="sect"><summary>Full rule</summary><div>${rules}</div></details>` : `<div class="rule">${rules}</div>`}`, { name: 'move' });
}
A.suffer = d => { change(d.k, -d.n); R.suffered = +d.n; log({ k: 'sys', h: `−${d.n} ${d.k}`, b: '' }); save(); draw(); showMove(); };
A.mvAdd = d => { R.add = clamp(R.add + +d.n, -3, 6); showMove(); };
A.mvRoll = async d => {
  const m = R.m, [a, x, y] = await dice([{ s: 6, l: 'action' }, { s: 10, l: 'challenge' }, { s: 10, l: 'challenge' }], `${m.n}: one d6 and two d10`);
  const w = h(), cancel = w.momentum < 0 && a === -w.momentum;
  const score = Math.min(10, (cancel ? 0 : a) + +d.v + R.add);
  R.res = { a, x, y, v: +d.v, u: d.u, score, cancel, kind: 'action' }; finish();
};
A.mvProg = d => { R.track = d.id; progress(boxes(h().tracks.find(t => t.id === d.id))); };
A.mvSpecial = d => progress(+d.v);
async function progress(score) { const [x, y] = await dice([{ s: 10, l: 'challenge' }, { s: 10, l: 'challenge' }], `${R.m.n}: two d10`); R.res = { x, y, score, kind: 'progress' }; finish(); }
const tierOf = (s, x, y) => (s > x) + (s > y);
function finish() {
  const r = R.res, w = h(); r.tier = tierOf(r.score, r.x, r.y); r.match = r.x === r.y;
  if (r.tier === 0 && R.m.id !== 'learn_from_your_failures') { w.failure = Math.min(40, w.failure + (r.kind === 'progress' ? 2 : 1)); }
  R.e = log({ k: 'roll', h: R.m.n + (r.u ? ` (+${nice(r.u)})` : ''), tier: r.tier, b: r.match ? 'Match: something extreme or unexpected.' : '', dice: [...(r.a ? [{ s: 6, v: r.a }] : []), { s: 10, v: r.x }, { s: 10, v: r.y }] });
  auto(); save(); draw(); showResult();
}
// Things the rules always do on a result, so you don't have to remember them.
function auto() {
  const f = fight(), id = R.m.id, t = R.res.tier;
  if (f) { if (['strike', 'clash'].includes(id)) f.init = t === 2; if (id === 'enter_the_fray') f.init = t === 2; if (['face_danger', 'secure_an_advantage'].includes(id)) { if (t === 0) f.init = false; else if (t === 2) f.init = true; else f.init = false; } }
}
// Reads the official result text and turns each "+1 momentum" or "-1 supply" into a button.
function effects(txt) {
  const out = [], rx = /([+-]\d+) (momentum|health|spirit|supply)/g;
  for (const block of txt.split(/\n\n+/)) for (const line of block.split('\n')) {
    const bullet = /^\s*\* /.test(line), t = plain(line.replace(/^\s*\* /, '')), parts = / or [+-]\d/.test(t) ? t.split(/ or (?=[+-]\d)/) : [t];
    for (const p of parts) { const fx = [...p.matchAll(rx)].map(m => [m[2], +m[1]]); if (fx.length) out.push({ l: (bullet && t.includes(':') ? t.split(':')[0] + ': ' : '') + fx.map(([k, n]) => `${n > 0 ? '+' : '−'}${Math.abs(n)} ${k}`).join(', '), fx }); }
  }
  return out;
}
function showResult() {
  const m = R.m, r = R.res, w = h(), f = fight(), burn = r.kind === 'action' && !r.burned && tierOf(w.momentum, r.x, r.y) > r.tier;
  let txt = m.out ? m.out[r.tier] : ''; if (!txt) txt = m.text;
  const fx = effects(txt); let more = '';
  if (f && ['strike', 'clash'].includes(m.id) && r.tier) { const plus = m.id === 'strike' && r.tier === 2 ? 1 : 0; more += `<h3>Inflict harm</h3><div class="row">${btn(`Simple weapon: ${1 + plus} harm`, 'harm', { n: 1 + plus })}${btn(`Deadly weapon (sword, axe, bow): ${2 + plus} harm`, 'harm', { n: 2 + plus })}${m.id === 'clash' && r.tier === 2 ? btn('Opening: +1 harm', 'harm', { n: 1 }) : ''}</div>`; }
  if (f && m.id === 'enter_the_fray' && r.tier === 1) more += `<div class="row">${btn('Prepare to act: take initiative', 'init', { v: 1 })}</div>`;
  const j = live('journey')[0], dv = live('delve')[0];
  if (m.id === 'undertake_a_journey' && r.tier && j) more += `<div class="row">${btn(`Mark progress on “${esc(j.name)}”`, 'trk', { id: j.id, do: 'mark' })}${btn('What is the waypoint?', 'waypoint')}</div>`;
  if (m.id === 'delve_the_depths' && dv) more += `<div class="row">${r.tier ? btn('Mark progress', 'trk', { id: dv.id, do: 'mark' }) : ''}${r.tier === 1 ? btn('Roll what happens', 'tbl', { id: 'delve/oracles/moves/delve_the_depths/' + r.u }) : ''}${btn('What do I see?', 'feature')}${r.tier === 0 ? btn('Reveal a danger', 'danger', {}, 'main') : ''}</div>`;
  if (m.id === 'forge_a_bond' && r.tier) more += `<div class="row">${btn('Mark the bond', 'bond', { n: 1 })}</div>`;
  if (R.track && r.kind === 'progress') { const t = w.tracks.find(x => x.id === R.track); if (t) { const xp = m.id === 'fulfill_your_vow' ? t.rank - (r.tier === 1) : 0; more += r.tier ? `<div class="row">${btn(xp ? `Finish, and gain ${xp} experience` : 'Mark it finished', 'trk', { id: t.id, do: 'done', xp, close: 1 }, 'main')}</div>` : `<div class="row">${t.kind === 'fight' ? btn('The fight is lost', 'trk', { id: t.id, do: 'done', close: 1 }) : btn('Carry on: clear all but one box, raise the rank', 'trk', { id: t.id, do: 'recommit', close: 1 })}${btn('Give it up', 'trk', { id: t.id, do: 'drop', close: 1 })}</div>`; } }
  if (m.id === 'learn_from_your_failures') more += `<div class="row">${btn(`Take ${[1, 2, 3][r.tier]} experience and clear the failure track`, 'learned', { n: [1, 2, 3][r.tier] })}</div>`;
  if (/pay_the_price/.test(txt)) more += `<div class="row">${btn(`${icon('dice')} Pay the price: roll for it`, 'tbl', { id: 'classic/oracles/moves/pay_the_price' })}</div>`;
  if (['endure_harm', 'endure_stress'].includes(m.id) && r.tier === 0 && w[m.id === 'endure_harm' ? 'health' : 'spirit'] === 0) more += `<p>You are at 0. Mark ${m.id === 'endure_harm' ? 'wounded or maimed' : 'shaken or corrupted'} on your sheet, or, if both are marked, roll:</p><div class="row">${btn('Mark ' + (m.id === 'endure_harm' ? 'wounded' : 'shaken'), 'deb', { k: m.id === 'endure_harm' ? 'wounded' : 'shaken' })}${btn('Roll on the table', 'tbl', { id: 'classic/oracles/moves/' + m.id })}</div>`;
  sheet(m.n, `<div class="result t${r.tier}">${diceRow([...(r.a ? [{ s: 6, v: r.a, l: 'action', c: r.cancel ? 'off' : '' }] : []), { s: 10, v: r.x, l: 'challenge', c: r.score > r.x ? 'win' : 'lose' }, { s: 10, v: r.y, l: 'challenge', c: r.score > r.y ? 'win' : 'lose' }])}
  <h3>${TIER[r.tier]}${r.match ? ', with a match' : ''}</h3><p class="sum">${r.burned ? `You burned momentum: ${r.score}` : r.kind === 'action' ? `${r.cancel ? '0 (cancelled by negative momentum)' : r.a} + ${r.v} ${nice(r.u)}${R.add ? ` + ${R.add} bonus` : ''} = ${r.score}` : `${r.score} boxes`} against ${r.x} and ${r.y}</p></div>
  ${r.match ? `<p class="hint">Both challenge dice match. ${r.tier === 2 ? 'Something wonderful or surprising comes with it.' : r.tier === 0 ? 'It is worse than you feared, or something strange happens.' : 'Add a twist.'}</p>` : ''}
  <div class="rule">${md(txt)}</div>
  ${burn ? `<div class="row">${btn(`Burn momentum (${w.momentum}) to make this a ${TIER[tierOf(w.momentum, r.x, r.y)].toLowerCase()}`, 'burn', {}, 'main')}</div>` : ''}
  ${fx.length ? `<h3>Apply it</h3><div class="row">${fx.map((e, i) => btn((R.used.includes(i) ? icon('check') + ' ' : '') + esc(e.l), 'fx', { i, fx: JSON.stringify(e.fx) }, R.used.includes(i) ? 'used' : '')).join('')}</div>` : ''}${more}
  <div class="meters">${meters()}</div><div class="row end"><button class="main" data-a="writeUp">Write what happens</button></div>`, { name: 'move' });
}
const redo = () => { if ($('#sheet').dataset.name === 'move' && R && R.res) showResult(); };
A.fx = d => { if (R.used.includes(+d.i)) return; for (const [k, n] of JSON.parse(d.fx)) change(k, n); R.used.push(+d.i); save(); draw(); showResult(); };
A.burn = () => { const w = h(), r = R.res; r.score = w.momentum; r.burned = true; if (r.tier === 0) w.failure = Math.max(0, w.failure - 1); r.tier = tierOf(r.score, r.x, r.y); w.momentum = resetMom(); R.used = []; R.e.tier = r.tier; const e = C.log.find(x => x.id === R.e.id); if (e) { e.tier = r.tier; e.b = 'Burned momentum. ' + (e.b || ''); } auto(); save(); draw(); showResult(); };
A.meter = d => { change(d.k, +d.n); save(); draw(); redo(); };
A.harm = d => { const f = fight(); if (!f) return; mark(f, +d.n); log({ k: 'sys', h: `${d.n} harm to ${f.name}`, b: `${boxes(f)} of 10 boxes` }); save(); draw(); toast(`${f.name}: ${boxes(f)} of 10 boxes filled.`); };
A.init = d => { const f = fight(); if (f) f.init = !!+d.v; save(); draw(); redo(); };
A.bond = d => { h().bonds = clamp(h().bonds + +d.n, 0, 40); save(); draw(); toast('Bonds updated.'); };
A.learned = d => { h().xp += +d.n; h().failure = 0; save(); closeSheet(); draw(); };
A.deb = d => { const w = h(); w.deb[d.k] = !w.deb[d.k]; w.momentum = Math.min(w.momentum, maxMom()); save(); draw(); if ($('#sheet').dataset.name === 'move') toast(`${cap(d.k)} ${w.deb[d.k] ? 'marked' : 'cleared'}.`); };
A.forsake = d => { const t = h().tracks.find(x => x.id === d.id); t.done = 'forsaken'; change('spirit', -t.rank); log({ k: 'sys', h: 'Vow forsaken', b: t.name }); save(); draw(); A.move({ id: 'endure_stress' }); };

// ---- vows, journeys, delves, fights ----
A.trk = d => {
  const w = h(), t = w.tracks.find(x => x.id === d.id); if (!t) return;
  if (d.do === 'mark') { mark(t); log({ k: 'sys', h: 'Progress', b: `${t.name}: ${boxes(t)} of 10` }); }
  if (d.do === 'unmark') t.ticks = Math.max(0, t.ticks - TICKS[t.rank]);
  if (d.do === 'done') { t.done = 'yes'; w.xp += +d.xp || 0; log({ k: 'sys', h: `${KIND[t.kind]} finished`, b: t.name + (+d.xp ? `. +${d.xp} experience` : '') }); }
  if (d.do === 'drop') { t.done = 'dropped'; log({ k: 'sys', h: `${KIND[t.kind]} abandoned`, b: t.name }); }
  if (d.do === 'recommit') { t.ticks = Math.min(t.ticks, 4); t.rank = Math.min(5, t.rank + 1); }
  if (d.do === 'delete') w.tracks = w.tracks.filter(x => x !== t);
  save(); if (d.close) closeSheet(); draw(); if (d.do === 'mark' && !d.close) toast(`${t.name}: ${boxes(t)} of 10 boxes.`);
};
let N = null;
A.newTrack = d => { N = { kind: d.kind, name: d.name || '', rank: +d.rank || 2, foe: d.foe || '', theme: d.theme || Object.keys(IW.themes)[4], domain: d.domain || Object.keys(IW.domains)[0], site: d.site ?? '', note: d.note || '' }; trackForm(); };
function trackForm() {
  const k = N.kind, intro = { vow: 'A vow is a promise your character cannot take back, and it is what drives the story. Say what you will do, and for whom.', journey: 'Name where you are going. A harder rank means a longer road.', delve: 'A perilous place to explore, room by room. Pick a published site, roll one up, or make your own.', fight: 'Who or what is it? The rank sets how tough it is and how much harm it does.' }[k];
  const rankTxt = { vow: ['', 'an errand', 'a real quest', 'a major quest', 'years of your life', 'a lifetime'], journey: ['', 'a day', 'a few days', 'weeks', 'a season', 'nobody comes back'], delve: ['', 'a few rooms', 'a proper dungeon', 'a deep one', 'vast', 'endless'], fight: ['', 'does 1 harm', 'does 2 harm', 'does 3 harm', 'does 4 harm', 'does 5 harm'] }[k];
  sheet({ vow: 'Swear an iron vow', journey: 'Set out', delve: 'Enter a perilous site', fight: 'Enter the fray' }[k], `<p>${intro}</p>
  ${k === 'vow' ? `<div class="row">${btn(icon('dice') + ' Draw a quest from the book', 'hook')}</div>${N.note ? `<blockquote>${md(N.note)}</blockquote>` : ''}` : ''}
  ${k === 'delve' ? `<label>Site<select id="nsite" data-c="nSite"><option value="">My own</option>${IW.sites.map((s, i) => `<option value="${i}" ${String(N.site) === String(i) ? 'selected' : ''}>${esc(s.n)} (${RANK[s.rank].toLowerCase()})</option>`).join('')}</select></label><div class="row">${btn(icon('dice') + ' Roll up a site', 'rollSite')}</div>${N.site !== '' ? `<blockquote>${md(IW.sites[N.site].d)}</blockquote>` : ''}<div class="two"><label>Theme<select id="nth" data-c="nKeep">${Object.entries(IW.themes).map(([i, t]) => `<option value="${i}" ${N.theme === i ? 'selected' : ''}>${t.n}</option>`).join('')}</select></label><label>Domain<select id="ndo" data-c="nKeep">${Object.entries(IW.domains).map(([i, t]) => `<option value="${i}" ${N.domain === i ? 'selected' : ''}>${t.n}</option>`).join('')}</select></label></div>` : ''}
  ${k === 'fight' ? `<label>From the book<select id="nfoe" data-c="nFoe"><option value="">Someone else</option>${[...new Set(IW.foes.map(f => f.g))].map(g => `<optgroup label="${g}">${IW.foes.filter(f => f.g === g).map(f => `<option value="${f.id}" ${N.foe === f.id ? 'selected' : ''}>${esc(f.n)}, ${RANK[f.rank].toLowerCase()}</option>`).join('')}</optgroup>`).join('')}</select></label>${N.foe ? foeText(foe(N.foe)) : ''}` : ''}
  <label>${{ vow: 'I swear that I will…', journey: 'Destination', delve: 'Name of the place', fight: 'Name' }[k]}<input id="nname" value="${esc(N.name)}" autocomplete="off"></label>
  <fieldset><legend>Rank</legend><div class="opts ranks">${[1, 2, 3, 4, 5].map(r => `<button data-a="nRank" data-r="${r}" class="${N.rank === r ? 'on' : ''}"><b>${RANK[r]}</b><span>${rankTxt[r]}</span></button>`).join('')}</div></fieldset>${k !== 'fight' ? '<p class="hint">New to this? Dangerous is a good size for a first one.</p>' : ''}
  <div class="row end"><button class="main" data-a="nGo">${{ vow: 'Swear it', journey: 'Set out', delve: 'Go in', fight: 'Fight' }[k]}</button></div>`);
}
const keepN = () => { if ($('#nname')) N.name = $('#nname').value; if ($('#nth')) { N.theme = $('#nth').value; N.domain = $('#ndo').value; } };
A.nKeep = keepN; A.nRank = d => { keepN(); N.rank = +d.r; trackForm(); };
A.nSite = (d, el) => { keepN(); N.site = el.value; if (el.value !== '') { const s = IW.sites[el.value]; N.name = s.n; N.rank = s.rank; N.theme = s.th; N.domain = s.do; } trackForm(); };
A.nFoe = (d, el) => { keepN(); N.foe = el.value; if (el.value) { const f = foe(el.value); N.name = f.n; N.rank = f.rank; } trackForm(); };
A.rollSite = async () => { const t = plain((await rollTable('delve/oracles/site_nature/theme')).raw), o = plain((await rollTable('delve/oracles/site_nature/domain')).raw), nm = (await rollTable('delve/oracles/site_name/format')).text; const by = (x, n) => Object.keys(x).find(k => x[k].n.toLowerCase() === n.toLowerCase()); N.site = ''; N.theme = by(IW.themes, t) || N.theme; N.domain = by(IW.domains, o) || N.domain; N.name = nm; trackForm(); };
A.hook = () => { keepN(); const pool = [...IW.foes.map(f => [f.q, f.n]), ...IW.truths.flatMap(t => t.o.map(o => [o.q, t.n]))].filter(x => x[0]); const [q] = pick(pool); N.note = q; trackForm(); };
A.nGo = () => {
  keepN(); if (!N.name.trim()) { toast('Give it a name first.'); return $('#nname').focus(); }
  const t = { id: uid(), kind: N.kind, name: N.name.trim(), rank: N.rank, ticks: 0, note: plain(N.note) };
  if (N.kind === 'fight') { t.foe = N.foe; t.init = false; } if (N.kind === 'delve') { t.theme = N.theme; t.domain = N.domain; t.site = N.site; }
  h().tracks.push(t); log({ k: 'sys', h: { vow: 'Iron vow', journey: 'Journey begins', delve: 'Entering', fight: 'A fight' }[N.kind], b: `${t.name} (${RANK[t.rank].toLowerCase()})` }); save(); draw();
  A.move({ id: { vow: 'swear_an_iron_vow', journey: 'undertake_a_journey', delve: 'delve_the_depths', fight: 'enter_the_fray' }[N.kind], track: t.id });
};
const foeText = f => `<div class="foe"><h3>${esc(f.n)}</h3><p class="hint">${f.g}. ${RANK[f.rank]}: ${f.rank} harm.</p><p><b>Looks like:</b> ${esc(f.feat.join('; '))}</p><p><b>Wants to:</b> ${esc(f.dr.join('; ').toLowerCase())}</p><p><b>Fights by:</b> ${esc(f.tac.join('; ').toLowerCase())}</p><details><summary>Read more</summary>${md(f.d)}</details></div>`;
A.lore = d => { const f = foe(d.id), r = IW.regions[d.id], x = IW.themes[d.id] || IW.domains[d.id]; if (f) sheet(f.n, foeText(f) + `<div class="row">${btn('Fight it', 'newTrack', { kind: 'fight', foe: f.id, name: f.n, rank: f.rank }, 'main')}</div>`); else if (r) sheet(r.n, md(r.d || '')); else if (x) sheet(x.n, md(x.d || x.s)); };
A.foes = () => sheet('Foes', [...new Set(IW.foes.map(f => f.g))].map(g => `<h3>${g}</h3><div class="row">${IW.foes.filter(f => f.g === g).map(f => btn(esc(f.n), 'lore', { id: f.id })).join('')}</div>`).join(''));
const site = () => live('delve')[0];
async function onCards(title, which, rest) {
  const t = site(), th = IW.themes[t?.theme], dm = IW.domains[t?.domain]; const [v] = await dice([{ s: 100, l: 'd100' }], title);
  const hit = l => l.find(r => v >= r[0] && v <= r[1]); const row = (th && hit(th[which])) || (dm && hit(dm[which])) || (rest && hit(IW.tables[rest].r)); const text = row ? row[2] : 'Something you have not seen before';
  log({ k: 'oracle', h: title, b: plain(text), dice: [{ s: 100, v }] }); save(); draw();
  sheet(title, `${diceRow([{ s: 100, v }])}<div class="big">${md(text)}</div>${which === 'x' ? `<div class="row">${btn('Who lives here?', 'denizen')}${btn('Trap: what kind?', 'spark', { t: 'delve/oracles/trap/trap,delve/oracles/trap/component', h: 'Trap' })}</div>` : ''}<div class="row end">${btn('Roll again', which === 'x' ? 'danger' : 'feature')}${btn('Write about it', 'writeUp', {}, 'main')}</div>`);
}
A.danger = () => onCards('Danger', 'x', 'delve/oracles/moves/reveal_a_danger'); A.feature = () => onCards('What you see', 'f');
A.denizen = async () => {
  const t = site(), s = t && t.site !== '' && t.site != null ? IW.sites[t.site] : null; let f, v;
  if (s) { [v] = await dice([{ s: 100, l: 'd100' }], 'Who lives here?'); const r = s.den.find(x => v >= x[0] && v <= x[1]); f = r && foe(r[2]); if (r && r[3] && f) f = { ...f, n: `${r[3]} (${f.n})` }; }
  if (!f) { const g = { 'delve/site_themes/haunted': 'Horror', 'delve/site_themes/infested': 'Animal', 'delve/site_themes/wild': 'Beast', 'delve/site_themes/fortified': 'Ironlander' }[t?.theme]; f = pick(IW.foes.filter(x => !g || x.g === g)); }
  log({ k: 'oracle', h: 'Denizen', b: f.n }); save(); draw(); sheet('Who lives here?', `${s && !IW.foes.some(x => x.n === f.n) ? '' : ''}${foeText(f)}<div class="row end">${btn('Someone else', 'denizen')}${btn('Fight', 'newTrack', { kind: 'fight', foe: f.id, name: f.n, rank: f.rank }, 'main')}</div>`);
};
A.waypoint = async () => { const a = (await rollTable('classic/oracles/place/descriptor')).text, b = (await rollTable('classic/oracles/place/location')).text; log({ k: 'oracle', h: 'Waypoint', b: `${a} ${b.toLowerCase()}` }); save(); draw(); sheet('Waypoint', `<div class="big"><p>${esc(a)} ${esc(b.toLowerCase())}</p></div><div class="row end">${btn('Roll again', 'waypoint')}${btn('Write about it', 'writeUp', {}, 'main')}</div>`); };
A.advance = () => { const w = h(), x = w.xp - w.spent; sheet('Spend experience', `<p>You have <b>${x}</b> to spend. A new asset costs 3. Upgrading one you own costs 2: tap the ability on your sheet.</p><div class="row">${btn('Add an asset (3)', 'assets', { pay: 3 }, x >= 3 ? 'main' : '')}${btn('Close', 'closeSheet')}</div>`); };
let AF = { c: 'Path', pay: 0 };
A.assets = d => { AF.pay = +d.pay || 0; if (d.c) AF.c = d.c; const have = h().assets.map(a => a.id); sheet('Assets', `<p>Assets are what makes your character theirs: talents, companions, rituals.${h().made ? '' : ` Choose three to begin with. You have ${have.length}.`}</p><nav class="pills">${['Path', 'Combat Talent', 'Companion', 'Ritual'].map(c => btn(c, 'assets', { c, pay: AF.pay }, AF.c === c ? 'on' : '')).join('')}</nav>${IW.assets.filter(a => a.c === AF.c).map(a => `<div class="asset"><h3>${esc(a.n)}</h3>${a.req ? `<div class="hint">${md(a.req)}</div>` : ''}<ul>${a.ab.map(b => `<li class="${b.on ? 'on' : ''}">${b.n ? `<b>${esc(b.n)}:</b> ` : ''}${md(b.t).replace(/<\/?p>/g, '')}</li>`).join('')}</ul>${have.includes(a.id) ? '<p class="hint">You have this.</p>' : btn('Take it', 'takeAsset', { id: a.id }, 'main')}</div>`).join('')}`, { wide: true }); };
const addAsset = (w, id) => { const a = asset(id), on = a.ab.map(b => b.on); if (!on.some(Boolean)) on[0] = true; w.assets.push({ id, on, hp: a.hp, name: '', ct: a.ct.map(() => 0) }); };
A.takeAsset = d => { const w = h(); if (AF.pay && w.xp - w.spent < AF.pay) return toast(`That costs ${AF.pay} experience, and you have ${w.xp - w.spent}.`); w.spent += AF.pay; addAsset(w, d.id); log({ k: 'sys', h: 'New asset', b: asset(d.id).n }); save(); draw(); if (AF.pay || w.assets.length >= 3) closeSheet(); else A.assets({ c: AF.c }); };
A.dropAsset = d => { h().assets.splice(+d.i, 1); save(); draw(); };
A.ability = d => { const w = h(), a = w.assets[d.i]; if (a.on[d.j]) { a.on[d.j] = false; if (w.made) w.spent = Math.max(0, w.spent - 2); } else { if (w.made && w.xp - w.spent < 2) return toast(`Upgrading costs 2 experience, and you have ${w.xp - w.spent}.`); a.on[d.j] = true; if (w.made) w.spent += 2; } save(); draw(); };
A.aHp = d => { const a = h().assets[d.i]; a.hp = clamp(a.hp + +d.n, 0, asset(a.id).hp); save(); draw(); };
A.aCt = d => { const a = h().assets[d.i], c = asset(a.id).ct[d.j]; a.ct[d.j] = clamp((a.ct[d.j] || 0) + +d.n, 0, c.max || 1); save(); draw(); };
A.xp = d => { h().xp = Math.max(h().spent, h().xp + +d.n); save(); draw(); };
A.failure = d => { h().failure = clamp(h().failure + +d.n, 0, 40); save(); draw(); };

// ---- making a character ----
const PRE = [['A fighter', 'iron', 'edge', 'heart'], ['A sneak', 'shadow', 'edge', 'wits'], ['A leader', 'heart', 'iron', 'wits'], ['A seeker', 'wits', 'heart', 'shadow'], ['A hunter', 'edge', 'wits', 'iron']];
const DARK = ['revenant', 'slayer', 'battle_scarred', 'outcast', 'oathbreaker', 'spirit_bound', 'lightbearer', 'hound', 'raven', 'swordmaster', 'ironclad', 'long_arm', 'sunderer', 'cutthroat', 'ward', 'keen', 'veteran', 'shadow_kin', 'banner_sworn', 'talisman'].filter(asset);
A.preset = d => { const p = PRE[d.i], w = h(); w.stats = { edge: 1, heart: 1, iron: 1, shadow: 1, wits: 1 }; w.stats[p[1]] = 3; w.stats[p[2]] = 2; w.stats[p[3]] = 2; save(); draw(); };
A.stat = d => { const w = h(); w.stats[d.k] = clamp(w.stats[d.k] + +d.n, 0, 5); save(); draw(); };
A.iwName = async () => { C.hero.name = (await rollTable('classic/oracles/name/ironlander/' + pick(['a', 'b']))).text; save(); draw(); };
A.randHero = async () => { const own = S.own; S.own = false; await A.iwName(); A.preset({ i: rnd(PRE.length) - 1 }); const w = h(); w.assets = []; const m = Object.entries(w.stats).sort((a, b) => b[1] - a[1])[0][0]; const wants = { iron: 'swordmaster', edge: 'archer', shadow: 'cutthroat', heart: 'hound', wits: 'slayer' }[m]; addAsset(w, wants); while (w.assets.length < 3) { const x = pick(DARK); if (!w.assets.some(a => a.id === x)) addAsset(w, x); } C.hero.look = `${(await rollTable('classic/oracles/character/descriptor')).text}, and wants to ${(await rollTable('classic/oracles/character/goal')).text.toLowerCase()}.`; S.own = own; save(); draw(); };
A.truth = d => { h().truths[d.i] = +d.j; save(); draw(); }; A.truthsDark = () => { IW.truths.forEach((t, i) => h().truths[i] = ['Horrors', 'Beasts', 'Mysticism', 'The Old World', 'Legacies', 'Firstborn'].includes(t.n) ? 2 : rnd(3) - 1); save(); draw(); };
A.iwDone = () => { const w = h(), s = Object.values(w.stats).sort().join(); if (!C.hero.name.trim()) return toast('Your character needs a name.'); if (w.assets.length < 3) return toast('Choose three assets first, or let the app make a character.');
  w.made = true; const bg = $('#bg')?.value.trim(); if (bg) w.tracks.push({ id: uid(), kind: 'vow', name: bg, rank: 4, ticks: 0, note: 'Background vow' }); if (s !== '1,1,2,2,3') toast('Those stats are not the usual 3, 2, 2, 1, 1. That is fine if you meant it.');
  log({ k: 'scene', h: `${C.hero.name} sets out`, b: C.hero.look || '' }); save(); draw(); };
const statGrid = () => `<div class="stats">${Object.keys(STATS).map(k => `<div class="stat"><span>${cap(k)}</span><b>${h().stats[k]}</b><small>${STATS[k]}</small><div>${btn(icon('minus'), 'stat', { k, n: -1 })}${btn(icon('plus'), 'stat', { k, n: 1 })}</div></div>`).join('')}</div>`;
const assetList = () => h().assets.map((a, i) => { const x = asset(a.id); return `<div class="asset"><header><h3>${esc(x.n)}</h3><small>${x.c}</small>${btn(icon('x'), 'dropAsset', { i }, 'dot')}</header>${x.f.length ? x.f.map((f, j) => `<label>${cap(esc(f))}<input data-m="iw.assets.${i}.${j ? 'f' + j : 'name'}" value="${esc(a[j ? 'f' + j : 'name'] || '')}"></label>`).join('') : ''}${x.hp ? step('Health', `${a.hp}/${x.hp}`, 'aHp', `data-i="${i}"`) : ''}${x.ct.map((c, j) => step(cap(c.l), c.max ? `${a.ct[j]}/${c.max}` : a.ct[j] ? 'Yes' : 'No', 'aCt', `data-i="${i}" data-j="${j}"`)).join('')}<ul>${x.ab.map((b, j) => `<li><button class="tick ${a.on[j] ? 'on' : ''}" data-a="ability" data-i="${i}" data-j="${j}" aria-pressed="${!!a.on[j]}" aria-label="Ability ${j + 1}">${a.on[j] ? icon('check') : ''}</button><div>${b.n ? `<b>${esc(b.n)}:</b> ` : ''}${md(b.t).replace(/<\/?p>/g, '')}</div></li>`).join('')}</ul></div>`; }).join('');
const truthList = () => `<p>These decide what is true about your world. Pick what appeals. There are no right answers.</p><div class="row">${btn(icon('dice') + ' Pick a grim set for me', 'truthsDark')}</div>${IW.truths.map((t, i) => `<fieldset><legend>${esc(t.n)}</legend><div class="opts long">${t.o.map((o, j) => `<button data-a="truth" data-i="${i}" data-j="${j}" class="${h().truths[i] === j ? 'on' : ''}"><span>${esc(plain(o.d))}</span></button>`).join('')}</div></fieldset>`).join('')}`;
const creation = () => `${coachCard('Make your character', 'You are an Ironsworn: someone who swears vows on iron and has to keep them, in a cold land that does not want people in it. Make one yourself below, or let the app do it and change what you like.', btn(icon('dice') + ' Make one for me', 'randHero', {}, 'main'))}
  <div class="card"><label>Name<div class="with"><input data-m="hero.name" value="${esc(C.hero.name)}">${btn(icon('dice'), 'iwName', {}, 'sq')}</div></label><label>In a line, who are they?<input data-m="hero.look" value="${esc(C.hero.look || '')}" placeholder="A gravedigger’s daughter who came back"></label>
  <h3>Stats</h3><p class="hint">Share out 3, 2, 2, 1, 1. Start from a type:</p><div class="row">${PRE.map((p, i) => btn(p[0], 'preset', { i })).join('')}</div>${statGrid()}
  <h3>Assets (${h().assets.length} of 3)</h3>${assetList()}<div class="row">${btn(icon('plus') + ' Choose an asset', 'assets', {}, h().assets.length < 3 ? 'main' : '')}</div>
  <label>A vow from your past (optional). What have you sworn, long ago, that will take years?<input id="bg" placeholder="Find out who burned my village"></label></div>${sect('truths', 'Your world’s truths (optional)', truthList())}<div class="row end"><button class="main big-btn" data-a="iwDone">Begin</button></div>`;

const meters = () => { const w = h(); return ['health', 'spirit', 'supply'].map(k => step(cap(k), `${w[k]}<small>/5</small>`, 'meter', `data-k="${k}"`)).join('') + step('Momentum', `${w.momentum > 0 ? '+' : ''}${w.momentum}<small>/${maxMom()}</small>`, 'meter', 'data-k="momentum"'); };
const M = (id, cls = '', label, data = {}) => btn(label || esc(mv(id).n), 'move', { id, ...data }, cls);
function trackCard(t) {
  let b = '';
  if (t.kind === 'fight') { const f = foe(t.foe); b = `<p class="init ${t.init ? 'you' : ''}">${t.init ? 'You have the initiative.' : `${esc(t.name)} has the initiative.`} <button class="ref" data-a="init" data-v="${t.init ? 0 : 1}">Switch</button></p>${f ? `<p class="hint">It might: ${esc(pick(f.tac).toLowerCase())}.</p>` : ''}<div class="row">${t.init ? M('strike', 'main') : M('clash', 'main')}${M('secure_an_advantage')}${M('face_danger', '', 'Avoid it: face danger')}${t.init ? '' : M('turn_the_tide')}${M('endure_harm', '', 'I got hurt')}${boxes(t) >= 4 || t.init ? M('end_the_fight', boxes(t) >= 7 ? 'main' : '') : ''}${f ? btn('About this foe', 'lore', { id: f.id }) : ''}</div>`; }
  if (t.kind === 'journey') b = `<div class="row">${M('undertake_a_journey', 'main', 'Travel on')}${M('make_camp')}${btn('What is here?', 'waypoint')}${M('reach_your_destination', boxes(t) >= 7 ? 'main' : '', 'Arrive')}</div>`;
  if (t.kind === 'delve') b = `<p class="hint">${IW.themes[t.theme]?.n} ${IW.domains[t.domain]?.n.toLowerCase()}. ${esc(IW.themes[t.theme]?.s || '')}</p><div class="row">${M('delve_the_depths', 'main', 'Go deeper')}${btn('What do I see?', 'feature')}${btn('Reveal a danger', 'danger')}${btn('Who lives here?', 'denizen')}${M('locate_your_objective', boxes(t) >= 7 ? 'main' : '', 'Find what I came for')}${M('escape_the_depths', '', 'Get out')}</div>`;
  if (t.kind === 'vow') b = `${t.note ? `<p class="hint">${esc(t.note)}</p>` : ''}<div class="row">${btn('I made real progress', 'trk', { id: t.id, do: 'mark' })}${M('fulfill_your_vow', boxes(t) >= 7 ? 'main' : '')}</div>`;
  return `<section class="card trk ${t.kind}"><header><small>${KIND[t.kind]}, ${RANK[t.rank].toLowerCase()}</small><h3>${esc(t.name)}</h3></header>${bar(t.ticks)}${b}<div class="fine"><button class="ref" data-a="trk" data-id="${t.id}" data-do="unmark">Undo a mark</button><button class="ref" data-a="trk" data-id="${t.id}" data-do="mark">Mark progress</button><button class="ref" data-a="trk" data-id="${t.id}" data-do="${t.kind === 'fight' ? 'done' : 'drop'}">${t.kind === 'fight' ? 'Fight over' : 'Abandon'}</button></div></section>`;
}
function coach() {
  const w = h(), v = live('vow'), f = fight();
  if (w.health === 0) return coachCard('You are at the edge', 'At 0 health, any more harm could kill you. Get out, or heal. In Ironsworn, death is a roll too: if it comes to that, face death.', M('heal') + M('escape_the_depths') + M('face_death'));
  if (w.spirit === 0) return coachCard('Your spirit is broken', 'At 0 spirit, more stress could end your story. Rest, or find company.', M('make_camp') + M('sojourn') + M('face_desolation'));
  if (f) return coachCard(f.init ? 'It is your moment' : 'Defend yourself', f.init ? 'With the initiative, you choose what happens. Strike to hurt them, or secure an advantage to build momentum. When their track is well filled, strike a strong hit and end the fight.' : 'They are acting and you are reacting. Clash to fight back, or face danger to dodge, block or run. Say what they are doing to you, then choose.');
  if (v.filter(t => t.note !== 'Background vow').length === 0) return coachCard('Swear a vow', 'Every Ironsworn story begins with a problem that somebody has to do something about. What has just happened? The book has dozens of quest ideas to draw from.', btn('Swear an iron vow', 'newTrack', { kind: 'vow' }, 'main') + btn('Start a scene first', 'scene'));
  if (live('delve').length) return coachCard('Inside', 'Each step is one roll. Look around, write a line about what you see, then go deeper. When the track is nearly full, find what you came for.');
  if (live('journey').length) return coachCard('On the road', 'Each roll brings you to a waypoint. Ask what is there. Not every waypoint needs a scene, only the ones that catch your interest.');
  if (Math.min(w.health, w.spirit, w.supply) <= 2) return coachCard('You are worn down', 'You could push on, but this is a good time to recover.', (w.health <= 2 ? M('heal') : '') + (w.supply <= 2 ? M('resupply') : '') + M('make_camp') + M('sojourn', '', 'Find a village: sojourn'));
  if (v.some(t => boxes(t) >= 8)) return coachCard('The end is near', 'One of your vows is nearly full. When the story feels ready, finish it.', M('fulfill_your_vow', 'main'));
  return coachCard('What do you do?', 'Think about your vow. What is the next step? Say it in plain words, then pick what fits.', M('gather_information', '', 'Look for answers') + btn('Travel somewhere', 'newTrack', { kind: 'journey' }) + btn('Enter a dangerous place', 'newTrack', { kind: 'delve' }) + M('compel', '', 'Persuade someone') + M('face_danger', '', 'Do something risky') + btn('Something attacks', 'newTrack', { kind: 'fight' }) + btn('Ask the oracle', 'tab', { t: 'tables' }));
}
const order = { fight: 0, delve: 1, journey: 2, vow: 3 };
G.ironsworn = {
  id: 'ironsworn', name: 'Ironsworn', by: 'Shawn Tomkin', tag: 'Dark fantasy', short: 'Swear a vow and see what it costs you. Explore barrows and ruins, fight the dead, and try to keep your word.',
  about: 'A grim, low-fantasy game made for solo play, and one of the best-loved solo games there is. You get the full move set, all 78 assets, the foes, and the dungeon-delving rules from Ironsworn: Delve, with 20 published sites.', time: 'Best for: a long story with one character. A session is 20 minutes to 2 hours.',
  credit: 'Ironsworn and Ironsworn: Delve were created by Shawn Tomkin. Moves, assets, oracles, themes and domains are licensed under Creative Commons Attribution 4.0 (creativecommons.org/licenses/by/4.0). Foes, truths, regions and sample sites are licensed under Creative Commons Attribution-NonCommercial-ShareAlike 4.0 (creativecommons.org/licenses/by-nc-sa/4.0). Data from the Datasworn project, reformatted for this app.',
  create() { C.iw = { stats: { edge: 2, heart: 2, iron: 3, shadow: 1, wits: 1 }, health: 5, spirit: 5, supply: 5, momentum: 2, deb: {}, xp: 0, spent: 0, assets: [], bonds: 0, failure: 0, tracks: [], truths: {}, made: false }; },
  sub: c => { const v = c.iw.tracks.filter(t => t.kind === 'vow' && !t.done).pop(); return v ? 'Sworn: ' + v.name : ''; },
  top: () => h().made ? meters() : '',
  play: () => h().made ? coach() + live().sort((a, b) => order[a.kind] - order[b.kind]).map(trackCard).join('') + sect('moves', 'All moves', [...new Set(IW.moves.map(m => m.g))].map(g => `<h3>${g.replace(/s$/, 's')}</h3><div class="row">${IW.moves.filter(m => m.g === g).map(m => M(m.id)).join('')}</div>`).join('')) + sect('finished', 'Finished and abandoned', h().tracks.filter(t => t.done).map(t => `<p>${esc(t.name)} <small>${KIND[t.kind].toLowerCase()}, ${t.done === 'yes' ? 'finished' : t.done}</small> <button class="ref" data-a="trk" data-id="${t.id}" data-do="delete">Remove</button></p>`).join('') || '<p class="hint">Nothing yet.</p>') : creation(),
  sheet: () => { const w = h(); if (!w.made) return creation(); return `<div class="card"><label>Name<input data-m="hero.name" value="${esc(C.hero.name)}"></label><label>Who are they?<textarea data-m="hero.look" rows="2">${esc(C.hero.look || '')}</textarea></label>${statGrid()}</div>
    <div class="card"><h3>Debilities</h3><p class="hint">Each one lowers your best possible momentum.</p><div class="opts debs">${Object.entries(DEB).map(([k, d]) => `<button data-a="deb" data-k="${k}" class="${w.deb[k] ? 'on' : ''}" aria-pressed="${!!w.deb[k]}"><b>${cap(k)}</b><span>${d}</span></button>`).join('')}</div></div>
    <div class="card"><h3>Experience</h3>${step('Earned', w.xp, 'xp')}<p>${w.xp - w.spent} to spend. ${w.xp - w.spent >= 2 ? btn('Advance', 'advance', {}, 'main') : ''}</p><h3>Bonds</h3>${bar(w.bonds)}<div class="row">${btn('Remove one', 'bond', { n: -1 })}${btn('Add one', 'bond', { n: 1 })}${M('forge_a_bond')}</div><h3>Failure (Delve)</h3>${bar(w.failure)}<p class="hint">Fills by itself when you miss. At 6 boxes you may learn from your failures.</p><div class="row">${btn('Less', 'failure', { n: -1 })}${btn('More', 'failure', { n: 1 })}${w.failure >= 24 ? M('learn_from_your_failures', 'main') : ''}</div></div>
    <div class="card"><h3>Assets</h3>${assetList()}</div><div class="card"><label>Gear and other notes<textarea data-m="hero.gear" rows="4">${esc(C.hero.gear || '')}</textarea></label></div>${sect('truths', 'Your world’s truths', truthList())}`; },
  ask: () => askD100(), groups: () => [['Quick sparks', ['Two words|classic/oracles/action_and_theme/action,classic/oracles/action_and_theme/theme', 'Place|classic/oracles/place/descriptor,classic/oracles/place/location', 'Village name|classic/oracles/settlement/quick_name/prefix,classic/oracles/settlement/quick_name/suffix', 'Fight event|delve/oracles/combat_event/method,delve/oracles/combat_event/target', 'Feature|delve/oracles/feature/aspect,delve/oracles/feature/focus', 'Monster|delve/oracles/monstrosity/size,delve/oracles/monstrosity/primary_form,delve/oracles/monstrosity/characteristics,delve/oracles/monstrosity/abilities']], ['Foes', 'foes']],
  lists: () => Object.entries(IW.tables).filter(([k]) => !/ask_the_oracle|delve_the_depths|_alt$/.test(k)).reduce((m, [k, t]) => ((m[t.g] ||= []).push(k), m), {}),
  place: async () => `${(await rollTable('classic/oracles/place/descriptor')).text} ${(await rollTable('classic/oracles/place/location')).text.toLowerCase()}`,
  person: async () => (await rollTable('classic/oracles/name/ironlander/' + pick(['a', 'b']))).text,
  rules: () => `<h3>In short</h3><p>Say what your character does. If it is risky, make the move that fits. Roll one six-sided die, add your stat, and compare with two ten-sided dice.</p><ul><li><b>Beat both, strong hit:</b> it works.</li><li><b>Beat one, weak hit:</b> it works, at a price.</li><li><b>Beat neither, miss:</b> things get worse. Pay the price.</li></ul><p>Ties go to the challenge dice.</p><h3>Momentum</h3><p>Good moves build momentum, from −6 to +10. After a roll you may burn it: your momentum replaces your score, then resets. The app offers this whenever it would help.</p><h3>Progress tracks</h3><p>Vows, journeys, delves and fights each have ten boxes. You fill them by making moves. When you think you are ready, you roll the challenge dice against the filled boxes. Waiting makes it safer, but every roll before then is another chance for things to go wrong.</p><h3>Every move</h3>${IW.moves.map(m => sect('r-' + m.id, `${esc(m.n)}${m.book === 'Delve' ? ' <small>Delve</small>' : ''}`, md(m.text))).join('')}`
};
}
// Ironsworn's "Ask the Oracle" (CC BY 4.0). Also used when you play from your own book.
const ODDS = [['Almost certain', 11], ['Likely', 26], ['50/50', 51], ['Unlikely', 76], ['Small chance', 91]];
const askBox = (inner, hint) => `<section class="card ask"><h3>Ask a yes or no question</h3><label><input id="askq" data-m="askq" value="${esc(C.askq || '')}" placeholder="Is anyone else in here?" aria-label="Your question"></label><p class="hint">${hint}</p>${inner}</section>`;
const askD100 = () => askBox(`<div class="opts odds">${ODDS.map((o, i) => `<button data-a="ask100" data-i="${i}"><b>${o[0]}</b></button>`).join('')}</div>`, 'How likely is a yes?');
const askDone = () => { C.askq = ''; save(); draw(); };
A.ask100 = async d => { const o = ODDS[d.i], q = (C.askq || '').trim(), [v] = await dice([{ s: 100, l: 'd100' }], q || 'Ask the oracle'), yes = v >= o[1], match = v === 100 || v % 11 === 0; const ans = yes ? 'Yes' : 'No';
  log({ k: 'oracle', h: q || 'The oracle', tl: ans, b: `${o[0]}.${match ? ' A match: something extreme, or a twist.' : ''}`, dice: [{ s: 100, v }] }); askDone();
  sheet(q || 'The oracle says', `${diceRow([{ s: 100, v }])}<div class="big ans"><p>${ans}</p></div><p class="hint">${o[0]}: yes on ${o[1]} or more.</p>${match ? '<p>The digits match, so this is an extreme result, or there is a twist you did not expect.</p>' : ''}<div class="row end">${btn('Two words for detail', 'spark', { t: 'classic/oracles/action_and_theme/action,classic/oracles/action_and_theme/theme', h: 'Two words' })}${btn('Write about it', 'writeUp', {}, 'main')}</div>`); };
A.spark = async d => { const t = d.t.split(','), r = []; for (const x of t) r.push(await rollTable(x)); const join = d.h === 'Village name' ? '' : d.h === 'Monster' ? '. ' : ' / ', b = r.map(x => x.text).join(join); log({ k: 'oracle', h: d.h, b, dice: r.map(x => ({ s: x.s, v: x.v })) }); save(); draw();
  sheet(d.h, `${diceRow(r.map(x => ({ s: x.s, v: x.v })))}<div class="big"><p>${esc(b)}</p></div><p class="hint">Hold this up against what is happening now. What does it make you think of?</p><div class="row end">${btn('Roll again', 'spark', d)}${btn('Write about it', 'writeUp', {}, 'main')}</div>`); };
