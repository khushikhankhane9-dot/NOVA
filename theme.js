// Themes: pick a preset or choose your own colours. Every other shade is worked out from
// the background and accent, and text is adjusted until it is readable.

const FONTS = { 'DM Sans': 'Default', Figtree: 'Clean', 'Baloo 2': 'Friendly', 'Space Grotesk': 'Techy', Lora: 'Bookish', 'Atkinson Hyperlegible': 'Easy to read' };
const PRESETS = [
  { name: 'Midnight', bg: '#0B1120', side: '#111827', card: '#172235', accent: '#6366F1', sky: '#38BDF8' },
  { name: 'Galaxy', bg: '#07040F', side: '#0D0819', card: '#150E28', accent: '#7C4DFF', sky: '#C9A7FF' },
  { name: 'Monsoon', bg: '#0C2A2E', accent: '#5EEAD4', sky: '#FDE68A' },
  { name: 'Gulmohar', bg: '#2A0F14', accent: '#FF5A3C', sky: '#FFC46B' },
  { name: 'Jamun', bg: '#22102E', accent: '#E879C9', sky: '#9BE7C4' },
  { name: 'Marigold', bg: '#FFE9A8', accent: '#C2410C', sky: '#0E7490' },
  { name: 'Lotus', bg: '#FFE3EC', accent: '#BE185D', sky: '#2F7D5B' },
  { name: 'Notebook', bg: '#FFFFFF', accent: '#1D4ED8', sky: '#DC2626' },
  { name: 'Chalkboard', bg: '#1E3329', accent: '#F4F1DE', sky: '#F2A7A0' }
];

const Color = {
  rgb: h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)),
  mix(a, b, t) { const x = this.rgb(a), y = this.rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); },
  lum(h) { const [r, g, b] = this.rgb(h).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; },
  contrast(a, b) { const x = this.lum(a), y = this.lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); },
  best(bg, light = '#FFFFFF', dark = '#0B1120') { return this.contrast(bg, light) >= this.contrast(bg, dark) ? light : dark; },
  // Moves a colour towards another until it stands out enough from the background.
  reach(from, to, on, min) { let c = from; for (let t = 0; t <= 1 && this.contrast(c, on) < min; t += .05) c = this.mix(from, to, t); return c; }
};
const isHex = h => /^#[0-9a-f]{6}$/i.test(h || '');

