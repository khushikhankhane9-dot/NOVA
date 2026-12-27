// My Sky: every study session becomes a star, and each subject grows into its own constellation.

const Sky = {
  COLORS: ['#9CC9FF', '#FFD48A', '#FFA9A3', '#B8F0CF', '#D9BBFF', '#FFF3C4', '#8FE6EA', '#FFB9DC'],
  rand(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); return ((h ^ h >>> 13) >>> 0) / 4294967296; },
  // Relights your stars in the order you earned them. Higher stars sing higher notes, longer sessions ring louder.
  stop() { clearTimeout(this.timer); this.timer = null; document.querySelectorAll('.st').forEach(e => e.classList.remove('off', 'ping')); if ($('skyPlay')) $('skyPlay').textContent = 'Play your sky'; },
  play() {
    if (this.timer) return this.stop();
    const l = [...document.querySelectorAll('.st')].sort((a, b) => a.dataset.t - b.dataset.t);
    if (!l.length) return toast('Finish a study session first');
    const ys = l.map(e => +e.dataset.y), lo = Math.min(...ys), hi = Math.max(...ys) + 1;
    l.forEach(e => e.classList.add('off')); $('skyPlay').textContent = 'Stop';
    const next = i => {
      if (!$('skyPlay')) return this.stop();
      if (i === l.length) { this.timer = setTimeout(() => this.stop(), 900); return; }
      l[i].classList.remove('off'); l[i].classList.add('ping');
      Sound.bell(Math.round((hi - ys[i]) / (hi - lo) * 11), Math.min(1, .35 + l[i].dataset.m / 150));
      this.timer = setTimeout(() => next(i + 1), 230 + (i % 4 === 3 ? 160 : 0));
    };
    next(0);
  },
  render() {
    this.stop();
    const by = {};
    [...DB.study_sessions].sort((a, b) => new Date(a.ended_at) - new Date(b.ended_at)).forEach(s => (by[s.subject] ||= []).push(s));
    const all = Object.entries(by), subs = all.sort((a, b) => new Date(b[1].at(-1).ended_at) - new Date(a[1].at(-1).ended_at)).slice(0, 12);
    const total = DB.study_sessions.reduce((n, s) => n + s.minutes, 0), stars = DB.study_sessions.length;
    $('view').innerHTML = `<div class="head"><div><h1>My sky</h1><p class="dim" style="margin-top:6px">Each study session adds a star. Longer sessions shine bigger. You see the latest 10 for each subject.</p></div><div class="row"><button data-act="sky-play" id="skyPlay">Play your sky</button><button class="primary" data-act="go-study">Add a star</button></div></div>
      <div id="sky"></div><p class="skyline"><span><b>${stars}</b> star${stars === 1 ? '' : 's'}</span><span><b>${all.length}</b> constellation${all.length === 1 ? '' : 's'}</span><span><b>${fmtMins(total)}</b> studied</span></p>`;
    const W = Math.max(280, $('sky').clientWidth), cols = Math.max(1, Math.min(subs.length || 1, Math.floor(W / 230))), rows = Math.ceil(subs.length / cols) || 1;
    const top = 26, hill = 110, H = Math.max(480, rows * 170 + top + hill), cw = W / cols, ch = (H - top - hill) / rows, today = ymd();
    let g = '';
    for (let i = 0; i < W * H / 3600; i++) g += `<circle ${i % 6 ? '' : `class="twk" style="--d:${(this.rand('d' + i) * 5).toFixed(1)}s"`} cx="${(this.rand('x' + i) * W).toFixed(1)}" cy="${(this.rand('y' + i) * (H - 90)).toFixed(1)}" r="${(.4 + this.rand('r' + i) * .9).toFixed(2)}" fill="#fff" opacity="${(.2 + this.rand('o' + i) * .5).toFixed(2)}"/>`;
    subs.forEach(([name, list], k) => {
      const c = this.COLORS[k % 8], show = list.slice(-10), cx = (k % cols + .5) * cw, cy = top + (Math.floor(k / cols) + .45) * ch;
      const pts = show.map((s, i) => [cx + ((i + .5) / show.length - .5) * cw * .76 + (this.rand(s.id) - .5) * 14, cy + (this.rand(s.id + 'y') - .5) * Math.min(ch, 200) * .55, s]);
      g += `<polyline points="${pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ')}" class="con" pathLength="1" fill="none" stroke="${c}" stroke-opacity=".45" stroke-width="1.3"/>`;
      g += pts.map(([x, y, s]) => {
        const r = 2.2 + Math.sqrt(s.minutes) * .42, d = ymd(new Date(s.ended_at)), R = r * 2.1, q = r * .5;
        return `<g class="st" data-t="${+new Date(s.ended_at)}" data-y="${y.toFixed(0)}" data-m="${s.minutes}"><title>${esc(name)}, ${fmtMins(s.minutes)}, ${fmtDay(d)}</title><circle cx="${x}" cy="${y}" r="${r * (d === today ? 4 : 2.8)}" fill="${c}" opacity="${d === today ? .3 : .13}"/>
          <path d="M${x} ${y - R}L${x + q} ${y - q}L${x + R} ${y}L${x + q} ${y + q}L${x} ${y + R}L${x - q} ${y + q}L${x - R} ${y}L${x - q} ${y - q}Z" fill="${c}"/></g>`;
      }).join('');
      const label = name.length > 24 ? name.slice(0, 23) + '…' : name;
      g += `<text x="${cx}" y="${cy + Math.min(ch, 200) * .275 + 34}" text-anchor="middle" fill="#fff" font-size="15" font-weight="600">${esc(label)}</text>`;
    });
    const ridge = (y, amp, seed) => { let d = `M0 ${H}L0 ${y}`; for (let i = 1; i <= 6; i++) d += `Q${W * (i - .5) / 6} ${y - amp * (.4 + this.rand(seed + i))} ${W * i / 6} ${y + (this.rand(seed + 'b' + i) - .5) * amp * .5}`; return d + `L${W} ${H}Z`; };
    const p = W * .78, gy = H - 24;
    $('sky').innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Night sky with ${stars} stars in ${subs.length} constellations">
      <defs><linearGradient id="skyG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0A1033"/><stop offset=".6" stop-color="#27306E"/><stop offset="1" stop-color="#7A5490"/></linearGradient></defs>
      <rect width="${W}" height="${H}" fill="url(#skyG)"/>${g}${[[.15, .1, 0], [.6, .06, 7], [.85, .22, 13]].map(([x, y, d]) => `<path class="shoot" style="--d:${d}s" d="M${W * x} ${H * y}l70 26" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`).join('')}<path d="${ridge(H - 66, 46, 'a')}" fill="#2E2A5C"/><path d="${ridge(H - 34, 40, 'c')}" fill="#161537"/>
      <g fill="#0B0B22"><path d="M0 ${H}V${gy + 6}Q${W * .5} ${gy - 12} ${W} ${gy + 4}V${H}Z"/><circle cx="${p}" cy="${gy - 32}" r="7"/><path d="M${p - 9} ${gy + 2}Q${p - 11} ${gy - 24} ${p} ${gy - 25}Q${p + 11} ${gy - 24} ${p + 9} ${gy + 2}L${p + 24} ${gy + 4}H${p - 12}Z"/></g>
      ${stars ? '' : `<text x="${W / 2}" y="${H * .4}" text-anchor="middle" fill="#fff" font-size="18">Finish a study session to light your first star</text>`}</svg>`;
  }
};
let skyResize;
addEventListener('resize', () => { clearTimeout(skyResize); skyResize = setTimeout(() => { if (!App.ready) return; if (App.page() === 'sky') Sky.render(); Scene.draw(); }, 150); });
