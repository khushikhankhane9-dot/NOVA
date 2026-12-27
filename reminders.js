// Reminders and the bell. Alerts fire while Nova is open in a tab, even in the background.

const REPEATS = [['none', 'Once'], ['daily', 'Daily'], ['weekdays', 'Monday to Friday'], ['weekly', 'Weekly'], ['monthly', 'Monthly']];
const Reminders = {
  sort: (a, b) => new Date(a.remind_at) - new Date(b.remind_at),
  due: () => DB.reminders.filter(r => !r.done && new Date(r.remind_at) <= new Date()).sort(Reminders.sort),
  when(r) { const d = new Date(r.remind_at); return `${whenText(ymd(d)).replace('Due yesterday', 'Yesterday').replace('overdue', 'ago')}, ${fmtTime(Planner.time(d.getHours() * 60 + d.getMinutes()))}`; },

  // Next time in the person's own clock, always in the future. The 31st falls back to a month's last day.
  next(r) {
    const s = new Date(r.remind_at); let d = new Date(s), i = 0;
    do {
      i++;
      if (r.repeat === 'monthly') { d = new Date(s.getFullYear(), s.getMonth() + i, 1, s.getHours(), s.getMinutes()); d.setDate(Math.min(s.getDate(), new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); }
      else { d = new Date(s); d.setDate(s.getDate() + i * (r.repeat === 'weekly' ? 7 : 1)); }
    } while (d <= new Date() || (r.repeat === 'weekdays' && d.getDay() % 6 === 0));
    return d.toISOString();
  },
  async done(id) {
    const r = DB.reminders.find(x => x.id === id);
    if (!r) return;
    await attempt(() => Store.save('reminders', r.repeat === 'none' ? { ...r, done: true } : { ...r, remind_at: this.next(r) }));
    this.refresh();
  },
  async snooze(id) { const r = DB.reminders.find(x => x.id === id); if (r && await attempt(() => Store.save('reminders', { ...r, remind_at: new Date(Date.now() + 6e5).toISOString() }))) toast('Back in 10 minutes'); this.refresh(); },
  refresh() { this.bell(); if (['reminders', 'dashboard'].includes(App.page())) App.render(); },

  // Each alert fires once, also when several tabs are open.
  check() {
    if (!App.ready) return;
    const now = new Date(), m = now.getHours() * 60 + now.getMinutes(), t = ymd(), list = this.due().map(r => [r.id + r.remind_at, r.title, 'Reminder', r.id]);
    const soon = (x, time, lead, text) => { if (time) { const d = Planner.mins(time) - m; if (d >= 0 && d <= lead) list.push([x.id + t + time, x.title, `${text} ${fmtTime(time)}`]); } };
    DB.events.filter(e => e.event_date === t).forEach(e => soon(e, e.start_time, 10, 'Starts at'));
    DB.tasks.filter(x => x.due_date === t && x.status !== 'done').forEach(x => soon(x, x.due_time, 30, 'Due at'));
    const fired = local.get('khushi-fired') || this.fired || [], fresh = list.filter(x => !fired.includes(x[0]));
    if (fresh.length) {
      this.fired = [...fired, ...fresh.map(x => x[0])].slice(-300); local.set('khushi-fired', this.fired);
      const [, title, sub, id] = fresh[0];
      toast(`${sub}: ${title}${fresh.length > 1 ? ` and ${fresh.length - 1} more` : ''}`, id ? 'Done' : 'View', () => id ? this.done(id) : this.box(true));
      $('bellI').classList.remove('ring'); void $('bellI').offsetWidth; $('bellI').classList.add('ring');
      if (App.page() === 'reminders' && !$('remText')?.value) App.render();
      if (Sound.ac) Sound.bell(7, .8);
      try { if (Notification.permission === 'granted') fresh.slice(0, 3).forEach(([k, a, b]) => new Notification(a, { body: b, tag: k })); } catch { /* not supported here */ }
    }
    this.bell();
  },
  overdue: () => DB.tasks.filter(t => t.status !== 'done' && t.due_date && t.due_date < ymd()).sort(Tasks.sort),
  bell() {
    const n = this.due().length + this.overdue().length;
    $('bellN').hidden = !n; $('bellN').textContent = n > 9 ? '9+' : n;
    $('bell').setAttribute('aria-label', `Notifications, ${n} need attention`);
    if (!$('bellBox').hidden) this.box(true);
  },
  box(on = $('bellBox').hidden) {
    $('bellBox').hidden = !on; $('bell').setAttribute('aria-expanded', on);
    if (!on) return;
    const d = this.due(), o = this.overdue(), n = new Date(), m = Planner.time(n.getHours() * 60 + n.getMinutes()), up = Calendar.items(ymd()).filter(i => i.start && i.start.slice(0, 5) > m && !i.done);
    $('bellBox').innerHTML = `<h2>Needs attention</h2>${d.map(r => this.row(r)).join('')}${o.slice(0, 4).map(t => Tasks.row(t)).join('')}${d.length + o.length ? '' : '<p class="empty">All clear.</p>'}
      ${o.length > 4 ? `<p class="note">and ${o.length - 4} more overdue</p>` : ''}${up.length ? `<h2 class="gap">Later today</h2>${Calendar.agenda(up)}` : ''}`;
  },
  row(r) {
    const late = !r.done && new Date(r.remind_at) <= new Date();
    return `<div class="rem" data-fk="${r.id}"><span class="grow"><b>${esc(r.title)}</b><small class="${late ? 'late' : 'dim'}">${this.when(r)}${r.repeat === 'none' ? '' : `, ${REPEATS.find(x => x[0] === r.repeat)?.[1].toLowerCase()}`}</small></span>
      ${r.done ? '' : `${late ? `<button data-act="rem-snooze" data-id="${r.id}">Snooze</button>` : ''}<button data-act="rem-done" data-id="${r.id}">Done</button>`}<button class="icon" data-act="rem-del" data-id="${r.id}" aria-label="Delete ${esc(r.title)}">${icon('trash')}</button></div>`;
  },
  render() {
    const open = DB.reminders.filter(r => !r.done).sort(this.sort), due = this.due(), later = open.filter(r => !due.includes(r)), old = DB.reminders.filter(r => r.done).sort(this.sort).reverse().slice(0, 10);
    const sec = (t, l) => l.length ? `<h2 class="gap">${t}</h2><section class="panel">${l.map(r => this.row(r)).join('')}</section>` : '';
    let perm = 'denied'; try { perm = Notification.permission; } catch { /* not supported here */ }
    $('view').innerHTML = `<div class="head"><h1>Reminders</h1><button data-act="rem-new">${icon('plus')}More options</button></div>
      <form class="quick wide" id="remForm"><input id="remText" maxlength="200" placeholder="Try: Submit form tomorrow 5pm" aria-label="New reminder"><button class="primary">Remind me</button></form>
      <p class="note" style="margin-top:10px">You’re also alerted 10 minutes before events and 30 minutes before timed tasks, while Nova is open in a tab. ${perm === 'default' ? '<button class="link" data-act="rem-allow">Turn on browser notifications</button>' : ''}</p>
      ${sec('Due now', due)}${sec('Coming up', later)}${sec('Done', old)}${DB.reminders.length ? '' : '<div class="panel empty gap">No reminders yet.</div>'}`;
    $('remForm').onsubmit = async e => {
      e.preventDefault();
      const p = Planner.parse($('remText').value);
      if (!p.title) return;
      const n = new Date(), at = toDate(p.due_date), [h, m] = (p.due_time || (p.due_date === ymd() ? Planner.time(Math.min(1439, n.getHours() * 60 + n.getMinutes() + 60)) : '09:00')).split(':');
      at.setHours(h, m);
      if (at <= n) p.repeat && p.repeat !== 'daily' ? at.setTime(new Date(this.next({ remind_at: at, repeat: p.repeat }))) : at.setDate(at.getDate() + 1);
      if (await attempt(() => Store.save('reminders', { title: p.title, remind_at: at.toISOString(), repeat: p.repeat || 'none', done: false }))) toast(`I’ll remind you ${this.when({ remind_at: at }).replace(/^To/, 'to')}`);
      App.render(); $('remText')?.focus();
    };
  },
  create() {
    const n = new Date(Date.now() + 36e5);
    openForm({
      title: 'New reminder', save: 'Add reminder', body: `<label>Remind me to<input name="title" id="mTitle" maxlength="200" required></label><div class="two"><label>Date<input type="date" name="d" id="mDate" required value="${ymd(n)}"></label><label>Time<input type="time" name="t" id="mTime" required value="${Planner.time(n.getHours() * 60 + n.getMinutes())}"></label></div><label>Repeat<select name="repeat" id="mRep">${options(REPEATS, 'none')}</select></label>`,
      onSave: async v => { if (!v.title.trim()) return 'Say what to remind you about.'; const at = toDate(v.d); at.setHours(...v.t.split(':')); await Store.save('reminders', { title: v.title.trim(), remind_at: at.toISOString(), repeat: v.repeat, done: false }); }
    });
  },
  async allow() { let p; try { p = await Notification.requestPermission(); } catch { /* blocked */ } toast(p === 'granted' ? 'Browser notifications are on' : 'Your browser blocked notifications. You’ll still see alerts here.'); App.render(); }
};
setInterval(() => Reminders.check(), 10000);
