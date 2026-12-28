'use strict';
// Every Ironsworn move: what you roll, and exactly what each result lets you do. The wording shown on screen is the
// official text in data.js. The lists here only turn that text into buttons, so a rule cannot be forgotten.
const RANK = ['', 'Troublesome', 'Dangerous', 'Formidable', 'Extreme', 'Epic'], TICKS = [0, 12, 8, 4, 2, 1];
const STATS = { edge: 'Quick, agile, good at range', heart: 'Courage, charm, loyalty', iron: 'Strength, close combat', shadow: 'Stealth and deception', wits: 'Knowledge and observation' };
const KIND = { vow: 'Vow', journey: 'Journey', fight: 'Fight' };
// A roll that belongs to an asset, such as a ritual, works like any other move. Its id is asset/<asset>/<ability>.
const OWN = {}, mv = id => IW.moves.find(m => m.id === id) || (String(id).startsWith('asset/') ? OWN[id] ||= ownMove(id) : undefined);
const ownMove = id => { const [, a, j] = id.split('/'), x = asset(a), b = x?.ab[j]; return b?.mv && { id, n: b.mv.n === x.n ? x.n : `${x.n}: ${b.mv.n}`, g: x.c, type: 'action_roll', trig: b.mv.trig, text: b.t, opts: [{ m: 'player_choice', u: b.mv.u, t: '' }], out: b.mv.out, asset: a, ab: +j, ritual: x.c === 'Ritual' }; };
const asset = id => IW.assets.find(a => a.id === id), foe = id => IW.foes.find(f => f.id === id);
const W = () => C.iw, debs = () => Object.values(W().deb).filter(Boolean).length + oddDebs();
const maxMom = () => 10 - debs(), resetMom = () => Math.max(0, 2 - debs());
const live = k => W().tracks.filter(t => !t.done && (!k || t.kind === k)), trackOf = id => W().tracks.find(t => t.id === id);
const boxes = t => Math.floor(t.ticks / 4);
const bar = (ticks, what = '') => `<div class="track" role="img" aria-label="${what ? what + ': ' : ''}${Math.floor(ticks / 4)} of 10 boxes">${Array.from({ length: 10 }, (_, i) => `<i class="p${clamp(ticks - i * 4, 0, 4)}"></i>`).join('')}</div>`;
const markBy = (t, n) => { t.ticks = clamp(t.ticks + TICKS[t.rank] * n, 0, 40); };
const signed = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);

// The official text uses its own small mark-up. Move names in it become links that open the move.
function md(t) {
  const inline = s => esc(s).replace(/\[([^\]]+)\]\(id:classic\/moves\/\w+\/(\w+)\)/g, (_, n, id) => `<button class="ref" data-a="move" data-id="${id}">${n}</button>`).replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/__(.+?)__/g, '<b>$1</b>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|\W)[_*](\w[^_*]*?)[_*](?=\W|$)/g, '$1<i>$2</i>');
  return String(t || '').split(/\n\n+/).map(b => {
    const l = b.split('\n'); if (!b.trim()) return '';
    const m = b.match(/\{\{table:classic\/oracles\/([\w/]+)\}\}/); if (m) return `<div class="row">${btn(`${icon('dice')} Roll on this table`, 'tbl', { id: m[1] })}</div>`;
    if (l.length > 2 && /^[-|: ]+$/.test(l[1])) return `<table><tr>${l[0].split('|').map(c => `<th>${inline(c.trim())}</th>`).join('')}</tr>${l.slice(2).map(r => `<tr>${r.split('|').map(c => `<td>${inline(c.trim())}</td>`).join('')}</tr>`).join('')}</table>`;
    if (l.every(x => /^\s*[*-] /.test(x))) return `<ul>${l.map(x => `<li>${inline(x.replace(/^\s*[*-] /, ''))}</li>`).join('')}</ul>`;
    return `<p>${inline(l.join(' '))}</p>`;
  }).join('');
}
const flat = t => md(t).replace(/<\/?p>/g, ' ').trim();

// ---------- health, spirit, supply and momentum ----------
const LOCK = { health: 'wounded', spirit: 'shaken', supply: 'unprepared' };
const addDue = d => { W().due.push({ k: uid(), ...d }); };
// Applies a change the way the rules say, and says what happened. `rules` is off when you use the plain + and − buttons.
function change(k, n, rules = true) {
  const w = W(), was = w[k], out = [];
  if (k === 'momentum') {
    const want = was + n; w.momentum = clamp(want, -6, maxMom());
    if (want < -6 && rules) { addDue({ id: 'face_a_setback', amt: -6 - want }); out.push('Momentum is already at its lowest, so you face a setback'); }
    if (n > 0 && want > maxMom()) out.push(`Momentum stops at +${maxMom()}`);
  } else {
    if (n > 0 && w.deb[LOCK[k]]) return `You are ${LOCK[k]}, so ${k} cannot go up until that is cleared`;
    const want = was + n, top = topOf(k); w[k] = clamp(want, 0, top);
    if (want > top && was === top) out.push(`${cap(k)} is already full`);
    if (k === 'supply' && n < 0 && w.supply === 0 && was > 0 && has('outcast', 0)) { if (rules) { if (want < 0) out.push(change('momentum', want)); addDue({ id: 'asset/outcast/0' }); out.push('Your supply is gone, so see if you can scrape by (Outcast)'); return out.filter(Boolean).join('. '); } }
    else if (k === 'supply' && n < 0 && w.supply === 0 && !w.deb.unprepared) { w.deb.unprepared = true; w.momentum = Math.min(w.momentum, maxMom()); out.push('Your supply is gone, so you are now unprepared'); }
    if (want < 0 && rules) {
      if (k === 'supply') { addDue({ id: 'out_of_supply', amt: -want }); out.push('You have no supply left to lose, so something else has to go'); }
      else { out.push(`${cap(k)} is at 0, so the rest came off momentum`); const more = change('momentum', want); if (more) out.push(more); }
    }
  }
  return out.join('. ');
}
const comps = () => W().assets.map((a, i) => ({ a, i, x: asset(a.id) })).filter(c => c.x?.c === 'Companion');
const compName = c => c.a.name || c.x.n;
const value = u => u === 'asset_control' ? (W().assets[T()?.comp]?.hp ?? 0) : u in STATS ? W().stats[u] : u === 'hp' ? own('mammoth')?.hp || 0 : u === 'god' ? value(godStat() || 'none') : u === 'mask' ? value(mask()?.[0] || 'none') : /^\dlight$/.test(u) ? +u[0] : COUNTS[u] ? own(COUNTS[u])?.ct[0] || 0 : W()[u] ?? 0;
const COUNTS = { strength: 'commander', essence: 'invoke' };
const nice = u => u === 'asset_control' ? 'companion’s health' : u === 'hp' ? 'mammoth’s health' : u === 'god' ? godStat() || 'your god’s stat' : u === 'mask' ? mask()?.[0] || 'your mask’s stat' : /^\dlight$/.test(u) ? 'light' : u;

