// More animation: things that react to the pointer, numbers that count up, KIRA's face, and the lively scene.
// Everything here checks Fx.on(), so "Animations: Off" and the device setting stop it all.

// KIRA is a little star who watches the pointer, spins while thinking and jumps when you add something.
const Kira = {
  svg: (cls = '') => `<svg class="kira ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.500C13.400 7 17 10.600 22.500 12C17 13.400 13.400 17 12 22.500C10.600 17 7 13.400 1.500 12C7 10.600 10.600 7 12 1.500Z" stroke="currentColor" stroke-width="2.500" stroke-linejoin="round"/><g class="eyes"><ellipse cx="9.800" cy="11.700" rx="1.100" ry="1.600"/><ellipse cx="14.200" cy="11.700" rx="1.100" ry="1.600"/></g></svg>`,
  mood(m) { const k = $('kira'); k.classList.remove('think', 'happy'); if (m) { void k.getBoundingClientRect(); k.classList.add(m); } },
  look(x, y) {
    document.querySelectorAll('.kira').forEach(k => {
      const r = k.getBoundingClientRect(); if (!r.width) return;
      const dx = x - r.left - r.width / 2, dy = y - r.top - r.height / 2, d = Math.hypot(dx, dy) || 1, m = Math.min(1, d / 90);
      k.style.setProperty('--ex', (dx / d * m * 1.700).toFixed(2) + 'px'); k.style.setProperty('--ey', (dy / d * m * 1.300).toFixed(2) + 'px');
    });
  }
};

Object.assign(Fx, {
  // Counts every number in a figure up from zero, then puts the exact text back.
  count(el) {
    const node = [...el.childNodes].find(n => n.nodeType === 3 && /\d/.test(n.data));
    if (!node) return;
    const full = node.data, t0 = performance.now();
    const step = now => {
      const p = Math.min(1, (now - t0) / 900), e = 1 - (1 - p) ** 3;
      node.data = p < 1 ? full.replace(/\d+/g, n => Math.round(n * e)) : full;
      if (p < 1 && el.isConnected) requestAnimationFrame(step); else node.data = full;
    };
    requestAnimationFrame(step);
  },
  arrive() {
    if (!this.on()) return;
    document.querySelectorAll('#view .fig,#view .stats b,#view .skyline b,#view .exam>b,#view .ring b').forEach(e => this.count(e));
    const h = document.querySelector('.scene h1');
    if (h) h.innerHTML = h.textContent.split(' ').map((w, i) => `<span class="word" style="animation-delay:${.1 + i * .09}s">${esc(w)}</span>`).join(' ');
  },

  // Items that moved glide to their new place; new ones pop in.
  flip(draw, same) {
    const v = $('view'), all = () => [...v.querySelectorAll('[data-fk]')];
    if (!same || !this.on() || v.classList.contains('enter')) return draw();
    const was = new Map(all().map(e => [e.dataset.fk, e.getBoundingClientRect()]));
    draw();
    if (!was.size) return;
    all().slice(0, 120).forEach(e => {
      const a = was.get(e.dataset.fk), b = e.getBoundingClientRect();
      if (!a) e.animate([{ opacity: 0, transform: 'scale(.9)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2,1.3,.4,1)' });
      else if (Math.abs(a.left - b.left) + Math.abs(a.top - b.top) > 2) e.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.9,.3,1)' });
    });
  },
  // A finished task is crossed out and slides away before the list closes up.
  away(row) {
    if (!row || !this.on()) return;
    row.classList.add('isdone');
    row.animate([{ transform: 'none', opacity: 1 }, { transform: 'none', opacity: 1, offset: .35 }, { transform: 'translateX(60px)', opacity: 0 }], { duration: 420, easing: 'ease-in', fill: 'forwards' });
    return new Promise(r => setTimeout(r, 400));
  },
  slide(n) { if (this.on()) document.querySelector('#view .month,#view .week,#view .panel')?.animate([{ transform: `translateX(${n * 60}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: 'cubic-bezier(.2,.9,.3,1)' }); },

  // Timer digits roll when they change.
  digits(el, text) {
    if (el.children.length !== text.length) { el.innerHTML = [...text].map(c => `<span>${c}</span>`).join(''); return; }
    [...text].forEach((c, i) => { const s = el.children[i]; if (s.textContent !== c) { s.textContent = c; if (this.on()) s.animate([{ transform: 'translateY(-.35em)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'ease-out' }); } });
  },

  // The dashboard box types out examples of what you can write.
  EXAMPLES: ['DBMS viva tomorrow 5pm', 'Submit lab record friday !', 'Read chapter 4 tonight 9pm', 'Call home sunday 7pm'],
  type() {
    const q = $('quickText');
    if (!q || q.value || !Fx.on() || document.hidden) return;
    const s = Fx.EXAMPLES[(Fx.ex || 0) % Fx.EXAMPLES.length], n = Fx.ch = (Fx.ch ?? s.length) + 1;
    q.placeholder = 'Try: ' + s.slice(0, Math.min(n, s.length));
    if (n > s.length + 32) { Fx.ch = 0; Fx.ex = (Fx.ex || 0) + 1; }
  },

  // Touch the scene: the tree drops petals, the sky sends a shooting star.
  poke(e) {
    const svg = e.target.closest('#scene svg');
    if (!svg || !this.on()) return;
    const r = svg.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, tree = svg.querySelector('.tree'), t = tree.getBoundingClientRect();
    const add = (html, ms) => { svg.insertAdjacentHTML('beforeend', html); const el = svg.lastElementChild; setTimeout(() => el.remove(), ms); return el; };
    if (e.clientX > t.left && e.clientX < t.right && e.clientY > t.top && e.clientY < t.bottom) {
      tree.animate([0, 2.500, -2.200, 1.600, -1, 0].map(a => ({ transform: `rotate(${a}deg)` })), { duration: 700 });
      for (let i = 0; i < 16; i++) add(`<ellipse cx="${x + (Math.random() - .5) * 90}" cy="${y + (Math.random() - .5) * 40}" rx="4" ry="2.300" fill="${['#FF5A3C', '#FF8A4C', '#E8402C'][i % 3]}"/>`, 1700).animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${(Math.random() - .6) * 90}px,${r.height - y}px)`, opacity: 0 }], { duration: 1100 + Math.random() * 500, easing: 'ease-in', fill: 'forwards' });
    } else add(`<path d="M${x} ${y}l-46 -17" stroke="#fff" stroke-width="2.500" stroke-linecap="round"/>`, 900).animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(230px,85px)', opacity: 0 }], { duration: 800, easing: 'ease-out', fill: 'forwards' });
  }
});

