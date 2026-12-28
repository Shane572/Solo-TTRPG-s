'use strict';
// The oracle: yes or no answers and the official Ironsworn tables (Shawn Tomkin, CC BY 4.0).
const ORACLE = IW.tables;
const ODDS = [['Almost certain', 11], ['Likely', 26], ['50/50', 51], ['Unlikely', 76], ['Small chance', 91]];
const SPARKS = [['Action and theme', 'action_and_theme/action,action_and_theme/theme', 'What is this about? What happens?'], ['A place', 'place/descriptor,place/location', 'What is here?'], ['A person', '', 'Who is this?'], ['Village name', 'settlement/quick_name/prefix,settlement/quick_name/suffix', ''], ['Village trouble', 'settlement/trouble', 'What is wrong here?'], ['A region', 'place/region', 'Which part of the Ironlands?'], ['Ironlander name', 'name/ironlander/a', ''], ['Plot twist', 'turning_point/major_plot_twist', 'What changes everything?'], ['Foe’s next action', 'turning_point/combat_action', 'What does your foe do?'], ['Magic goes wrong', 'turning_point/mystic_backlash', ''], ['How hard is it?', 'turning_point/challenge_rank', 'Picks a rank']];
const askCard = () => `<section class="card ask"><h3>Ask a yes or no question</h3><label><input id="askq" data-m="askq" value="${esc(C.askq || '')}" placeholder="Is anyone else in here?" aria-label="Your question"></label><p class="hint">How likely is a yes?</p><div class="opts odds">${ODDS.map((o, i) => `<button data-a="ask100" data-i="${i}"><b>${o[0]}</b><span>${101 - o[1]}%</span></button>`).join('')}</div></section>`;
A.ask100 = async d => {
  const o = ODDS[d.i], q = (C.askq || '').trim(), [v] = await dice([{ s: 100, l: 'd100' }], q || 'Ask the Oracle'), match = v === 100 || v % 11 === 0, ans = v >= o[1] ? 'Yes' : 'No';
  log({ k: 'oracle', h: q || 'The oracle', tl: ans, b: `${o[0]}.${match ? ' A match: something extreme, or a twist.' : ''}`, dice: [{ s: 100, v }] }); C.askq = ''; save(); draw();
  sheet(q || 'The oracle says', `${diceRow([{ s: 100, v }])}<div class="big ans"><p>${ans}</p></div><p class="hint">${o[0]}: it is a yes on ${o[1]} or more, and you rolled ${v}.</p>${match ? '<p><b>A match.</b> Both digits are the same, so the answer is extreme, or there is a twist you did not expect.</p>' : ''}<div class="row end">${btn('Two words for detail', 'spark', { t: SPARKS[0][1], h: SPARKS[0][0] })}${btn('Done', 'closeSheet', {}, 'main')}</div>`);
};
A.spark = async d => {
  if (!d.t) return A.person(); let t = d.t; if (t === 'name/ironlander/a' && rnd(2) === 1) t = 'name/ironlander/b';
  const r = []; for (const x of t.split(',')) r.push(await rollTable(x)); const b = r.map(x => x.text).join(/Village name/.test(d.h) ? '' : r.length > 1 ? ' / ' : ''); log({ k: 'oracle', h: d.h, b, dice: r.map(x => ({ s: x.s, v: x.v })) }); save(); draw();
  sheet(d.h, `${diceRow(r.map(x => ({ s: x.s, v: x.v })))}<div class="big"><p>${esc(b)}</p></div><p class="hint">Hold this up against what is happening now. Your first idea is usually good enough.</p><div class="row end">${btn('Roll again', 'spark', d)}${btn('Done', 'closeSheet', {}, 'main')}</div>`);
};
A.person = async () => {
  const n = (await rollTable('name/ironlander/' + pick(['a', 'b']))).text, ro = (await rollTable('character/role')).text, de = (await rollTable('character/descriptor')).text, go = (await rollTable('character/goal')).text.replace('Roll twice', 'Two things at once'); const p = { id: uid(), n, note: `${ro}. ${de}. Wants to: ${go.toLowerCase()}.` };
  A.keepP = () => { C.people.push(p); log({ k: 'oracle', h: `Met ${p.n}`, b: p.note }); closeSheet(); save(); draw(); toast(`${p.n} is in Notes.`); };
  sheet(n, `<div class="who-card"><p><b>Role:</b> ${esc(ro)}</p><p><b>They are:</b> ${esc(de.toLowerCase())}</p><p><b>They want to:</b> ${esc(go.toLowerCase())}</p></div><p class="hint">You do not have to find all of this out at once.</p><div class="row end">${btn('Someone else', 'person')}${btn('Keep in Notes', 'keepP', {}, 'main')}</div>`);
};
const tableGroups = () => Object.entries(ORACLE).filter(([k]) => !/ask_the_oracle/.test(k)).reduce((m, [k, t]) => ((m[t.g] ||= []).push([k, t]), m), {});
