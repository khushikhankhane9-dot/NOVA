// Animations. Most live at the end of css/style.css; this file handles the ones that need code.
// They follow the device's "reduce motion" setting, and can be switched off in Settings.

const STAR = 'M12 1.500C12.900 8 16 11.100 22.500 12C16 12.900 12.900 16 12 22.500C11.100 16 8 12.900 1.500 12C8 11.100 11.100 8 12 1.500Z';
const Fx = {
  on: () => !document.body.classList.contains('calm') && !matchMedia('(prefers-reduced-motion:reduce)').matches,
  set(on) { local.set('khushi-motion', on); document.body.classList.toggle('calm', !on); },

  // Plays the entrance once per page change, not every time a page redraws.
  enter() {
    const v = $('view');
    v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter');
    this.arrive();
    clearTimeout(this.t); this.t = setTimeout(() => v.classList.remove('enter'), 1500);
  },

  // The highlighted menu item glides from the old page to the new one.
  pill() {
    const a = document.querySelector('#nav [aria-current]');
    if (!a) return;
    const y = a.offsetTop, p = document.createElement('i');
    p.className = 'pill'; a.prepend(p);
    if (this.y !== undefined && this.y !== y && this.on()) p.animate([{ transform: `translateY(${this.y - y}px)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.3,1.3,.5,1)' });
    this.y = y;
  },

  // A small nova: stars fly out from a point.
  burst(x, y, n = 12, size = 1) {
    if (!this.on()) return;
    const s = getComputedStyle(document.documentElement), colors = ['--accent', '--sky', '--warn', '--ink'].map(c => s.getPropertyValue(c));
    const box = document.createElement('div');
    box.className = 'burst'; box.style.left = x + 'px'; box.style.top = y + 'px'; box.setAttribute('aria-hidden', 'true');
    // An open pop-up covers the page, so the stars are drawn inside it.
    (document.querySelector('dialog[open]') || document.body).append(box);
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + Math.random() * .4, d = (40 + Math.random() * 60) * size, w = (10 + Math.random() * 12) * Math.sqrt(size);
      box.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 24 24" width="${w}" height="${w}" style="margin:${-w / 2}px"><path d="${STAR}" fill="${colors[i % 4]}"/></svg>`);
      box.lastChild.animate([{ transform: 'scale(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d * .8}px,${Math.sin(a) * d * .8}px) scale(1) rotate(60deg)`, opacity: 1, offset: .45 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d + 26 * size}px) scale(0) rotate(160deg)`, opacity: 0 }], { duration: 700 + 300 * size, easing: 'cubic-bezier(.15,.7,.4,1)', fill: 'forwards' });
    }
    setTimeout(() => box.remove(), 1000 + 400 * size);
  },
  at(el, n, size) { const r = el?.getBoundingClientRect(); if (r) this.burst(r.left + r.width / 2, r.top + r.height / 2, n, size); },
  celebrate() { [[.5, .4, 26, 3], [.25, .3, 16, 2], [.75, .3, 16, 2]].forEach(([x, y, n, s], i) => setTimeout(() => this.burst(innerWidth * x, innerHeight * y, n, s), i * 220)); },

  // A new theme spreads out in a circle from where you clicked.
  async spread(el, change) {
    if (!document.startViewTransition || !this.on()) return change();
    const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const t = document.startViewTransition(change);
    try { await t.ready; document.documentElement.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 620, easing: 'ease-in-out', pseudoElement: '::view-transition-new(root)' }); } catch { /* the change still happens, without the effect */ }
    await t.updateCallbackDone;
  }
};
document.body.classList.toggle('calm', local.get('khushi-motion') === false);

// The opening animation plays once per visit.
{
  let seen; try { seen = sessionStorage.getItem('nova-intro'); sessionStorage.setItem('nova-intro', '1'); } catch { /* storage unavailable */ }
  if (seen || !Fx.on()) $('intro').remove(); else setTimeout(() => $('intro')?.remove(), 2100);
}