// One pointer handler, run at most once per frame.
{
  let ev, tilted;
  const TILT = '.gcards>.panel,.pcards>button,.th>button:first-child';
  const move = () => {
    const e = ev; ev = null;
    if (!e || !Fx.on()) return;
    Kira.look(e.clientX, e.clientY);
    const p = e.target.closest?.('.panel');
    if (p) { const r = p.getBoundingClientRect(); p.style.setProperty('--mx', e.clientX - r.left + 'px'); p.style.setProperty('--my', e.clientY - r.top + 'px'); }
    const s = e.target.closest?.('.scene');
    if (s) { const r = s.getBoundingClientRect(); $('scene').style.setProperty('--px', ((e.clientX - r.left) / r.width * 2 - 1).toFixed(3)); }
    const c = e.target.closest?.(TILT);
    if (tilted && tilted !== c) tilted.style.transform = '';
    tilted = c;
    if (c) { const r = c.getBoundingClientRect(); c.style.transform = `perspective(700px) rotateY(${(((e.clientX - r.left) / r.width - .5) * 9).toFixed(1)}deg) rotateX(${((.5 - (e.clientY - r.top) / r.height) * 9).toFixed(1)}deg) translateY(-3px)`; }
  };
  if (matchMedia('(pointer:fine)').matches) document.addEventListener('pointermove', e => { if (!ev) requestAnimationFrame(move); ev = e; }, { passive: true });
  document.addEventListener('click', e => Fx.poke(e));
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest('button.primary');
    if (!b || !Fx.on()) return;
    const r = b.getBoundingClientRect(), i = document.createElement('i');
    i.className = 'rip'; i.style.left = e.clientX - r.left + 'px'; i.style.top = e.clientY - r.top + 'px';
    b.append(i); setTimeout(() => i.remove(), 600);
  });
  setInterval(Fx.type, 75);
  // Faint stars drifting behind every page.
  let h = '';
  for (let i = 0; i < 34; i++) h += `<i style="left:${(Math.random() * 100).toFixed(1)}%;top:${(Math.random() * 100).toFixed(1)}%;--s:${(1.500 + Math.random() * 2.500).toFixed(1)}px;--d:-${(Math.random() * 60).toFixed(0)}s"></i>`;
  $('amb').innerHTML = h;
}