// ---------- what each result does ----------
// A group is a list of choices. must: it always happens. n: how many to choose. opt: you may choose fewer.
// A choice has a label and any of: fx (changes), run (something in DO), go (the move that comes next), next (+1 on the next move).
const one = (o, t = 'Choose one') => ({ n: 1, t, o }), must = (...o) => ({ must: true, n: o.length, t: '', o });
const f = (l, ...fx) => ({ l, fx: fx.map(x => x.split(' ')).map(([n, k]) => [k, +n]) });
const PAY = () => must({ l: 'Pay the Price', go: 'pay_the_price' });
const NEXT = { l: 'Make another move now, and add +1', next: 1 };
const HARM = (plus, t) => { const b = aidsOn(t).reduce((n, x) => x.b ?? n, trackOf(t?.track)?.bare); return b ? [{ l: `Inflict your harm: ${b + plus}`, run: 'harm', v: b + plus }] : ANYHARM(plus); };
const ANYHARM = plus => [{ l: `Simple weapon or bare hands: ${1 + plus} harm`, run: 'harm', v: 1 + plus }, { l: `Deadly weapon (sword, axe, spear, bow): ${2 + plus} harm`, run: 'harm', v: 2 + plus }];
const BOAST = [{ l: 'Grant first strike: your foe has the initiative', run: 'foeInit' }, { l: 'Bare yourself: no armor or shield, and your foe does 1 more harm', run: 'boast', v: 'open' }, { l: 'Hold no iron: no weapons, so your harm is 1', run: 'boast', v: 'bare' }, { l: 'Bloody yourself: Endure Harm (1 harm)', go: 'endure_harm', amt: 1 }, { l: 'To the death: this fight must end with a death' }].map(o => ({ ...o, fx: [['momentum', 1]] }));
const suffered = (k, bad, worse, t) => ({ 2: [one([{ ...f(`Shake it off: −1 momentum, +1 ${k}`, '-1 momentum', `+1 ${k}`), off: W()[k] === 0 ? `${cap(k)} is 0` : W().deb[bad] ? `You are ${bad}` : '' }, t.id === 'endure_harm' && aidIs(t, 'rage') ? f(`Embrace the pain: +${W().health} momentum`, `${W().health} momentum`) : f(k === 'health' ? 'Embrace the pain: +1 momentum' : 'Embrace the darkness: +1 momentum', '+1 momentum')])], 1: [], 0: [must(f('−1 momentum', '-1 momentum')), ...(t.zero ? [one([{ l: `Mark ${bad}`, run: 'deb', v: bad, off: W().deb[bad] ? 'Already marked' : '' }, { l: `Mark ${worse} (permanent)`, run: 'deb', v: worse, off: W().deb[worse] ? 'Already marked' : '' }, { l: 'Roll on the table', table: 'moves/endure_' + (k === 'health' ? 'harm' : 'stress') }], `You are at 0 ${k}. Choose one`)] : [])] });
// Assets can add to what you choose at camp.
const camp = t => CAMP.map(o => { const k = o.l.split(':')[0].toLowerCase(), l = aidsOn(t).flatMap(x => x.camp.filter(c => c[0] === k).map(c => [c[1], asset(x.id).n])); if (!l.length) return o; const c = { ...o, fx: (o.fx || []).map(x => [...x]) }; for (const [w, n] of l) { const y = c.fx.find(x => x[0] === w && x[1] > 0); if (y) y[1]++; else c.fx.push([w, 1]); if (k === 'partake') c.v++; c.l += `, and +1 ${w} more (${n})`; } return c; });
const CAMP = [{ l: 'Recuperate: +1 health, also for companions', fx: [['health', 1]], run: 'comps', v: 1 }, { l: 'Partake: −1 supply, +1 health, also for companions', fx: [['supply', -1], ['health', 1]], run: 'comps', v: 1 }, f('Relax: +1 spirit', '+1 spirit'), f('Focus: +1 momentum', '+1 momentum'), { l: 'Prepare: +1 when you next Undertake a Journey', run: 'camp' }];
const STAY = () => [['Mend: clear wounded, +1 health', 'wounded', 'health'], ['Hearten: clear shaken, +1 spirit', 'shaken', 'spirit'], ['Equip: clear unprepared, +1 supply', 'unprepared', 'supply']].map(([l, d, k]) => ({ l, run: 'clear', v: d, fx: [[k, 1]], off: W().deb[d] ? '' : `You are not ${d}` })).concat([{ l: 'Recuperate: +2 health, also for companions', fx: [['health', 2]], run: 'comps', v: 2, rec: 'health', off: W().deb.wounded && !comps().length ? 'You are wounded, so Mend first' : '' }, { ...f('Consort: +2 spirit', '+2 spirit'), rec: 'spirit', off: W().deb.shaken ? 'You are shaken, so Hearten first' : '' }, { ...f('Provision: +2 supply', '+2 supply'), rec: 'supply', off: W().deb.unprepared ? 'You are unprepared, so Equip first' : '' }, { ...f('Plan: +2 momentum', '+2 momentum'), rec: 'momentum' }, { l: 'Take a quest: Swear an Iron Vow, and add +1', go: 'swear_an_iron_vow', add: 1 }]);
const healing = (t, n = aidIs(t, 'heal') ? 3 : 2) => one([{ l: W().deb.wounded ? `You: clear wounded, then +${n} health` : `You: +${n} health`, run: 'clear', v: 'wounded', fx: [['health', n]] }, ...comps().map(c => ({ l: `${compName(c)}: +${n} health`, run: 'compHp', v: n, c: c.i })), { l: 'Someone else' }], 'Who are you healing?');
const xpFor = t => W().tracks.find(x => x.id === t.track)?.rank || 0;
const loseBond = { l: 'Clear the bond and Pay the Price', run: 'unbond', go: 'pay_the_price' };
// Each entry gives the groups for a [miss, weak hit, strong hit]. Moves that are missing here have nothing to apply.
const RES = {
  face_danger: () => [[PAY()], [one([f('You are delayed or lose advantage: −1 momentum', '-1 momentum'), { l: 'You are tired or hurt: Endure Harm (1 harm)', go: 'endure_harm', amt: 1 }, { l: 'You are afraid or dispirited: Endure Stress (1 stress)', go: 'endure_stress', amt: 1 }, f('You sacrifice resources: −1 supply', '-1 supply')])], [must(f('+1 momentum', '+1 momentum'))]],
  secure_an_advantage: () => [[PAY()], [must(f('+1 momentum', '+1 momentum'))], [one([{ ...NEXT, l: 'Take control: make another move now, and add +1' }, f('Prepare to act: +2 momentum', '+2 momentum')])]],
  gather_information: () => [[PAY()], [must(f('+1 momentum', '+1 momentum'))], [must(f('+2 momentum', '+2 momentum'))]],
  heal: t => [[PAY()], [healing(t), one([f('−1 supply', '-1 supply'), f('−1 momentum', '-1 momentum')], 'And it costs you. Choose one')], [healing(t)]],
  resupply: () => [[PAY()], [{ ...one([f('+1 supply, −1 momentum', '+1 supply', '-1 momentum'), f('+2 supply, −2 momentum', '+2 supply', '-2 momentum')], 'Choose how much to take, if any'), opt: 1 }], [must(f('+2 supply', '+2 supply'))]],
  make_camp: t => { const n = aidIs(t, 'more') ? 1 : 0; return [[PAY()], [{ n: 1 + n, t: n ? 'Choose two (Wildblood)' : 'Choose one', o: camp(t) }], [{ n: 2 + n, t: n ? 'Choose three (Wildblood)' : 'Choose two', o: camp(t) }]]; },
  undertake_a_journey: () => [[PAY()], [must({ l: 'Mark progress, −1 supply', run: 'mark', v: 1, fx: [['supply', -1]] })], [one([{ l: 'Use your resources well: mark progress', run: 'mark', v: 1 }, { l: 'Move at speed: mark progress, +1 momentum, −1 supply', run: 'mark', v: 1, fx: [['momentum', 1], ['supply', -1]] }])]],
  reach_your_destination: () => [[one([{ l: 'The journey goes on: clear all but one box, raise the rank', run: 'recommit' }, { l: 'Give up on this journey', run: 'drop' }], 'Does your journey continue?')], [must({ l: 'You arrive', run: 'done' })], [must({ l: 'You arrive', run: 'done' }), one([NEXT, f('+1 momentum', '+1 momentum')])]],
  compel: () => { const g = { n: 1, opt: 1, t: 'If you are asking them for information', o: [{ l: 'Gather Information now, and add +1', go: 'gather_information', add: 1 }] }; return [[PAY()], [must(f('+1 momentum', '+1 momentum')), g], [must(f('+1 momentum', '+1 momentum')), g]]; },
  sojourn: t => { const n = t.bond ? 1 : 0; return [[PAY()], [{ n: 1 + n, t: n ? 'Choose two (one, and one more for your bond)' : 'Choose one', o: STAY() }], [{ n: 2 + n, t: n ? 'Choose three (two, and one more for your bond)' : 'Choose two', o: STAY() }]]; },
  draw_the_circle: () => { const go = must({ l: 'Choose your foe and begin the duel', run: 'duel' }); return [[must({ l: 'Your foe has the initiative', run: 'foeInit' }), PAY(), go], [{ n: 1, opt: 1, t: 'You may make one boast for +1 momentum', o: BOAST }, go], [must(f('+1 momentum', '+1 momentum')), { n: 2, opt: 1, t: 'You may make up to two boasts, +1 momentum each', o: BOAST }, go]]; },
  forge_a_bond: () => [[PAY()], [one([{ l: 'You do what they ask: mark the bond', run: 'bond' }, { l: 'You swear to do it: mark the bond and Swear an Iron Vow', run: 'bond', go: 'swear_an_iron_vow' }, { l: 'You refuse or fail: Pay the Price', go: 'pay_the_price' }])], [must({ l: 'Mark the bond', run: 'bond' }), one([f('+1 spirit', '+1 spirit'), f('+2 momentum', '+2 momentum')])]],
  test_your_bond: () => [[must(loseBond)], [one([{ l: 'You do what they ask, and keep the bond' }, { l: 'You swear to do it: Swear an Iron Vow', go: 'swear_an_iron_vow' }, { ...loseBond, l: 'You refuse or fail: clear the bond and Pay the Price' }])], [one([f('+1 spirit', '+1 spirit'), f('+2 momentum', '+2 momentum')])]],
  write_your_epilogue: () => { const e = must({ l: 'Your story is over', run: 'over', v: 'retired' }); return [[e], [e], [e]]; },
  enter_the_fray: () => [[PAY()], [one([f('Bolster your position: +2 momentum', '+2 momentum'), { l: 'Prepare to act: take the initiative', run: 'myInit' }])], [must(f('+2 momentum', '+2 momentum'))]],
  strike: t => [[PAY()], [one(HARM(0, t), 'Inflict your harm. What are you fighting with?')], [one(HARM(1, t), 'Inflict your harm, with +1. What are you fighting with?')]],
  clash: t => [[PAY()], [one(HARM(0, t), 'Inflict your harm. What are you fighting with?'), PAY()], [one(HARM(0, t), 'Inflict your harm. What are you fighting with?'), one([f('Bolster your position: +1 momentum', '+1 momentum'), { l: 'Find an opening: +1 harm', run: 'harm', v: 1 }])]],
  end_the_fight: t => [[must({ l: 'You lose the fight', run: 'lost' }), PAY()], [must({ l: 'The foe is out of the fight', run: 'done' }), one([{ l: 'It is worse than you thought: Endure Harm', go: 'endure_harm', amt: xpFor(t) }, { l: 'You are overcome: Endure Stress', go: 'endure_stress', amt: xpFor(t) }, { l: 'Your victory is short-lived: a new danger or foe' }, { l: 'Collateral damage: something is lost, or someone pays' }, { l: 'You will pay for it: an objective falls out of reach' }, { l: 'Others will not forget: you are marked for vengeance' }])], [must({ l: 'The foe is out of the fight', run: 'done' })]],
  battle: () => [[PAY()], [PAY()], [must(f('+2 momentum', '+2 momentum'))]],
  endure_harm: t => suffered('health', 'wounded', 'maimed', t), endure_stress: t => suffered('spirit', 'shaken', 'corrupted', t),
  companion_endure_harm: t => [[must(f('−1 momentum', '-1 momentum')), ...(t.zero && t.res?.a === 1 ? [must({ l: 'Your companion is dead: take 1 experience for each marked ability', run: 'compDead' })] : [])], [], [must({ l: 'Your companion rallies: +1 health', run: 'compHp', v: 1, c: t.comp })]],
  face_death: () => [[must({ l: 'You are dead', run: 'over', v: 'died' })], [one([{ l: 'You die, after a noble sacrifice', run: 'over', v: 'died' }, { l: 'You take death’s bargain: mark cursed, and Swear an Iron Vow', run: 'deb', v: 'cursed', go: 'swear_an_iron_vow', rank: 3, clears: 'cursed' }])], []],
  face_desolation: () => [[must({ l: 'You are lost', run: 'over', v: 'was lost to despair' })], [one([{ l: 'You break, after a noble sacrifice', run: 'over', v: 'was lost to despair' }, { l: 'You see a dreadful future: mark tormented, and Swear an Iron Vow', run: 'deb', v: 'tormented', go: 'swear_an_iron_vow', rank: 3, clears: 'tormented' }])], []],
  swear_an_iron_vow: t => { const x = trackOf(t.track)?.clears; return [x ? [must({ l: x === 'cursed' ? 'Death does not accept your vow. You are dead' : 'The vision takes you. You are lost', run: 'over', v: x === 'cursed' ? 'died' : 'was lost to despair' })] : [one([f('You press on: −2 momentum', '-2 momentum'), { l: 'You give up: Forsake Your Vow', run: 'forsake' }])], [must(f('+1 momentum', '+1 momentum'))], [must(f('+2 momentum', '+2 momentum'))]]; },
  fulfill_your_vow: t => { const r = xpFor(t); return [[one([{ l: 'You recommit: clear all but one box, raise the rank', run: 'recommit' }, { l: 'You give up: Forsake Your Vow', run: 'forsake' }])], [must({ l: `The vow is done: ${r - 1} experience`, run: 'done', xp: r - 1 }), { n: 1, opt: 1, t: 'If you want to set things right', o: [{ l: 'Swear an Iron Vow, and add +1', go: 'swear_an_iron_vow', add: 1 }] }], [must({ l: `The vow is done: ${r} experience`, run: 'done', xp: r })]]; },
  out_of_supply: t => ({ none: [{ n: t.amt, rep: 1, t: `Give up ${t.amt} in all, in any mix that fits the story`, o: ['health', 'spirit', 'momentum'].map(k => ({ ...f(`−1 ${k}`, `-1 ${k}`), off: k !== 'momentum' && W()[k] === 0 ? `${cap(k)} is 0` : '' })) }] }),
  face_a_setback: t => ({ none: [{ n: t.amt, rep: 1, t: `Lose ${t.amt} in all. Use the first kind or the second, not both`, o: [...['health', 'spirit', 'supply'].map(k => ({ ...f(`−1 ${k}`, `-1 ${k}`), kind: 'a', off: W()[k] === 0 ? `${cap(k)} is 0` : '' })), ...live().map(x => ({ l: `Lose progress on “${x.name}”`, run: 'unmark', v: x.id, kind: 'b', off: x.ticks ? '' : 'No progress to lose' }))] }] })
};
const DO = {
  harm(o) { const t = trackOf(T().track); T().harm = (T().harm || 0) + o.v; if (t) { markBy(t, o.v); return `${t.name} has ${boxes(t)} of 10 boxes filled`; } },
  mark(o) { const t = trackOf(T().track); if (t) { markBy(t, o.v); return `${t.name}: ${boxes(t)} of 10 boxes`; } },
  unmark(o) { const t = trackOf(o.v); if (t) markBy(t, -1); },
  myInit() { const t = trackOf(T().track); if (t) t.init = true; }, foeInit() { const t = trackOf(T().track); if (t) t.init = false; else W().first = true; }, boast(o) { (W().boasts ||= {})[o.v] = 1; }, duel() { const w = W(); w.duel = { init: !w.first, ...w.boasts }; delete w.first; delete w.boasts; },
  deb(o) { const w = W(); w.deb[o.v] = true; w.momentum = Math.min(w.momentum, maxMom()); }, clear(o) { W().deb[o.v] = false; },
  comps(o) { for (const c of comps()) c.a.hp = Math.min(maxHp(c.a), c.a.hp + o.v); }, compHp(o) { const a = W().assets[o.c]; if (a) a.hp = Math.min(asset(a.id).hp, a.hp + o.v); },
  compDead() { const w = W(), a = w.assets[T().comp]; if (!a) return; const n = a.on.filter(Boolean).length; w.xp += n; w.assets.splice(T().comp, 1); return `You take ${n} experience`; },
  camp() { W().camp = true; }, bond() { const t = T(), a = t.pet != null && W().assets[t.pet]; return bondMark(t.who || '', a?.k); }, unbond() { const w = W(), i = w.friends.findIndex(x => x.id === T().friend); if (w.friends.length) w.friends.splice(i < 0 ? w.friends.length - 1 : i, 1); },
  done(o) { const t = trackOf(T().track), w = W(); if (t) { t.done = 'yes'; if (t.clears) w.deb[t.clears] = false; } if (o.xp) w.xp += o.xp; }, drop() { const t = trackOf(T().track); if (t) t.done = 'given up'; }, lost() { const t = trackOf(T().track); if (t) t.done = 'lost'; },
  recommit() { const t = trackOf(T().track); if (t) { t.ticks = Math.min(t.ticks, 4); t.rank = Math.min(5, t.rank + 1); } },
  forsake() { const t = trackOf(T().track); if (t) dropVow(t); }, over(o) { W().over = o.v; }
};
const dropVow = t => { t.done = 'forsaken'; addDue({ id: 'endure_stress', amt: t.rank }); };

