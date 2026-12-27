// All sound is made in the browser, so there are no audio files: study backgrounds and star notes.

const SOUNDS = { off: 'Off', rain: 'Rain', waves: 'Waves', hum: 'Deep hum', night: 'Night' };
const Sound = {
  now: 'off', vol: local.get('khushi-vol') ?? .5, nodes: [],
  ctx() { try { this.ac ||= new AudioContext(); this.ac.resume(); return this.ac; } catch { return null; } },

  noise(brown) {
    const a = this.ac, b = a.createBuffer(1, a.sampleRate * 6, a.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; d[i] = brown ? (last = (last + .02 * w) / 1.02) * 3.5 : w; }
    const n = Math.min(4000, d.length);                       // blend the ends so the loop has no click
    for (let i = 0; i < n; i++) d[d.length - n + i] = d[d.length - n + i] * (1 - i / n) + d[i] * (i / n);
    const s = a.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = n / a.sampleRate; return s;
  },
  filter(type, f) { const n = this.ac.createBiquadFilter(); n.type = type; n.frequency.value = f; return n; },
  gain(v) { const n = this.ac.createGain(); n.gain.value = v; return n; },
  lfo(freq, depth, target, type = 'sine') { const o = this.ac.createOscillator(), g = this.gain(depth); o.type = type; o.frequency.value = freq; o.connect(g).connect(target); o.start(); this.nodes.push(o); },

  play(kind) {
    this.nodes.forEach(n => { try { n.stop(); } catch { /* already stopped */ } });
    this.nodes = []; this.out?.disconnect(); this.out = null; this.now = 'off';
    if (kind === 'off') return;
    if (!this.ctx()) return toast('Sound isn’t available in this browser');
    this.now = kind;
    this.out = this.gain(this.vol); this.out.connect(this.ac.destination);
    const src = b => { const s = this.noise(b); s.start(); this.nodes.push(s); return s; };
    if (kind === 'rain') { src().connect(this.filter('highpass', 900)).connect(this.filter('lowpass', 6500)).connect(this.gain(.16)).connect(this.out); src(true).connect(this.gain(.18)).connect(this.out); }
    if (kind === 'waves') { const g = this.gain(.4); src(true).connect(this.filter('lowpass', 900)).connect(g).connect(this.out); this.lfo(.11, .3, g.gain); }
    if (kind === 'hum') src(true).connect(this.filter('lowpass', 170)).connect(this.gain(1)).connect(this.out);
    if (kind === 'night') {
      src(true).connect(this.filter('lowpass', 400)).connect(this.gain(.16)).connect(this.out);
      [[4300, 17, .31], [4750, 21, .23]].forEach(([f, r, s]) => { const o = this.ac.createOscillator(), a = this.gain(.5), b = this.gain(.5), g = this.gain(.02); o.frequency.value = f; o.connect(a).connect(b).connect(g).connect(this.out); this.lfo(r, .5, a.gain); this.lfo(s, .5, b.gain, 'square'); o.start(); this.nodes.push(o); });
    }
  },
  volume(v) { this.vol = v; local.set('khushi-vol', v); if (this.out) this.out.gain.value = v; },

  // A soft bell. Notes come from a five-note scale, so any order sounds pleasant.
  bell(step, loud = .5) {
    const a = this.ctx();
    if (!a) return;
    const f = 261.6 * 2 ** (([0, 2, 4, 7, 9][step % 5] + 12 * Math.floor(step / 5)) / 12), t = a.currentTime;
    [[1, .16], [2.01, .05]].forEach(([m, v]) => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * loud, t + .012); g.gain.exponentialRampToValueAtTime(.0004, t + 1.6); o.connect(g).connect(a.destination); o.start(t); o.stop(t + 1.7); });
  }
};
