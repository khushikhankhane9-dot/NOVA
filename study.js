// Study Room: focus timer, daily goal, time per subject, session history.
// The timer stores its finish time, not a countdown, so it stays right after a reload or in a background tab.

const MODES = { focus: ['Focus', 25], short: ['Short break', 5], long: ['Long break', 15] };

const Study = {
  t: { mode: 'focus', mins: 25, subject: '', endAt: null, left: null, sid: null, uid: null },

  who: () => Store.user?.id || 'demo',
  init() {
    const saved = local.get('khushi-timer');
    if (saved && saved.uid === this.who()) this.t = saved;   // never log one person's timer to another account
    else this.reset('focus');
    if (!this.ticker) this.ticker = setInterval(() => this.tick(), 500);
    this.tick();
  },
  keep() { this.t.uid = this.who(); local.set('khushi-timer', this.t); },

  total() { return this.t.mins * 60; },
  left() { const t = this.t; return t.endAt ? Math.max(0, Math.ceil((t.endAt - Date.now()) / 1000)) : t.left ?? this.total(); },
  clock() { const s = this.left(); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; },
  active() { return !!this.t.endAt || this.t.left !== null; },

  start() {
    const t = this.t;
    if (t.endAt) return;
    t.sid ||= crypto.randomUUID();                  // one id per session, so two open tabs can't log it twice
    t.endAt = Date.now() + this.left() * 1000;
    t.left = null;
    try { this.audio ||= new AudioContext(); this.audio.resume(); } catch { /* no sound available */ }
    this.keep(); App.render();
  },
  pause() { this.t.left = this.left(); this.t.endAt = null; this.keep(); App.render(); },
  reset(mode = this.t.mode, mins) {
    const m = mins || (mode === this.t.mode && this.t.mins) || local.get('khushi-lengths')?.[mode] || MODES[mode][1];
    this.t = { ...this.t, mode, mins: m, endAt: null, left: null, sid: null };
    this.keep();
  },
  setLength(m) {
    m = Math.min(180, Math.max(1, Math.round(+m) || this.t.mins));
    local.set('khushi-lengths', { ...local.get('khushi-lengths'), [this.t.mode]: m });
    this.reset(this.t.mode, m);
    if ($('mins')) $('mins').value = m;             // no full redraw here: it would swallow a click on Start
    this.paint();
  },

  async log(minutes, endedAt) {
    const { sid, subject } = this.t, goal = DB.profile.daily_goal_minutes, before = this.minutesOn(ymd());
    const ok = await attempt(() => Store.save('study_sessions', { id: sid, subject: subject.trim() || 'General', minutes, ended_at: new Date(endedAt).toISOString() }));
    if (ok) before < goal && this.minutesOn(ymd()) >= goal ? Fx.celebrate() : Fx.at($('clock') || $('miniTimer'), 18, 2);
    return ok;
  },
  async finishEarly() {
    const minutes = Math.floor((this.total() - this.left()) / 60);
    if (minutes < 1) { this.reset(); App.render(); return toast('Under a minute, so nothing was saved'); }
    if (!await this.log(minutes, Date.now())) return;
    this.reset(); App.render(); toast(`Saved ${fmtMins(minutes)}`);
  },

  async tick() {
    if (!App.ready) return;
    if (this.t.endAt && Date.now() >= this.t.endAt && !this.busy) {
      this.busy = true;
      const { mode, mins, endAt } = this.t;
      if (mode === 'focus' && !await this.log(mins, endAt)) { setTimeout(() => this.busy = false, 15000); return; }  // retry soon
      this.beep();
      this.reset(mode === 'focus' ? 'short' : 'focus');
      this.busy = false;
      document.body.classList.remove('focus');
      App.render();
      toast(mode === 'focus' ? `${fmtMins(mins)} saved. A new star is in your sky.` : 'Break over. Ready to focus?');
    }
    this.paint();
  },
  beep() {
    try {
      const a = this.audio;
      [0, .25, .5].forEach(d => {
        const o = a.createOscillator(), g = a.createGain();
        o.frequency.value = 740; g.gain.setValueAtTime(.15, a.currentTime + d); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + d + .2);
        o.connect(g).connect(a.destination); o.start(a.currentTime + d); o.stop(a.currentTime + d + .2);
      });
    } catch { /* no sound available */ }
  },
  paint() {
    const on = this.active(), c = this.clock();
    document.title = on ? `${c} Nova` : 'Nova';
    $('miniTimer').hidden = !on;
    if (on) $('miniTimer').innerHTML = `<b>${c}</b>${MODES[this.t.mode][0]}${this.t.endAt ? '' : ', paused'}`;
    if ($('clock')) { Fx.digits($('clock'), c); $('comet').style.transform = `rotate(${360 * this.left() / this.total()}deg)`; $('arc').style.strokeDashoffset = 100 * (1 - this.left() / this.total()); }
  },

  minutesOn: day => DB.study_sessions.filter(s => ymd(new Date(s.ended_at)) === day).reduce((n, s) => n + s.minutes, 0),
  week() {
    const since = addDays(ymd(), -6), by = {};
    DB.study_sessions.filter(s => ymd(new Date(s.ended_at)) >= since).forEach(s => by[s.subject] = (by[s.subject] || 0) + s.minutes);
    return by;
  },
  subjects: () => [...new Set(DB.study_sessions.map(s => s.subject))].sort(),

  render() {
    const t = this.t, on = this.active(), focused = document.body.classList.contains('focus');
    const today = this.minutesOn(ymd()), goal = DB.profile.daily_goal_minutes;
    const subj = Object.entries(this.week()).sort((a, b) => b[1] - a[1]), max = subj[0]?.[1] || 1;
    const recent = [...DB.study_sessions].sort((a, b) => new Date(b.ended_at) - new Date(a.ended_at)).slice(0, 8);
    $('view').innerHTML = `<div class="head"><h1>Study room</h1></div><div class="study">
      <section class="panel timer ${t.endAt ? 'live' : ''}">
        <div class="seg">${Object.entries(MODES).map(([k, [l]]) => `<button data-act="timer-mode" data-v="${k}" aria-pressed="${t.mode === k}" ${on ? 'disabled' : ''}>${l}</button>`).join('')}</div>
        <div class="dial"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54" fill="none" stroke="var(--lift)" stroke-width="7"/>
          <circle id="arc" cx="60" cy="60" r="54" fill="none" stroke="${t.mode === 'focus' ? 'var(--accent)' : 'var(--ok)'}" stroke-width="7" stroke-linecap="round" pathLength="100" stroke-dasharray="100" transform="rotate(-90 60 60)"/><g id="comet"><circle class="halo" cx="60" cy="6" r="6" fill="var(--sky)" opacity=".35"/><circle cx="60" cy="6" r="3" fill="var(--ink)"/></g></svg>
          <div><b id="clock" role="timer"></b></div></div>
        ${on ? `<p style="margin-bottom:20px">${t.mode === 'focus' ? esc(t.subject || 'General') : 'Rest your eyes'}</p>` : `
          ${t.mode === 'focus' ? `<label>Subject<input id="subject" list="subjects" maxlength="80" placeholder="What are you studying?" value="${esc(t.subject)}"></label><datalist id="subjects">${this.subjects().map(s => `<option value="${esc(s)}">`).join('')}</datalist>` : ''}
          <label>Length in minutes<input id="mins" type="number" min="1" max="180" value="${t.mins}"></label>`}
        <div class="row">
          <button class="primary" data-act="${t.endAt ? 'timer-pause' : 'timer-start'}">${t.endAt ? 'Pause' : on ? 'Resume' : 'Start'}</button>
          ${on ? (t.mode === 'focus' ? '<button data-act="timer-finish">Finish and save</button>' : '') + '<button data-act="timer-reset">Discard</button>' : ''}
          <button data-act="focus-mode">${focused ? 'Leave focus mode' : 'Focus mode'}</button></div>
        <div class="sounds"><span class="note">Background sound</span><div class="row">${Object.entries(SOUNDS).map(([k, l]) => `<button data-act="sound" data-v="${k}" aria-pressed="${Sound.now === k}">${l}</button>`).join('')}</div><input id="vol" type="range" min="0" max="1" step=".05" value="${Sound.vol}" aria-label="Volume"></div>
      </section>
      <div class="stack">
        <section class="panel"><div class="row between"><h2>Today</h2><button class="link" data-act="settings">Change goal</button></div>
          <p>${fmtMins(today)} of ${fmtMins(goal)}</p><div class="bar"><i style="width:${Math.min(100, today / goal * 100)}%"></i></div></section>
        <section class="panel"><div class="row"><h2>Last 7 days by subject</h2></div>${subj.map(([s, m]) => `<div class="sub"><div class="row between"><span>${esc(s)}</span><span class="dim">${fmtMins(m)}</span></div><div class="bar"><i style="width:${m / max * 100}%"></i></div></div>`).join('') || '<p class="empty">Finish a session to see your subjects here.</p>'}</section>
        <section class="panel"><div class="row"><h2>Recent sessions</h2></div>${recent.map(s => `<div class="log"><span>${esc(s.subject)}<br><span class="note">${fmtDay(ymd(new Date(s.ended_at)), { weekday: 'short', day: 'numeric', month: 'short' })}, ${fmtMins(s.minutes)}</span></span><button class="icon" data-act="session-del" data-id="${s.id}" aria-label="Delete session">${icon('trash')}</button></div>`).join('') || '<p class="empty">No sessions yet.</p>'}</section>
      </div></div>`;
    if ($('subject')) $('subject').oninput = e => { this.t.subject = e.target.value; this.keep(); };
    if ($('mins')) $('mins').onchange = e => this.setLength(e.target.value);
    $('vol').oninput = e => Sound.volume(+e.target.value);
    this.paint();
  }
};
