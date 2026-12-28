'use strict';
// Shows every page of a PDF one under another, for the rulebook and for sheets. The panel is what scrolls.
// Only the pages near the screen are drawn, and those far away are let go again, so a long book stays light.
//   draw(page, el, width, task): fills one page.   moved(n, at): n is the page being read, at is the exact spot.
class Pages {
  static live = null;
  constructor(box, doc, o) { Object.assign(this, { box, doc, els: [], ver: 1, zoom: 1, ...o }); Pages.live = this; }
  get on() { return Pages.live === this && this.box.isConnected; }
  // The spot is [page, how far down it, from 0 to 1], measured where the bars at the top end.
  async start(spot) {
    const N = this.doc.numPages, n = clamp(spot[0] || 1, 1, N), three = await Promise.all([n, Math.min(2, N), Math.ceil(N / 2)].map(async i => { const v = (await this.doc.getPage(i)).getViewport({ scale: 1 }); return v.height / v.width; })); if (!this.on) return;
    this.shape = [...three].sort((a, b) => a - b)[1]; // a guess for pages that have not been opened yet: the usual one of three
    this.els = Array.from({ length: this.doc.numPages }, (_, i) => { const e = document.createElement('div'); e.className = 'pp ' + (this.cls || ''); e.dataset.n = i + 1; e.shape = this.shape; return e; });
    this.els[n - 1].shape = three[0]; this.box.replaceChildren(...this.els); this.layout(); this.go(n, spot[1] || 0);
  }
  layout() { this.wide = this.box.clientWidth; this.w = this.wide * this.zoom; for (const e of this.els) { e.style.width = this.w + 'px'; e.style.height = this.w * e.shape + 'px'; } }
  // Draws everything again at the size the screen has now, without losing the place.
  refresh() {
    if (!this.els.length) return; const b = this.box, was = this.w, mid = b.scrollLeft + b.clientWidth / 2, at = this.at, n = this.n;
    this.ver++; this.layout(); b.scrollLeft = mid * this.w / was - b.clientWidth / 2; this.go(...at, n);
  }
  line() { return $('#panel').getBoundingClientRect().top + (Bars.slim ? 48 : ($('.banner')?.offsetHeight || 16) - 16); }
  hold(y) { const p = $('#panel'); p.scrollTop = y; this.y = Bars.last = p.scrollTop; Bars.moved = 0; }
  go(n, f = 0, read) {
    const e = this.els[clamp(n, 1, this.els.length) - 1]; if (!e) return; const p = $('#panel'), r = e.getBoundingClientRect();
    this.hold(n <= 1 && !f && !Bars.slim ? 0 : p.scrollTop + r.top + r.height * f - this.line());
    this.at = [+e.dataset.n, f]; this.n = read || this.at[0]; this.moved(this.n, this.at); this.update();
  }
  under(y) { let a = 0, b = this.els.length - 1; while (a < b) { const m = (a + b) >> 1; if (this.els[m].getBoundingClientRect().bottom > y) b = m; else a = m + 1; } return this.els[a]; }
  scroll() {
    if (!this.on || !this.els.length || this.tick) return;
    this.tick = requestAnimationFrame(() => {
      this.tick = 0; const p = $('#panel'); if (!this.on || p.scrollTop === this.y) return; this.y = p.scrollTop;
      const y = this.line(), e = this.under(y), r = e.getBoundingClientRect(), end = p.scrollTop >= p.scrollHeight - p.clientHeight - 2;
      this.at = [+e.dataset.n, clamp((y - r.top) / r.height, 0, 1)]; this.n = end ? this.els.length : +this.under(y + p.clientHeight * .35).dataset.n;
      this.moved(this.n, this.at); this.update();
    });
  }
  // How far a page is from what is on the screen, in screen heights. 0 is in sight.
  far(e) { const p = $('#panel').getBoundingClientRect(), r = e.getBoundingClientRect(); return Math.max(this.line() - r.bottom, r.top - p.bottom, 0) / Math.max(p.height, 1); }
  async update() {
    if (!this.on) return;
    for (const e of this.els) if (e.firstChild && this.far(e) > 2 && !e.contains(document.activeElement)) { for (const c of e.querySelectorAll('canvas')) c.width = 0; e.replaceChildren(); e.ver = 0; }
    if (this.busy) { if (this.far(this.busy) > 1.6) this.task?.cancel(); return; }
    const e = this.els.filter(x => x.ver !== this.ver).map(x => [this.far(x), x]).filter(x => x[0] < 1.2).sort((a, b) => a[0] - b[0])[0]?.[1]; if (!e) return;
    const ver = this.ver; this.busy = e; this.task = null; let ok = true;
    try {
      const page = await this.doc.getPage(+e.dataset.n), v = page.getViewport({ scale: 1 }), h = v.height / v.width; if (!this.on) return;
      if (Math.abs(h - e.shape) > .001) { // this page has another shape than the guess: keep what is being read still
        const p = $('#panel'), r = e.getBoundingClientRect(), f = clamp((this.line() - r.top) / r.height, 0, 1); e.shape = h; e.style.height = this.w * h + 'px'; if (f) this.hold(p.scrollTop + (e.offsetHeight - r.height) * f);
      }
      await this.draw(page, e, this.w, t => { this.task = t; return t.promise; });
    } catch (x) { ok = x?.name !== 'RenderingCancelledException'; if (ok && this.on) console.error(x); }
    finally { this.busy = this.task = null; }
    if (ok) e.ver = ver; this.update();
  }
  // As sharp as the screen can show, within what a tablet has memory for.
  static canvas(page, width) { const base = page.getViewport({ scale: 1 }), k = width / base.width, h = base.height * k, sharp = Math.min(2, devicePixelRatio || 1, Math.sqrt(16e6 / (width * h))), v = page.getViewport({ scale: k * sharp }), cv = document.createElement('canvas'); cv.width = v.width; cv.height = v.height; return { cv, big: v, k, base }; }
}
