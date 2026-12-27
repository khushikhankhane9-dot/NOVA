// Goals that count themselves, and letters to your future self. Shown with habits on one page.

const PERIODS = ['Weekly', 'Monthly', 'Yearly'];
const METRICS = [['minutes', 'Study minutes'], ['sessions', 'Study sessions'], ['tasks', 'Tasks completed'], ['manual', 'I’ll count it myself']];
const Goals = {
  start(p) { const t = ymd(); return p === 'Weekly' ? Calendar.monday(t) : p === 'Monthly' ? t.slice(0, 8) + '01' : t.slice(0, 5) + '01-01'; },
  count(g) {
    const s = this.start(g.period), ses = DB.study_sessions.filter(x => ymd(new Date(x.ended_at)) >= s);
    return { minutes: () => ses.reduce((n, x) => n + x.minutes, 0), sessions: () => ses.length, tasks: () => DB.tasks.filter(t => t.completed_at && ymd(new Date(t.completed_at)) >= s).length, manual: () => g.log[s] || 0 }[g.metric]();
  },
  async bump(id, by) { const g = DB.goals.find(x => x.id === id), s = this.start(g.period); await attempt(() => Store.save('goals', { ...g, log: { ...g.log, [s]: Math.max(0, (g.log[s] || 0) + by) } })); App.render(); },
  html() {
    return `<div class="gcards">${DB.goals.map(g => { const n = this.count(g), pct = Math.min(100, n / g.target * 100); return `<section class="panel"><div class="row between"><span class="dim">${g.period} goal</span><button class="icon" data-act="goal-del" data-id="${g.id}" aria-label="Delete ${esc(g.title)}">${icon('trash')}</button></div><h2>${esc(g.title)}</h2>
      <p class="fig">${n} <span>of ${g.target}${g.metric === 'minutes' ? ' min' : ''}</span></p><div class="bar"><i style="width:${pct}%"></i></div>${pct >= 100 ? '<p class="win">Goal reached</p>' : ''}
      ${g.metric === 'manual' ? `<div class="row" style="margin-top:12px"><button data-act="goal-bump" data-id="${g.id}" data-n="-1" aria-label="Take one off">−1</button><button data-act="goal-bump" data-id="${g.id}" data-n="1">+1</button></div>` : ''}</section>`; }).join('') || '<div class="panel empty">No goals yet.</div>'}</div>`;
  },
  create() {
    openForm({
      title: 'New goal', save: 'Add goal', body: `<label>Goal<input name="title" id="gTitle" maxlength="200" required placeholder="Study 10 hours a week"></label><div class="two"><label>Repeats<select name="period" id="gPer">${options(PERIODS, 'Weekly')}</select></label><label>Target<input type="number" name="target" id="gTar" min="1" max="1000000" required value="600"></label></div><label>What to count<select name="metric" id="gMet">${options(METRICS, 'minutes')}</select></label>`,
      onSave: async v => { if (!v.title.trim()) return 'Give the goal a name.'; await Store.save('goals', { title: v.title.trim(), period: v.period, metric: v.metric, target: Math.round(+v.target), log: {} }); }
    });
  },

  letters() {
    const t = ymd();
    return `<div class="row between gap"><h2>Letters to future me</h2><button data-act="letter-new">${icon('plus')}Write a letter</button></div><div class="letters">${[...DB.letters].sort((a, b) => a.open_on.localeCompare(b.open_on)).map(l => { const n = daysFromToday(l.open_on); return `<div class="letter ${l.open_on <= t ? 'ready' : ''}">
      <svg viewBox="0 0 200 120" aria-hidden="true"><rect x="1" y="1" width="198" height="118" rx="8" fill="#F4E6CB"/><path d="M1 118L78 58M199 118L122 58" stroke="#D3BE97" stroke-width="2"/><path d="M4 4L100 74L196 4Z" fill="#E9D5AE" stroke="#D3BE97" stroke-width="2"/><circle cx="100" cy="70" r="15" fill="#B3261E"/><path d="M100 62l2.400 5.500 5.600 2.500-5.600 2.500L100 78l-2.400-5.500-5.600-2.500 5.600-2.500z" fill="#F7C9BE"/></svg>
      <b>${esc(l.title)}</b><span class="note">${l.open_on <= t ? 'Ready to open' : `Sealed until ${fmtDay(l.open_on, { day: 'numeric', month: 'short', year: 'numeric' })}, ${n} day${n === 1 ? '' : 's'}`}</span>
      <div class="row">${l.open_on <= t ? `<button class="primary" data-act="letter-open" data-id="${l.id}">Open</button>` : ''}<button class="link" data-act="letter-del" data-id="${l.id}">Delete</button></div></div>`; }).join('') || '<p class="empty">Write something now, and choose when you get to read it.</p>'}</div>`;
  },
  write() {
    openForm({
      title: 'Letter to future me', save: 'Seal it', body: `<label>For<input name="title" id="lTitle" maxlength="120" required placeholder="Me, after the semester"></label><label>Your letter<textarea name="body" id="lBody" maxlength="20000" required style="min-height:200px"></textarea></label><label>Open on<input type="date" name="open_on" id="lDate" required min="${addDays(ymd(), 1)}" value="${addDays(ymd(), 30)}"></label>`,
      onSave: async v => { if (!v.title.trim() || !v.body.trim()) return 'Write a title and your letter.'; if (v.open_on <= ymd()) return 'Choose a day in the future.'; await Store.save('letters', { title: v.title.trim(), body: v.body, open_on: v.open_on }); toast('Sealed. See you then.'); }
    });
  },
  read(id) {
    const l = DB.letters.find(x => x.id === id);
    if (l && l.open_on <= ymd()) openForm({ title: l.title, save: 'Close', body: `<p class="note">Written ${fmtDay(ymd(new Date(l.created_at || Date.now())), { day: 'numeric', month: 'long', year: 'numeric' })}</p><div style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(l.body)}</div>`, onSave: async () => {} });
  }
};