const Theme = {
  now: null,

  // Accepts anything (saved data, AI suggestions) and returns a safe theme.
  clean(t) {
    if (!t || !isHex(t.bg) || !isHex(t.accent)) return null;
    return {
      name: String(t.name || 'My theme').slice(0, 40), bg: t.bg, accent: t.accent, sky: isHex(t.sky) ? t.sky : t.accent,
      ...(isHex(t.side) && isHex(t.card) ? { side: t.side, card: t.card } : {}),
      font: FONTS[t.font] ? t.font : 'DM Sans', round: [4, 14, 22].includes(+t.round) ? +t.round : 14
    };
  },

  shades(t) {
    const C = Color, ink = C.best(t.bg, '#F8FAFC', '#12151C'), dark = ink === '#F8FAFC';
    const bg = C.reach(t.bg, dark ? '#000000' : '#FFFFFF', ink, 9);   // mid-tones are nudged so text stays readable
    const card = t.card || (dark ? C.mix(bg, ink, .075) : C.mix(bg, '#FFFFFF', .7)), lift = C.mix(card, ink, .08);
    const text = (from, min = 4.6) => C.reach(C.reach(from, ink, lift, min), ink, bg, min);   // readable on panels and on the page
    return {
      bg, card, lift, ink, side: t.side || (dark ? C.mix(bg, ink, .035) : C.mix(bg, '#FFFFFF', .35)),
      line: C.mix(card, ink, .13), edge: C.reach(C.mix(bg, ink, .25), ink, card, 3), faint: C.mix(card, ink, .3),
      dim: text(C.mix(card, ink, .5)), accent: t.accent, on: C.contrast(t.accent, '#FFFFFF') >= 4.4 ? '#FFFFFF' : '#000000', 'accent-ink': text(t.accent),
      sky: C.reach(t.sky, ink, card, 3), ok: '#22C55E', bad: text('#F87171'), warn: text('#FBBF24'), scheme: dark ? 'dark' : 'light'
    };
  },

  apply(theme) {
    const t = this.now = this.clean(theme) || this.clean(PRESETS[0]), root = document.documentElement;
    const { scheme, ...vars } = this.shades(t);
    Object.entries(vars).forEach(([k, v]) => root.style.setProperty('--' + k, v));
    root.style.colorScheme = scheme;
    root.style.setProperty('--r', t.round + 'px');
    root.style.setProperty('--font', `"${t.font}"`);
    root.style.setProperty('--head', t.font === 'DM Sans' ? 'Manrope' : `"${t.font}"`);
    if (t.font !== 'DM Sans' && !$('font-' + t.font)) {
      const l = document.createElement('link');
      l.id = 'font-' + t.font; l.rel = 'stylesheet';
      l.href = `https://fonts.googleapis.com/css2?family=${t.font.replaceAll(' ', '+')}:wght@400;700&display=swap`;
      document.head.append(l);
    }
  },

  saved: () => (DB.profile.theme?.saved || []).map(t => Theme.clean(t)).filter(Boolean),
  // Kept with the profile so it follows you to other devices, and locally so it shows before login.
  async use(theme, saved = this.saved()) {
    this.apply(theme);
    local.set('khushi-theme', this.now);
    return attempt(() => Store.saveProfile({ theme: { active: this.now, saved: saved.slice(-12) } }));
  },
  load() { const t = this.clean(DB.profile.theme?.active); this.apply(t || PRESETS[0]); local.set('khushi-theme', this.now); },

  card(t, i, mine) {
    const s = this.shades(this.clean(t)), on = this.now.name === t.name && this.now.bg === t.bg && this.now.accent === t.accent;
    return `<div class="th"><button data-act="theme-use" data-i="${i}" data-mine="${mine ? 1 : ''}" aria-pressed="${on}" style="background:${s.bg};color:${s.ink}">
      <span class="th-side" style="background:${s.side}"><i style="background:${s.accent}"></i><i style="background:${s.faint}"></i><i style="background:${s.faint}"></i></span>
      <span class="th-main"><b>${esc(t.name)}</b><span class="th-box" style="background:${s.card}"><i style="background:${s.accent};width:46%"></i><i style="background:${s.sky};width:28%"></i></span>
      <span class="th-bars">${[40, 75, 55, 95, 65].map((h, n) => `<i style="height:${h}%;background:${n === 3 ? s.sky : s.faint}"></i>`).join('')}</span></span></button>
      ${mine ? `<button class="link" data-act="theme-del" data-i="${i}">Remove</button>` : ''}</div>`;
  },

  render() {
    const t = this.now, mine = this.saved();
    $('view').innerHTML = `<div class="head"><h1>Themes</h1><button data-act="theme-random">Surprise me</button></div>
      <section class="panel maker"><h2>Make your own</h2>
        <div class="maker-row">
          ${[['bg', 'Background'], ['accent', 'Buttons'], ['sky', 'Highlights']].map(([k, l]) => `<label>${l}<input type="color" id="c-${k}" value="${t[k]}"></label>`).join('')}
          <label>Font<select id="c-font">${options(Object.entries(FONTS).map(([f, d]) => [f, `${f} (${d.toLowerCase()})`]), t.font)}</select></label>
          <label>Corners<select id="c-round">${options([['4', 'Sharp'], ['14', 'Soft'], ['22', 'Round']], String(t.round))}</select></label></div>
        <form class="row" id="themeSave"><input id="c-name" maxlength="40" placeholder="Name this theme" aria-label="Theme name" style="flex:1 1 180px;width:auto"><button class="primary">Save theme</button></form>
        <form class="row" id="themeAsk"><input id="c-mood" maxlength="200" placeholder="Or describe a mood, like rainy evening in the hills" aria-label="Describe a mood" style="flex:1 1 180px;width:auto"><button>Ask KIRA</button></form>
      </section>
      ${mine.length ? `<h2 class="gap">Your themes</h2><div class="ths">${mine.map((x, i) => this.card(x, i, true)).join('')}</div>` : ''}
      <h2 class="gap">Ready-made</h2><div class="ths">${PRESETS.map((x, i) => this.card(x, i)).join('')}</div>`;
    const read = () => ({ name: 'Custom', bg: $('c-bg').value, accent: $('c-accent').value, sky: $('c-sky').value, font: $('c-font').value, round: $('c-round').value });
    document.querySelectorAll('.maker-row input,.maker-row select').forEach(e => { e.oninput = () => this.apply(read()); e.onchange = () => this.use(read()); });
    $('themeSave').onsubmit = async e => {
      e.preventDefault();
      const n = { ...read(), name: $('c-name').value.trim() || 'My theme' };
      if (await this.use(n, [...mine.filter(x => x.name !== n.name), n])) { toast('Theme saved'); this.render(); }
    };
    $('themeAsk').onsubmit = e => { e.preventDefault(); const m = $('c-mood').value.trim(); if (m) Chat.ask(`Make me a theme that feels like: ${m}`); };
  },
  random() {
    const hsl = (h, s, l) => { const f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); };
    const h = Math.random() * 360, dark = Math.random() < .6, a = (h + 120 + Math.random() * 120) % 360;
    return { name: 'Surprise', bg: hsl(h, .5, dark ? .11 : .9), accent: hsl(a, .75, dark ? .65 : .4), sky: hsl((a + 90) % 360, .7, dark ? .7 : .35), font: this.now.font, round: this.now.round };
  }
};
Theme.apply(local.get('khushi-theme'));
