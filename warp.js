// Login page: a star field you drift through. It leans with the pointer, and logging in jumps to light speed.

const Warp = {
  stars: [], speed: 1, goal: 1, x: 0, y: 0, tx: 0, ty: 0,
  start() {
    const c = $('warp');
    this.size = () => { const r = Math.min(2, devicePixelRatio || 1); c.width = c.clientWidth * r; c.height = c.clientHeight * r; this.r = r; if (!Fx.on()) this.frame(0); };
    this.stars = Array.from({ length: 320 }, () => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random() * .95 + .05, c: ['#FFFFFF', '#FFFFFF', '#BFD0FF', '#FFE2B0', '#C9B8FF'][Math.floor(Math.random() * 5)] }));
    this.speed = this.goal = 1; this.stop(); this.size();
    addEventListener('resize', this.size);
    if (Fx.on()) { let last = performance.now(); const loop = t => { this.frame(Math.min(50, t - last)); last = t; this.raf = requestAnimationFrame(loop); }; this.raf = requestAnimationFrame(loop); }
  },
  stop() { cancelAnimationFrame(this.raf); if (this.size) removeEventListener('resize', this.size); },
  frame(dt) {
    const c = $('warp'), g = c.getContext('2d'), W = c.width, H = c.height;
    this.speed += (this.goal - this.speed) * Math.min(1, dt / 220);
    this.x += (this.tx - this.x) * .05; this.y += (this.ty - this.y) * .05;
    g.clearRect(0, 0, W, H);
    const cx = W * (.5 - this.x * .05), cy = H * (.42 - this.y * .05), k = Math.max(W, H) * .5;
    for (const s of this.stars) {
      const was = s.z; s.z -= dt * .000028 * this.speed;
      if (s.z < .04) { s.z = 1; s.x = Math.random() * 2 - 1; s.y = Math.random() * 2 - 1; continue; }
      const x = cx + s.x / s.z * k * .5, y = cy + s.y / s.z * k * .5;
      if (x < -50 || x > W + 50 || y < -50 || y > H + 50) { if (this.speed > 2 || s.z < .3) { s.z = 1; } continue; }
      g.globalAlpha = Math.min(1, (1 - s.z) * 1.5 + .15); g.strokeStyle = g.fillStyle = s.c;
      const w = (1 - s.z) * 2 * this.r + .5;
      if (this.speed > 3) { const z = Math.min(1, was + .0016 * this.speed); g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(cx + s.x / z * k * .5, cy + s.y / z * k * .5); g.stroke(); }
      else { g.beginPath(); g.arc(x, y, w, 0, 7); g.fill(); }
    }
    g.globalAlpha = 1;
  },
  // Light speed, then a flash that opens onto the dashboard.
  go() {
    if (!Fx.on()) return Promise.resolve();
    $('auth').classList.add('leaving'); this.goal = 60;
    return new Promise(r => setTimeout(r, 950));
  },
  land() {
    this.stop(); $('auth').classList.remove('leaving');
    if (!Fx.on()) return;
    const f = document.createElement('div'); f.className = 'flash'; f.setAttribute('aria-hidden', 'true'); document.body.append(f); setTimeout(() => f.remove(), 800);
  },
  back() { this.goal = 1; $('auth').classList.remove('leaving'); }
};
addEventListener('pointermove', e => { Warp.tx = e.clientX / innerWidth * 2 - 1; Warp.ty = e.clientY / innerHeight * 2 - 1; });
