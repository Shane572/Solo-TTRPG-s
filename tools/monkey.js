// Paste into the browser console on the running app: taps random buttons and reports any errors.
window.monkey = async (n = 500) => {
  const errs = [], ce = console.error; console.error = (...a) => errs.push(a.map(x => x && x.stack || String(x)).join(' ').slice(0, 300)); const oe = e => errs.push('window: ' + e.message + ' ' + e.lineno); const oj = e => errs.push('promise: ' + (e.reason && e.reason.stack || e.reason)); addEventListener('error', oe); addEventListener('unhandledrejection', oj);
  const skip = /^(home|own|restore|addBook|exportMd|backup|delGame|saveMenu|newGame|bkDel|add|pickPdf|notOver|shSave|library|libDel)$/; const seen = {};
  A.newGame(); if (rnd(2) === 1) await A.randHero(); const f = Books.list.find(b => b.kind === 'sheet'); if (f && rnd(2) === 1) Sheets.add(f.id); if (C.iw.step === 6) A.iwDone();
  if (C.iw.made) for (const a of shuffle([...IW.assets]).slice(0, 7)) if (!own(a.id)) { addAsset(C.iw, a.id); const y = own(a.id); y.on = [true, true, true]; y.st = Object.fromEntries(states(y).filter(() => rnd(2) === 1).map(k => [k, 1])); if (rnd(2) === 1) y.ct = y.ct.map(() => rnd(4)); C.iw.xp += 3; }
  let last, ends = 0;
  for (let i = 0; i < n; i++) {
    if (C?.iw.over) { ends++; A.notOver(); if (!C.iw.health) C.iw.health = 3; }
    if ($('#owndice').classList.contains('open')) { $('#owndice [data-x]').click(); await 0; }
    const open = $('#sheet').classList.contains('open'), root = open ? $('#sheet') : document, all = [...root.querySelectorAll('[data-a]')].filter(b => !skip.test(b.dataset.a) && !b.classList.contains('shade') && b.offsetParent); if (!all.length) { closeSheet(); continue; }
    for (const x of root.querySelectorAll('input:not([type=file]):not([type=number]),textarea')) if (!x.value && rnd(2) === 1) { x.value = pick(['Ash & <b>bone</b>', '"Quoted" name', '3 wolves']); x.dispatchEvent(new Event('input', { bubbles: true })); }
    const b = pick(all); last = b.dataset.a + ' ' + JSON.stringify(b.dataset); seen[b.dataset.a] = (seen[b.dataset.a] || 0) + 1; const e0 = errs.length; b.click(); await new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
    if (!C) { errs.push('left game after ' + last); break; } if (errs.length > e0) errs.push('  after ' + last);
    const bad = document.body.innerText.match(/.{0,30}(undefined|NaN|\[object).{0,30}/); if (bad) { errs.push('text: ' + bad[0] + ' after ' + last); if (errs.length > 14) break; closeSheet(); }
  }
  console.error = ce; removeEventListener('error', oe); removeEventListener('unhandledrejection', oj); return JSON.stringify({ errs: [...new Set(errs)].slice(0, 14), actions: Object.keys(seen).length, ends, log: C && C.log.length });
};