// ---------- making a move ----------
// T() is the move on the table. It is kept in the saved game from the first change it makes until you press Done,
// so closing the window half way through never loses a result.
let P = null; const T = () => C?.iw?.turn || P;
const settle = id => { const l = W().due, i = l.findIndex(x => x.id === id); return i < 0 ? null : l.splice(i, 1)[0]; };
const NEEDS = { undertake_a_journey: 'journey', reach_your_destination: 'journey', enter_the_fray: 'fight', strike: 'fight', clash: 'fight', turn_the_tide: 'fight', end_the_fight: 'fight', swear_an_iron_vow: 'vow', fulfill_your_vow: 'vow', reach_a_milestone: 'vow', forsake_your_vow: 'vow' };
const SUFFER = { endure_harm: 'health', endure_stress: 'spirit', companion_endure_harm: 'companion' };
// The +1s that are written into the moves themselves.
const PLUS = {
  gather_information: () => ['You are in a community, or asking someone, that you share a bond with'], sojourn: () => ['You share a bond with this community'], draw_the_circle: () => ['You share a bond with this community'],
  compel: () => ['You share a bond with them (only when you roll +heart)'], swear_an_iron_vow: () => ['You are swearing to someone you share a bond with'],
  undertake_a_journey: t => { const j = trackOf(t.track); return j && !j.ticks ? ['You are setting off from a community you share a bond with'] : []; }
};
A.move = d => {
  const m = mv(d.id), w = C && W(); if (!m) return; if (!w?.made) return A.readMove(d);
  if (w.turn) { if (w.turn.id !== m.id) toast(`Finish ${mv(w.turn.id).n} first.`); return showMove(); }
  if (m.id === 'ask_the_oracle') { settle(m.id); save(); closeSheet(); return setTab('tables'); }
  const due = w.due.find(x => x.id === m.id && (!d.k || x.k === d.k)), k = NEEDS[m.id], l = k ? live(k) : [], amt = +(d.amt || due?.amt) || 0;
  P = { id: m.id, add: +d.add || due?.add || 0, track: d.track || (l.length === 1 || k === 'fight' ? l[0]?.id : ''), amt, mods: {}, aids: {}, rr: due?.rr || 0, pet: d.comp != null && d.comp !== '' ? +d.comp : null, next: nextN(m.id) > 0 && !SUFFER[m.id], camp: !!w.camp && m.id === 'undertake_a_journey', used: {}, res: null, comp: d.comp != null && d.comp !== '' ? +d.comp : comps()[0]?.i ?? -1, friend: w.friends[0]?.id || '', who: d.who || '' };
  if (m.id === 'swear_an_iron_vow' && !d.track) { P = null; return A.newTrack({ kind: 'vow', add: +d.add || due?.add || 0, rank: due?.rank || 2, clears: due?.clears || '' }); }
  if (['out_of_supply', 'face_a_setback'].includes(m.id) && amt) { w.turn = { ...P, res: { kind: 'none' } }; settle(m.id); note(m.n, `${amt} to give up`); save(); draw(); }
  if (m.id === 'advance') { settle(m.id); return A.advance(); }
  showMove();
};
function note(h, b) { return log({ k: 'sys', h, b: b || '' }); }
const chkRow = (on, a, data, l, sub = '') => `<button class="chk ${on ? 'on' : ''}" data-a="${a}" ${Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')} aria-pressed="${!!on}"><i>${on ? icon('check') : ''}</i><span>${l}${sub ? `<small>${sub}</small>` : ''}</span></button>`;
const chooser = (label, id, l, cur) => l.length > 1 ? `<label>${label}<select data-c="tPick" data-k="${id}">${l.map(x => `<option value="${esc(x.id)}" ${String(x.id) === String(cur) ? 'selected' : ''}>${esc(x.n)}</option>`).join('')}</select></label>` : '';
const bonusOf = (t, u) => t.add + aidAdd(t, u) + (t.next ? nextN(t.id) : 0) + (t.camp ? 1 : 0) + (t.mods[0] && !(t.id === 'compel' && u !== 'heart') ? 1 : 0);
// Reminders when a move does not fit the situation, by the rules.
function warnings(t) {
  const x = trackOf(t.track), l = [], w = W();
  if (t.id === 'strike' && x && !x.init) l.push(`${x.name} has the initiative, so you cannot Strike yet. Fight back with ${link('clash')}, or react with ${link('face_danger')}.`);
  if (t.id === 'clash' && x && x.init) l.push(`You have the initiative, so you do not need to Clash. ${link('strike')} instead.`);
  if (w.over) l.push('This character’s story is over.');
  if (t.id === 'turn_the_tide' && x?.tide) l.push('You have already turned the tide in this fight. It is only allowed once.');
  if (t.id === 'turn_the_tide' && x?.init) l.push('You already have the initiative, so there is nothing to steal.');
  if (t.id === 'end_the_fight' && x && !x.can) l.push('You can only do this straight after a strong hit in the fight. Make another move first.');
  if (t.id === 'face_death' && W().health > 0) l.push('This is for when you are on the brink of death. You still have health.');
  if (t.id === 'face_desolation' && W().spirit > 0) l.push('This is for when you are on the brink of despair. You still have spirit.');
  return l;
}
// Rules you still owe from the last move come first.
const owed = t => { const l = W().due.filter(d => d.id !== t.id); return l.length && !SUFFER[t.id] ? `<p class="note-rule">Before this, the rules say you still have to do: ${[...new Set(l.map(d => link(d.id)))].join(', ')}.</p>` : ''; };
const link = id => `<button class="ref" data-a="move" data-id="${id}">${mv(id).n}</button>`;
function showMove() {
  const t = T(), m = mv(t.id), w = W(); if (t.res) return showResult(); let act = ''; const no = warnings(t);
  const k = NEEDS[m.id], l = k ? live(k) : [], tr = trackOf(t.track);
  if (k && !l.length) act += `<p>You have no ${KIND[k].toLowerCase()} under way.</p><div class="row">${btn({ vow: 'Swear a vow', journey: 'Set out on a journey', fight: 'Choose your foe' }[k], 'newTrack', { kind: k }, 'main')}</div>`;
  else {
    if (k) act += chooser({ vow: 'Which vow?', journey: 'Which journey?', fight: 'Which foe?' }[k], 'track', [...(t.track ? [] : [{ id: '', n: 'Choose…' }]), ...l.map(x => ({ id: x.id, n: x.name }))], t.track);
    if (m.id === 'companion_endure_harm') act += comps().length ? chooser('Which companion?', 'comp', comps().map(c => ({ id: c.i, n: compName(c) })), t.comp) : '<p>You have no companion.</p>';
    if (m.id === 'test_your_bond') act += w.friends.length ? chooser('Which bond?', 'friend', w.friends.map(x => ({ id: x.id, n: x.n || 'A bond without a name' })), t.friend) : '<p>You have no bonds yet.</p>';
    if (m.id === 'forge_a_bond') act += `<label>Who is the bond with?<input data-t="who" value="${esc(t.who)}" placeholder="A person or a village"></label>`;
    if (SUFFER[m.id] && !(m.id === 'companion_endure_harm' && !comps().length)) act += sufferStep(t);
    if (m.type === 'action_roll' && !(SUFFER[m.id] && !t.hurt) && !(m.id === 'companion_endure_harm' && !comps().length) && (!k || t.track)) act += rollStep(t, m);
    if (m.type === 'progress_roll' && tr) act += aidBox(t) + `<div class="card inset">${bar(tr.ticks, tr.name)}<p>Roll two ten-sided dice and compare each one with your <b>${boxes(tr)} filled boxes</b>. No stat, no bonus, and momentum does not count.</p><div class="row">${btn(`${icon('dice')} Roll against ${boxes(tr)}`, 'mvProg', { v: boxes(tr) }, 'main')}</div></div>`;
    if (m.type === 'special_track') act += `<div class="card inset">${bar(w.friends.length, 'Bonds')}<p>Roll two ten-sided dice and compare each one with your <b>${Math.floor(w.friends.length / 4)} full boxes</b> of bonds.</p><div class="row">${btn(`${icon('dice')} Roll`, 'mvProg', { v: Math.floor(w.friends.length / 4) }, 'main')}</div></div>`;
    if (m.id === 'reach_a_milestone' && tr) act += aidBox(t) + `<div class="card inset">${bar(tr.ticks, tr.name)}<div class="row">${btn(`Mark progress on “${esc(tr.name)}”`, 'mvMile', {}, 'main')}</div></div>`;
    if (m.id === 'forsake_your_vow' && tr) act += `<div class="row">${btn(`Forsake “${esc(tr.name)}” and lose ${tr.rank} spirit`, 'mvForsake', {}, 'danger')}</div>`;
    if (m.id === 'turn_the_tide' && tr && !tr.tide && !tr.init) act += `<div class="row">${btn('Steal the initiative, and add +1 to your next move', 'mvTide', {}, 'main')}</div>`;
    if (m.id === 'aid_your_ally') act += '<p class="hint">This one matters when someone fights beside you. Playing alone, you will not need it often.</p>' + aidBox(t);
    if (m.id === 'pay_the_price') act += payStep() + aidBox(t);
    if (t.id === 'face_death' || t.id === 'face_desolation') { const x = aidsFor(t).find(x => x.pass); if (x) act += `<div class="row">${btn('Fated: take an automatic strong hit', 'mvPass')}</div>`; }
  }
  // A move that does not fit the situation can still be made, but only on purpose.
  if (no.length) act = no.map(s => `<p class="note-rule">${s}</p>`).join('') + (w.over ? '' : `<details class="sect"><summary>I know, make it anyway</summary>${act}</details>`);
  act = owed(t) + act;
  const quick = m.type !== 'no_roll' || ['reach_a_milestone', 'forsake_your_vow'].includes(m.id);
  sheet(m.n, `<p class="trig">${esc(plain(m.trig)).replace(/\.\.\.$/, '…')}</p>${act}${quick ? `<details class="sect"><summary>The full rule</summary><div class="rule">${md(m.text)}</div></details>` : `<div class="rule">${md(m.text)}</div>`}<div class="row">${inBook(m.n)}</div>`, { name: 'move' });
}
const inBook = q => C.book ? btn('Find it in my rulebook', 'inBook', { q }, 'quiet') : '';
const hits = x => Math.min(6, x.rank + (x.open ? 1 : 0));
function sufferStep(t) {
  const k = SUFFER[t.id], word = k === 'spirit' ? 'stress' : 'harm', w = W(), fi = live('fight')[0], comp = w.assets[t.comp], now = k === 'companion' ? comp?.hp : w[k];
  if (t.hurt) return `<p class="did">${icon('check')} ${esc(t.hurt)}</p>`;
  return `<div class="card inset"><h3>First, take the ${word}</h3><p>${t.amt ? `This one is <b>${t.amt}</b>.` : fi ? `${esc(fi.name)} is ${RANK[fi.rank].toLowerCase()}, so it does <b>${hits(fi)}</b>${fi.open ? ' (1 more, for your boast)' : ''}.` : `How bad is it? 1 is troublesome, 2 dangerous, 3 formidable, 4 extreme, 5 epic.`} You are at ${now} ${k === 'companion' ? 'health for your companion' : k}.</p><div class="row">${[1, 2, 3, 4, 5, ...(fi && hits(fi) > 5 ? [6] : [])].map(n => btn('−' + n, 'mvHurt', { n }, n === (t.amt || (fi && hits(fi))) ? 'main' : '')).join('')}</div>${t.id === 'endure_harm' && fi && has('shield_bearer', 2) && !own('shield_bearer').st?.broken ? `<div class="row">${btn('Sacrifice my shield, and ignore all the harm', 'mvShield')}</div>` : ''}</div>`;
}
function rollStep(t, m) {
  const w = W(), plus = (PLUS[m.id]?.(t) || [])[0]; let h = '';
  if (plus) h += chkRow(t.mods[0], 'tMod', { i: 0 }, plus, '+1');
  if (nextN(m.id) && !SUFFER[m.id]) h += chkRow(t.next, 'tNext', {}, `From ${esc(w.next.from)}`, '+' + nextN(m.id));
  if (w.camp && m.id === 'undertake_a_journey') h += chkRow(t.camp, 'tCamp', {}, 'You prepared when you made camp', '+1');
  if (m.id === 'forge_a_bond') h += chkRow(!!t.rr, 'tRr', {}, 'You have just fulfilled a vow for them', 'you may reroll any dice');
  h += aidBox(t) + `<details class="sect" ${t.add ? 'open' : ''}><summary>Add something else</summary><div class="adds">${step('Other bonus', signed(t.add) || '0', 'mvAdd', '', 'only if a rule says so')}</div></details>`;
  const opts = optsOf(t);
  return `${m.id === 'enter_the_fray' ? '<p>Who has control as the fight begins?</p>' : ''}${h}<h3>${opts.length > 1 ? 'How do you do it?' : 'Roll'}</h3><div class="opts">${opts.map((o, i) => { const vs = o.u.map(value), v = o.m === 'lowest' ? Math.min(...vs) : Math.max(...vs), u = o.u[vs.indexOf(v)], b = bonusOf(t, u); return `<button data-a="mvRoll" data-i="${i}" data-u="${u}" data-v="${v}"><b>${icon('dice')} Roll +${nice(u)} (${v})${b ? ` <small>${signed(b)} bonus</small>` : ''}</b><span>${o.t ? esc(cap(o.t)) : o.u.length > 1 ? `The ${o.m} of ${o.u.map(nice).join(' and ')}` : m.id === 'heal' ? 'Treat someone else' : ''}</span></button>`; }).join('')}</div>`;
}
const payStep = () => `<div class="opts long">${[['obvious', 'The most obvious bad thing happens', 'If you already know what it is, choose this. It is the usual way.'], ['two', 'It could be one of two things', 'Think of two. Ask the oracle if it is the likelier one, at “Likely”. If the answer is no, it is the other.'], ['roll', 'Roll on the table', 'When you have no idea, let the dice tell you.']].map(x => `<button data-a="mvPay" data-w="${x[0]}"><b>${x[1]}</b><span>${x[2]}</span></button>`).join('')}</div>`;
A.tRr = () => { const t = T(); t.rr = t.rr ? 0 : 1; showMove(); };
A.tMod = d => { const t = T(); t.mods[d.i] = !t.mods[d.i]; showMove(); }; A.tNext = () => { T().next = !T().next; showMove(); }; A.tCamp = () => { T().camp = !T().camp; showMove(); };
A.tPick = (d, el) => { const t = T(); t[d.k] = d.k === 'comp' ? +el.value : el.value; showMove(); };
A.mvAdd = d => { const t = T(); t.add = clamp(t.add + +d.n, -3, 6); showMove(); };
A.mvHurt = d => {
  const t = T(), w = W(), k = SUFFER[t.id], n = +d.n; let msg = '';
  if (k === 'companion') { const a = w.assets[t.comp], want = a.hp - n; a.hp = Math.max(0, want); if (want < 0) msg = change('momentum', want) || 'The rest came off momentum'; } else msg = change(k, -n);
  t.hurt = `−${n} ${k === 'companion' ? 'companion health' : k}${msg ? '. ' + msg : ''}.`; w.turn = t; P = null; settle(t.id); note(mv(t.id).n, t.hurt); save(); draw(); showMove();
};
const tierOf = (s, x, y) => (s > x) + (s > y);
A.mvRoll = async d => {
  const t = T(), m = mv(t.id), [a, x, y] = await dice([{ s: 6, l: 'action' }, { s: 10, l: 'challenge' }, { s: 10, l: 'challenge' }], `${m.n}: one six-sided die and two ten-sided dice`), w = W();
  if (T() !== t) return; const add = bonusOf(t, d.u); const on = aidsOn(t), costs = payAids(t, on); t.res = { kind: 'action', a, x, y, v: +d.v, u: d.u, add, mom: w.momentum, on: on.map(z => z.key), wm: on.some(z => z.wm) || undefined, sw: on.some(z => z.sw) || undefined }; const own0 = m.asset && !m.ritual && ROLL[m.asset]?.cost; if (own0) for (const g of own0) for (const [k, n] of toOpt(g[0], { ...ROLL[m.asset], a: own(m.asset) }).fx) { const z = change(k, n); costs.push(`${signed(n)} ${k}${z ? '. ' + z : ''}`); } t.said = costs; if (t.id === 'face_desolation' && own('tether')?.st) delete own('tether').st.tether;
  t.bond = !!t.mods[0]; if (t.next && w.next) { t.tide = !!w.next.tide; t.from = w.next.from; w.next = null; } if (t.camp) w.camp = false; land(t);
};
A.mvProg = async d => { const t = T(), m = mv(t.id), [x, y] = await dice([{ s: 10, l: 'challenge' }, { s: 10, l: 'challenge' }], `${m.n}: two ten-sided dice`); if (T() !== t) return; const on = aidsOn(t); payAids(t, on); t.res = { kind: 'progress', x, y, v: +d.v, on: on.map(z => z.key) }; land(t); };
// Some assets change what a hit is worth: a weak hit can count as a miss, or a strong hit as a weak one.
const tierFor = (r, s) => { const n = (r.cancelled === 'x' || s > r.x) + (r.cancelled === 'y' || s > r.y); return n === 1 && r.wm ? 0 : n === 2 && r.sw ? 1 : n; };
function score(t) { const r = t.res; if (r.kind !== 'action') r.score = r.v; else if (r.burned == null) { r.cancel = r.mom < 0 && r.a === -r.mom; r.score = Math.min(10, (r.cancel ? 0 : r.a) + r.v + r.add); } r.tier = tierFor(r, r.score); r.match = r.x === r.y; }
function land(t) {
  const w = W(), r = t.res, m = mv(t.id), fi = trackOf(t.track)?.kind === 'fight' ? trackOf(t.track) : live('fight')[0]; score(t); w.turn = t; P = null; settle(t.id); if (t.id === 'endure_harm') t.zero = w.health === 0; if (t.id === 'endure_stress') t.zero = w.spirit === 0; if (t.id === 'companion_endure_harm') t.zero = w.assets[t.comp]?.hp === 0;
  t.e = log({ k: 'roll', h: m.n + (r.u ? ` (+${nice(r.u)})` : ''), tier: r.tier, b: '', dice: [] }).id; if (fi) { t.fight = fi.id; t.init0 = !!fi.init; } settleRoll(t); save(); draw(); showResult();
}
// Works out everything that follows from the dice. Runs again if you burn momentum or reroll.
function settleRoll(t) {
  score(t); const r = t.res, e = C.log.find(x => x.id === t.e), fi = trackOf(t.fight);
  if (e) { e.tier = r.tier; e.b = [r.burned != null ? 'Burned momentum' : '', r.match ? 'Match: something extreme or unexpected' : ''].filter(Boolean).join('. '); e.dice = [...(r.a ? [{ s: 6, v: r.a }] : []), { s: 10, v: r.x }, { s: 10, v: r.y }]; }
  if (fi && !fi.done && r.kind === 'action' && !SUFFER[t.id] && !['battle', 'swear_an_iron_vow'].includes(t.id)) { fi.init = r.tier === 2; fi.can = r.tier === 2 && t.id !== 'enter_the_fray'; }
}
const groupsOf = t => { const g = RES[t.id]?.(t), x = g ? (g[t.res.kind === 'none' ? 'none' : t.res.tier] || []).concat(aidGroups(t)) : aidGroups(t); return t.tide && t.res.tier ? [must(f('Turn the Tide: +1 momentum', '+1 momentum')), ...x] : x; };
const started = t => Object.values(t.used).some(l => l.length) || !!t.focus;
const WHY = r => r.kind === 'progress' ? `Your ${r.v} filled boxes against ${r.x} and ${r.y}.` : r.burned != null ? `You burned momentum, so ${r.score} replaces your roll. Against ${r.x} and ${r.y}.` : `${r.cancel ? `Your momentum is ${signed(r.mom)}, so a ${r.a} on the action die counts as 0. 0` : `Action die ${r.a}`} + ${nice(r.u)} ${r.v}${r.add ? ` ${r.add > 0 ? '+' : '−'} ${Math.abs(r.add)} bonus` : ''} = <b>${r.score}</b>${r.score === 10 && r.a + r.v + r.add > 10 ? ' (10 is the most you can have)' : ''}, against ${r.x} and ${r.y}.`;
const MEANS = r => r.tier === 2 ? 'You beat both ten-sided dice.' : r.tier === 1 ? `You beat one ten-sided die, but not the other.${r.score === r.x || r.score === r.y ? ' A tie does not beat it.' : ''}` : `You beat neither ten-sided die.${r.score === r.x || r.score === r.y ? ' A tie does not beat it.' : ''}`;
function showResult() {
  const t = T(), m = mv(t.id), r = t.res, w = W(), gs = groupsOf(t), none = r.kind === 'none', burn = r.kind === 'action' && r.burned == null && !started(t) && tierFor(r, w.momentum) > r.tier, x = trackOf(t.track);
  const head = none ? '' : `<div class="result t${r.tier}">${diceRow([...(r.a ? [{ s: 6, v: r.a, l: 'action', c: r.cancel || r.burned != null ? 'off' : '' }] : []), { s: 10, v: r.x, l: 'challenge', c: r.score > r.x ? 'win' : 'lose' }, { s: 10, v: r.y, l: 'challenge', c: r.score > r.y ? 'win' : 'lose' }])}<h3>${TIER[r.tier]}${r.match ? ', with a match' : ''}</h3><p class="sum">${WHY(r)}${S.coach ? ` ${MEANS(r)}` : ''}</p></div>
  ${r.match ? `<p class="hint">The two ten-sided dice match. ${r.tier === 2 ? 'Something wonderful or surprising comes with it.' : r.tier === 0 ? 'It is worse than you feared, or something strange happens.' : 'Add a twist.'}</p>` : ''}`;
  const fi = trackOf(t.fight), more = [];
  if (t.id === 'undertake_a_journey' && r.tier) more.push(btn('What is the waypoint?', 'waypoint'));
  if (t.tide && r.tier === 0) more.push('<p>You risked it all and missed, so the price should be a dire one.</p>');
  const odd = r.wm && tierOf(r.score, r.x, r.y) === 1 ? 'This would be a weak hit, but you chose an ability that counts it as a miss.' : r.sw && tierOf(r.score, r.x, r.y) === 2 ? 'This would be a strong hit, but you chose an ability that counts it as a weak hit.' : '';
  sheet(m.n, `${head}${odd ? `<p class="note-rule">${odd}</p>` : ''}${afterBox(t)}
  ${burn ? `<div class="card inset"><p><b>You can burn momentum.</b> Your momentum is +${w.momentum}. It replaces your roll and makes this a <b>${TIER[tierFor(r, w.momentum)].toLowerCase()}</b>. Then momentum goes back to +${resetMom()}. Decide this first.</p><div class="row">${btn('Burn momentum', 'mvBurn', {}, 'main')}</div></div>` : ''}
  <div class="rule">${md(none ? m.text : m.out ? m.out[r.tier] : m.text)}</div>
  ${fi && !fi.done && r.kind === 'action' && !SUFFER[t.id] ? `<p class="init ${fi.init ? 'you' : ''}">${fi.init ? 'You have the initiative.' : `${esc(fi.name)} has the initiative.`}</p>` : ''}
  ${gs.map((g, gi) => groupHtml(t, g, gi)).join('')}${focusHtml(t, gs)}${more.length ? `<div class="row">${more.join('')}</div>` : ''}
  ${(t.said || []).length ? `<div class="did">${t.said.map(s => `<p>${icon('check')} ${esc(s)}</p>`).join('')}</div>` : ''}
  ${none ? '' : bookLine(t)}
  <div class="meters">${meters()}</div>
  ${r.kind === 'action' && !started(t) ? `<details class="sect"><summary>Something else lets me reroll</summary><div class="row">${[['a', `Action die (${r.a})`], ['x', `First ten-sided die (${r.x})`], ['y', `Second ten-sided die (${r.y})`]].map(k => btn('Reroll ' + k[1].toLowerCase(), 'mvAgain', { k: k[0] })).join('')}</div></details>` : ''}
  <div class="row end">${gs.length ? btn('Skip this', 'mvSkip', {}, 'quiet') : ''}${btn('Done', 'mvDone', {}, 'main big-btn')}</div>`, { name: 'move' });
}
const ASK = ['What goes wrong, and who sees it?', 'What does it cost you, or what is not quite right?', 'What does it look like when it goes your way?'];
const bookLine = t => `<div class="notebook"><small>For your notebook</small><p><b>${esc(mv(t.id).n)}${t.res.u ? ` +${nice(t.res.u)}` : ''}: ${TIER[t.res.tier].toLowerCase()}</b> (${t.res.score} against ${t.res.x} and ${t.res.y})</p>${S.coach ? `<p class="hint">${ASK[t.res.tier]}</p>` : ''}</div>`;
function groupHtml(t, g, gi) {
  const used = t.used[gi] || [], full = used.length >= g.n;
  if (g.must) { const l = g.o.filter((o, i) => !used.includes(i)); return l.length ? `<p class="will"><b>When you tap Done:</b> ${esc(l.map(o => o.l).join('. '))}</p>` : ''; }
  return `<div class="pickone"><h3>${g.t}${g.n > 1 ? ` <small>${used.length} of ${g.n}</small>` : ''}</h3><div class="opts long">${g.o.map((o, i) => { const got = used.filter(x => x === i).length, other = g.rep && o.kind && used.some(x => g.o[x].kind !== o.kind), off = !got && o.off; return `<button data-a="mvUse" data-g="${gi}" data-i="${i}" class="${got ? 'on' : ''}" ${(full && !got) || off || other || (got && !g.rep) || (g.rep && full) ? 'disabled' : ''}><b>${got ? icon('check') + ' ' : ''}${esc(o.l)}${got > 1 ? ` ×${got}` : ''}</b>${off ? `<span>${esc(o.off)}</span>` : ''}</button>`; }).join('')}</div></div>`;
}
// Sojourn only: roll +heart again on one of the recover actions you chose.
function focusHtml(t, gs) {
  if (t.id !== 'sojourn' || !t.res.tier) return ''; if (t.focus) return `<div class="result t${t.focus.tier} small">${diceRow([{ s: 6, v: t.focus.a, l: 'action' }, { s: 10, v: t.focus.x, l: 'challenge', c: t.focus.score > t.focus.x ? 'win' : 'lose' }, { s: 10, v: t.focus.y, l: 'challenge', c: t.focus.score > t.focus.y ? 'win' : 'lose' }])}<p class="sum"><b>${TIER[t.focus.tier]}</b> on the focus roll (${t.focus.score}).</p></div>`;
  const l = (t.used[t.tide ? 1 : 0] || []).map(i => gs[t.tide ? 1 : 0].o[i]).filter(o => o?.rec); if (!l.length) return '';
  return `<div class="pickone"><h3>You may focus on one</h3><p class="hint">Roll +heart again. Strong hit: 2 more. Weak hit: 1 more. Miss: you lose what that choice gave you.</p><div class="row">${l.map(o => btn(`${icon('dice')} Focus on ${o.l.split(':')[0].toLowerCase()}`, 'mvFocus', { k: o.rec })).join('')}</div></div>`;
}
A.mvFocus = async d => {
  const t = T(), [a, x, y] = await dice([{ s: 6, l: 'action' }, { s: 10, l: 'challenge' }, { s: 10, l: 'challenge' }], 'Sojourn: roll +heart again'); if (T() !== t || t.focus) return; const w = W(), cancel = w.momentum < 0 && a === -w.momentum, s = Math.min(10, (cancel ? 0 : a) + w.stats.heart + (t.bond ? 1 : 0)), tier = tierOf(s, x, y), g = t.got?.[d.k], n = [-(g?.v || 0), 1, 2][tier];
  t.focus = { a, x, y, score: s, tier }; let msg = ''; if (tier) msg = change(d.k, n); else w[d.k] += n;
  if (d.k === 'health') for (const c of comps()) c.a.hp = clamp(c.a.hp + (tier ? n : -(g?.hp[c.i] || 0)), 0, c.x.hp); say(t, `Focus on ${d.k}: ${signed(n) || 'no change'}${msg ? '. ' + msg : ''}`); save(); draw(); showResult();
};
function say(t, s) { (t.said ||= []).push(s); const e = C.log.find(x => x.id === t.e); if (e) e.b = e.b ? `${e.b}. ${s}` : s; }
function use(t, gi, i) {
  const g = groupsOf(t)[gi], o = g.o[i].d6 ? { ...g.o[i], d6v: t.d6 } : g.o[i], out = []; (t.used[gi] ||= []).push(i); if (o.d6) { const n = o.d6v || 0; const x = trackOf(t.fight) || trackOf(t.track); if (x) { markBy(x, n); t.harm = (t.harm || 0) + n; out.push(`${n} more harm: ${x.name} has ${boxes(x)} of 10 boxes filled`); } } const w0 = o.rec && { v: W()[o.rec], hp: W().assets.map(a => a.hp) }; if (o.run) { const m = DO[o.run](o); if (m) out.push(m); }
  for (const [k, n] of o.fx || []) { const m = change(k, n); if (m) out.push(m); }
  if (w0) (t.got ||= {})[o.rec] = { v: W()[o.rec] - w0.v, hp: W().assets.map((a, j) => (a.hp || 0) - (w0.hp[j] || 0)) }; // what a missed focus roll takes back
  if (o.next) addNext(1, mv(t.id).n); if (o.go) addDue({ id: o.go, rr: o.rr || 0, amt: o.amt || 0, add: o.add || 0, rank: o.rank || 0, clears: o.clears || '' });
  say(t, o.l + (out.length ? '. ' + out.join('. ') : '')); if (o.table) return o.table;
}
A.mvUse = async d => { const t = T(), gs = groupsOf(t), u = t.used[d.g] || [], g = gs[d.g]; if (!g || u.length >= g.n || (!g.rep && u.includes(+d.i))) return; if (g.o[d.i].d6) { const [v] = await dice([{ s: 6, l: 'harm' }], 'Extra harm'); if (T() !== t || started(t) && (t.used[d.g] || []).length) return; t.d6 = v; } const tb = use(t, +d.g, +d.i); save(); draw(); if (tb) { await A.mvDone(); return A.tbl({ id: tb }); } showResult(); };
A.mvBurn = () => { const t = T(), w = W(), r = t.res; r.was = r.tier; r.burned = w.momentum; r.score = w.momentum; w.momentum = resetMom(); settleRoll(t); save(); draw(); showResult(); };
A.mvAgain = async d => { const t = T(), s = d.k === 'a' ? 6 : 10, [v] = await dice([{ s, l: 'd' + s }], 'Reroll'); if (T() !== t) return; t.res[d.k] = v; if (t.res.burned != null) return; settleRoll(t); save(); draw(); showResult(); };
// Done applies everything that always happens, and will not let a choice slip by.
A.mvDone = () => {
  const t = T(), gs = groupsOf(t); for (const [gi, g] of gs.entries()) if (!g.must && !g.opt && (t.used[gi] || []).length < Math.min(g.n, g.rep ? g.n : g.o.filter((o, i) => !o.off || t.used[gi]?.includes(i)).length)) { if (g.rep && !g.o.some(o => !o.off)) continue; return toast(`${g.t.replace(/\.? *Choose one$/, '').trim() || 'One thing left'}: make your choice first.`); }
  gs.forEach((g, gi) => { if (g.must) g.o.forEach((_, i) => { if (!t.used[gi]?.includes(i)) use(t, gi, i); }); }); endTurn();
};
A.mvSkip = () => { const t = T(), l = groupsOf(t).flatMap((g, i) => g.must ? g.o.filter((o, j) => !t.used[i]?.includes(j)).map(o => o.l) : g.opt || (t.used[i] || []).length >= g.n ? [] : [g.t || 'A choice']); if (!l.length) return endTurn(); confirmBox('Skip what the rules say?', `This has not happened yet: ${esc(l.join('. '))}.`, 'Skip it', endTurn); };
const nextSay = () => { const x = W().next; return [x.n ? `+${x.n} is ready for your next move` : '', x.only ? `+${x.only.n} if your next move is a ${mv(x.only.id).n}` : ''].filter(Boolean).join(', and ') + '.'; };
function endTurn() { const w = W(); w.turn = null; P = null; save(); closeSheet(); draw(); if (w.next) toast(nextSay()); const d = w.over ? null : w.due[0]; if (d) A.move({ id: d.id, k: d.k }); else if (w.duel) A.newTrack({ kind: 'fight' }); }
A.dueSkip = d => { const x = W().due.find(x => x.k === d.k); if (x) confirmBox(`Skip ${esc(mv(x.id).n)}?`, 'The rules say this comes next. Skip it only if it was a mistake, or it does not fit what happened.', 'Skip it', () => { W().due = W().due.filter(y => y !== x); save(); draw(); }); };
A.nextDrop = () => { W().next = null; save(); draw(); };
A.mvMile = () => { const p = T(), t = trackOf(p.track), was = boxes(t), on = aidsOn(p); markBy(t, 1); const xp = isBg(t) && has('fated', 2) ? Math.floor(boxes(t) / 2) - Math.floor(was / 2) : 0; W().xp += xp; if (isBg(t) && own('fated')?.st) delete own('fated').st.spent; note('Reach a Milestone', `${t.name}: ${boxes(t)} of 10 boxes`); settle('reach_a_milestone'); if (xp) toast(`${xp} experience (Fated).`); if (on.length) { p.res = { kind: 'none', on: on.map(x => x.key) }; W().turn = p; P = null; p.e = C.log[C.log.length - 1].id; save(); draw(); return showResult(); } P = null; save(); closeSheet(); draw(); toast(`${t.name}: ${boxes(t)} of 10 boxes.`); };
A.mvForsake = () => { const t = trackOf(T().track); settle('forsake_your_vow'); note('Forsake Your Vow', t.name); dropVow(t); endTurn(); };
A.mvTide = () => { const t = trackOf(T().track), w = W(); t.tide = true; t.init = true; w.next = { n: 1, from: 'Turn the Tide', tide: true }; note('Turn the Tide', 'You take the initiative'); settle('turn_the_tide'); P = null; save(); closeSheet(); draw(); toast('The initiative is yours. Make your move, and make it count.'); };
A.mvPay = async d => {
  settle('pay_the_price'); P = null; if (d.w === 'roll') { save(); return A.tbl({ id: 'moves/pay_the_price' }); }
  note('Pay the Price', d.w === 'two' ? 'One of two things' : 'The most obvious thing'); save(); closeSheet(); draw();
  if (d.w === 'two') { setTab('tables'); return toast('Ask if the likelier one happens, and tap Likely.'); }
  sheet('Pay the Price', `<p>Decide what goes wrong and write it in your notebook. Then apply it, if it is one of these:</p>${PRICE('')}<div class="row end">${btn('Done', 'closeSheet', {}, 'main')}</div>`);
};
const PRICE = x => `<div class="row">${x === 'stress' ? '' : comps().map(c => btn(`It hurts ${esc(petName(c.a))}: Companion Endure Harm`, 'move', { id: 'companion_endure_harm', comp: c.i })).join('')}${x === 'stress' ? '' : btn('It hurts: Endure Harm', 'move', { id: 'endure_harm' })}${x === 'harm' ? '' : btn('It is stressful: Endure Stress', 'move', { id: 'endure_stress' })}${x ? '' : btn('It costs supplies: −1 supply', 'lose', { k: 'supply' }) + btn('It sets you back: −1 momentum', 'lose', { k: 'momentum' })}</div>`;
A.lose = d => { const m = change(d.k, -1); note('Pay the Price', `−1 ${d.k}${m ? '. ' + m : ''}`); save(); draw(); toast(m || `−1 ${d.k}.`); if (W().due.length) { const q = W().due[0]; A.move({ id: q.id, k: q.k }); } };
A.inBook = async d => { closeSheet(); setTab('book'); if (!readable()) return; await Books.ready; if (!Books.doc) return; A.pfind(); $('#pq').value = d.q; findInBook(d.q); };
