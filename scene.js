// The living scene on the dashboard: the sky follows the real time of day, and the
// gulmohar tree grows with today's study goal until it is in full bloom.

const Scene = {
  phase(h = new Date().getHours() + new Date().getMinutes() / 60) { return h < 5 || h >= 19.5 ? 'night' : h < 8 ? 'dawn' : h < 16.5 ? 'day' : 'dusk'; },
  SKY: {
    dawn: ['#35417F', '#8A5F93', '#FFB98A', '#5B4A78', '#3D3560'], day: ['#0F5490', '#2B7DB5', '#C4E9F2', '#3F8F6B', '#246349'],
    dusk: ['#2B2056', '#7B3A6C', '#F7935F', '#4A2B5C', '#2C1C42'], night: ['#0A1033', '#1D2559', '#4B4C93', '#232456', '#12133A']
  },

  tree(x, y, size, g, maxW) {
    let x0 = x, x1 = x, y0 = y;
    let wood = '', leaf = '', bloom = '', k = 0;
    const R = s => Sky.rand('tree' + s), depth = 3 + Math.round(g * 4);
    const grow = (x, y, len, ang, d) => {
      const id = ++k, nx = x + Math.cos(ang) * len, ny = y + Math.sin(ang) * len;
      wood += `<path d="M${x.toFixed(1)} ${y.toFixed(1)}Q${(x + Math.cos(ang + .25) * len * .5).toFixed(1)} ${(y + Math.sin(ang + .25) * len * .5).toFixed(1)} ${nx.toFixed(1)} ${ny.toFixed(1)}" stroke-width="${(Math.max(1, d * size * .011 * (.55 + g * .5))).toFixed(1)}"/>`;
      if (d <= 2) {
        const r = size * (.05 + .035 * R('r' + id));
        x0 = Math.min(x0, nx - r); x1 = Math.max(x1, nx + r); y0 = Math.min(y0, ny - r * 1.1);
        leaf += `<circle cx="${nx.toFixed(1)}" cy="${ny.toFixed(1)}" r="${r.toFixed(1)}" fill="${['#2F7D4A', '#3F9658', '#256B40'][id % 3]}"/>`;
        if (R('b' + id) < (g - .25) * 1.35) bloom += `<circle cx="${(nx + (R('x' + id) - .5) * r).toFixed(1)}" cy="${(ny - r * .3).toFixed(1)}" r="${(r * .62).toFixed(1)}" fill="${['#FF5A3C', '#E8402C', '#FF8A4C'][id % 3]}"/>`;
      }
      if (d > 1) for (const s of [-1, 1]) grow(nx, ny, len * (.74 + R('l' + id + s) * .1), ang + s * (.3 + R('a' + id + s) * .3), d - 1);
    };
    grow(x, y, size * (.17 + g * .1), -Math.PI / 2 + .04, depth);
    const k0 = Math.min(1, (y - 12) / (y - y0), maxW / 2 / Math.max(x - x0, x1 - x));   // always fits the scene
    return `<g transform="translate(${x} ${y}) scale(${k0.toFixed(3)}) translate(${-x} ${-y})"><g stroke="#4A2E2A" fill="none" stroke-linecap="round">${wood}</g>${leaf}${bloom}</g>`;
  },

  draw() {
    const box = $('scene');
    if (!box) return;
    const W = box.clientWidth, H = box.clientHeight, n = new Date(), h = n.getHours() + n.getMinutes() / 60, ph = this.phase(h), [a, b, c, far, near] = this.SKY[ph];
    const g = Math.min(1, Study.minutesOn(ymd()) / DB.profile.daily_goal_minutes), small = W < 560, dark = ph === 'night' || ph === 'dusk';
    const day = h >= 5 && h < 19.5, p = day ? (h - 5) / 14.5 : ((h + 24 - 19.5) % 24) / 9.5, ox = W * (.58 + p * .36), oy = H * (.62 - Math.sin(p * Math.PI) * .42);
    const t = -(Date.now() / 1000 % 3600);
    box.style.setProperty('--t', t.toFixed(2) + 's');
    let s = '';
    if (dark) for (let i = 0; i < W / 9; i++) s += `<circle ${i % 4 ? '' : `class="twk" style="--d:${(Sky.rand('sd' + i) * 5).toFixed(1)}s"`} cx="${(Sky.rand('sx' + i) * W).toFixed(0)}" cy="${(Sky.rand('sy' + i) * H * .62).toFixed(0)}" r="${(.5 + Sky.rand('sr' + i)).toFixed(1)}" fill="#fff" opacity="${ph === 'night' ? .7 : .35}"/>`;
    s += day ? `<circle class="glow" cx="${ox}" cy="${oy}" r="46" fill="#FFE9B0" opacity=".25"/><circle cx="${ox}" cy="${oy}" r="24" fill="${ph === 'day' ? '#FFF1BF' : '#FFD08A'}"/>`
      : `<circle class="glow" cx="${ox}" cy="${oy}" r="40" fill="#DDE4FF" opacity=".12"/><circle cx="${ox}" cy="${oy}" r="19" fill="#F3F1DC"/><circle cx="${ox + 5}" cy="${oy - 4}" r="4" fill="#D9D6BC"/><circle cx="${ox - 6}" cy="${oy + 5}" r="3" fill="#D9D6BC"/>`;
    if (ph === 'day' && !small) s += [[.52, .3, 1], [.86, .2, .8]].map(([x, y, k]) => `<g class="cloud" style="--d:${k * 20}s"><g fill="#fff" opacity=".8" transform="translate(${W * x} ${H * y}) scale(${k})"><ellipse rx="42" ry="11"/><circle cx="-12" cy="-8" r="13"/><circle cx="10" cy="-10" r="16"/></g></g>`).join('');
    if (ph === 'day' || ph === 'dawn') s += `<g class="birds" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round">${(small ? [[.42, .5], [.5, .46]] : [[.46, .42], [.5, .36], [.53, .45]]).map(([x, y]) => `<path class="bird" d="M${W * x - 8} ${H * y}q4 -6 8 0q4 -6 8 0"/>`).join('')}</g>`;
    const hill = (y, amp, seed, f) => { let d = `M0 ${H}V${y}`; for (let i = 1; i <= 4; i++) d += `Q${W * (i - .5) / 4} ${y - amp * (.5 + Sky.rand(seed + i))} ${W * i / 4} ${y + (Sky.rand(seed + 'e' + i) - .5) * amp * .5}`; return `<path d="${d}V${H}Z" fill="${f}"/>`; };
    const tx = W * (small ? .72 : .75), ty = H - (small ? 82 : 20), size = Math.min(H * 1.02, small ? 190 : 300), hx = W * .9, hy = H - 22;
    s += `<g class="px" style="--p:-9">${hill(H * (small ? .66 : .78), H * .2, 'far', far)}</g><g class="px" style="--p:-16">${hill(H * (small ? .75 : .9), H * .12, 'near', near)}</g>`;
    if (!small) s += `<rect x="${hx + 9}" y="${hy - 52}" width="9" height="20" fill="${ph === 'day' ? '#A8452F' : '#0F0B22'}"/>` + [0, 1, 2].map(i => `<circle class="smoke" style="--d:${i * 1.700}s" cx="${hx + 13}" cy="${hy - 56}" r="5" fill="#fff"/>`).join('');
    if (!small) s += `<path d="M${hx - 26} ${hy}V${hy - 26}L${hx} ${hy - 46}L${hx + 26} ${hy - 26}V${hy}Z" fill="${ph === 'day' ? '#F3DFC2' : '#1B1433'}"/><path d="M${hx - 33} ${hy - 23}L${hx} ${hy - 50}L${hx + 33} ${hy - 23}" fill="none" stroke="${ph === 'day' ? '#A8452F' : '#0F0B22'}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/><rect x="${hx - 7}" y="${hy - 23}" width="14" height="14" fill="${ph === 'day' ? '#5B8CA8' : '#FFD36B'}"/>`;
    s += `<path d="M0 ${H}V${H - 14}Q${W * .5} ${H - 30} ${W} ${H - 16}V${H}Z" fill="${near}"/>` + `<g class="tree" style="transform-origin:${tx}px ${ty}px"><g class="sway" style="transform-origin:${tx}px ${ty}px">${this.tree(tx, ty, size, g, W * (small ? .52 : .42))}</g></g>`;
    if (g > .25) for (let i = 0; i < 4 + g * 10; i++) s += `<ellipse class="petal" style="--d:${(Sky.rand('pd' + i) * 9).toFixed(1)}s;--x:${(Sky.rand('pw' + i) * 60 - 45).toFixed(0)}px;--y:${(size * .6).toFixed(0)}px" cx="${(tx + (Sky.rand('pq' + i) - .5) * size * .8).toFixed(0)}" cy="${(ty - size * .62).toFixed(0)}" rx="3.500" ry="2" fill="#FF6A48"/>`;
    const cx = tx - (small ? 40 : 62), cat = dark ? '#0C0A1C' : '#33262B';   // the neighbourhood cat
    s += `<g fill="${cat}"><path class="tail" style="transform-origin:${cx - 9}px ${ty}px" d="M${cx - 9} ${ty}q-15 0 -13 -15" fill="none" stroke="${cat}" stroke-width="4" stroke-linecap="round"/><path d="M${cx - 12} ${ty + 2}q0 -20 12 -20q11 0 11 20z"/><circle cx="${cx + 5}" cy="${ty - 21}" r="8.500"/><path d="M${cx - 2} ${ty - 25}l0 -10l7 5zM${cx + 12} ${ty - 25}l1 -10l-8 5z"/><g class="blink" fill="${dark ? '#FFD36B' : '#CFE8B4'}"><circle cx="${cx + 2.500}" cy="${ty - 22}" r="1.500"/><circle cx="${cx + 8.500}" cy="${ty - 22}" r="1.500"/></g></g>`;
    if (dark) for (let i = 0; i < 9; i++) s += `<circle class="fly" style="--d:${i * 2.300}s" cx="${W * (.5 + Sky.rand('fx' + i) * .45)}" cy="${H * (.62 + Sky.rand('fy' + i) * .26)}" r="2.200" fill="#FFE27A"/>`;
    else s += [0, 1].map(i => `<g class="flutter" style="--d:${i * 8}s"><g transform="translate(${W * (small ? .55 : .56) + i * 40} ${H * .68})"><g class="wing" fill="${i ? '#FFD45E' : '#FF9ECF'}"><ellipse cx="-4" cy="-2" rx="4.500" ry="5.500"/><ellipse cx="4" cy="-2" rx="4.500" ry="5.500"/><ellipse cx="-3" cy="4" rx="3" ry="3.500"/><ellipse cx="3" cy="4" rx="3" ry="3.500"/></g><path d="M0 -6V6" stroke="#3B2B2B" stroke-width="1.600" stroke-linecap="round"/></g></g>`).join('');
    if (Sound.now === 'rain') for (let i = 0; i < W / 14; i++) s += `<path class="drop" style="--d:${(Sky.rand('rd' + i) * .9).toFixed(2)}s" d="M${(Sky.rand('rx' + i) * W).toFixed(0)} -14l-3 13" stroke="#CFE6FF" stroke-width="1.500" opacity=".65"/>`;
    if (g >= 1) for (let i = 0; i < 14; i++) s += `<ellipse cx="${tx + (Sky.rand('px' + i) - .5) * size}" cy="${ty + 12 - Sky.rand('py' + i) * 12}" rx="4" ry="2.200" fill="#FF6A48"/>`;
    box.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="A ${ph === 'day' ? 'daytime' : ph} scene with a tree ${Math.round(g * 100)}% grown"><defs><linearGradient id="scG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#scG)"/>${s}</svg>`;
  }
};
