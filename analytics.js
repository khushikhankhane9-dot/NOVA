// Analytics, worked out from what you did, and the weekly story.

const Analytics = {
  day: s => ymd(new Date(s.ended_at)),
  between: (a, b) => DB.study_sessions.filter(s => { const d = Analytics.day(s); return d >= a && d <= b; }),
  sum: l => l.reduce((n, s) => n + s.minutes, 0),
  done: (a, b) => DB.tasks.filter(t => { const d = t.completed_at && ymd(new Date(t.completed_at)); return d && d >= a && d <= b; }).length,
  streak() { const s = new Set(DB.study_sessions.map(this.day)); let d = ymd(), n = 0; if (!s.has(d)) d = addDays(d, -1); while (s.has(d)) { n++; d = addDays(d, -1); } return n; },
  hours() { const h = Array(12).fill(0); DB.study_sessions.forEach(s => { const d = new Date(new Date(s.ended_at) - s.minutes * 3e4); h[Math.floor(d.getHours() / 2)] += s.minutes; }); return h; },
  hourText: i => `${fmtTime(`${i * 2}:00`)} to ${fmtTime(`${(i * 2 + 2) % 24}:00`)}`,

  bars(rows, unit) {   // one series, so one colour; the value sits on top of each bar
    const max = Math.max(1, ...rows.map(r => r[1]));
    return `<div class="bars" style="grid-template-columns:repeat(${rows.length},minmax(0,1fr))">${rows.map(([l, v, full]) => `<div title="${esc(full || l)}: ${v} ${unit}"><span>${v || ''}</span><i style="height:${v / max * 72}%;background:var(--sky)"></i>${esc(l)}</div>`).join('')}</div>`;
  },
  render() {
    const t = ymd(), a = addDays(t, -6), week = this.sum(this.between(a, t)), last = this.sum(this.between(addDays(t, -13), addDays(t, -7))), diff = week - last, hrs = this.hours(), top = hrs.indexOf(Math.max(...hrs));
    const start = addDays(Calendar.monday(t), -7 * 17), by = {}; DB.study_sessions.forEach(s => by[this.day(s)] = (by[this.day(s)] || 0) + s.minutes);
    const lv = m => !m ? 0 : m < 30 ? 1 : m < 60 ? 2 : m < 120 ? 3 : 4;
    let cells = ''; for (let d = start; d <= t; d = addDays(d, 1)) cells += `<i class="h${lv(by[d])}" title="${fmtDay(d)}: ${fmtMins(by[d] || 0)}"></i>`;
    const weeks = [5, 4, 3, 2, 1, 0].map(n => { const m = addDays(Calendar.monday(t), -7 * n), e = addDays(m, 6); return [fmtDay(m, { day: 'numeric', month: 'short' }), this.done(m, e), `Week of ${fmtDay(m, { day: 'numeric', month: 'short' })}`, this.sum(this.between(m, e))]; });
    const sub = {}; this.between(addDays(t, -29), t).forEach(s => sub[s.subject] = (sub[s.subject] || 0) + s.minutes);
    const subs = Object.entries(sub).sort((x, y) => y[1] - x[1]).slice(0, 7), open = DB.tasks.filter(x => x.status !== 'done').length, n = DB.study_sessions.length, ses = this.between(a, t).length;
    $('view').innerHTML = `<div class="head"><h1>${n ? `You study most from ${this.hourText(top)}` : 'Analytics'}</h1><button class="primary" data-act="story">Play my week</button></div>
      <div class="stats"><div><b>${fmtMins(week)}</b><span>studied in 7 days${last ? `, ${diff === 0 ? 'same as' : fmtMins(Math.abs(diff)) + (diff > 0 ? ' more than' : ' less than')} the 7 before` : ''}</span></div><div><b>${this.streak()}</b><span>day study streak</span></div><div><b>${ses ? fmtMins(Math.round(week / ses)) : '0 min'}</b><span>average session</span></div><div><b>${this.done(a, t)}</b><span>tasks done in 7 days, ${open} open</span></div></div>
      <section class="panel" style="margin-bottom:18px"><div class="row between"><h2>Study minutes, last 18 weeks</h2><span class="note heatkey">Less <i class="h0"></i><i class="h1"></i><i class="h2"></i><i class="h3"></i><i class="h4"></i> More</span></div><div class="heat">${cells}</div></section>
      <div class="grid even"><section class="panel"><div class="row"><h2>When you study</h2></div>${this.bars(hrs.map((m, i) => [i % 2 ? '\u00a0' : fmtTime(`${i * 2}:00`).replace(' ', ''), m, this.hourText(i)]), 'minutes')}<p class="note" style="margin-top:8px">Total minutes, in 2-hour blocks</p></section>
      <section class="panel"><div class="row"><h2>Tasks completed each week</h2></div>${this.bars(weeks, 'tasks')}<p class="note" style="margin-top:8px">Weeks start on Monday</p></section>
      <section class="panel"><div class="row"><h2>Subjects, last 30 days</h2></div>${subs.map(([s, m]) => `<div class="sub"><div class="row between"><span>${esc(s)}</span><span class="dim">${fmtMins(m)}</span></div><div class="bar"><i style="width:${m / subs[0][1] * 100}%"></i></div></div>`).join('') || '<p class="empty">No sessions in the last 30 days.</p>'}</section>
      <section class="panel"><div class="row"><h2>Progress</h2></div>${[...DB.roadmaps.map(r => [r.title, Roadmap.pct(r), 'Roadmap']), ...DB.projects.map(p => [p.title, Projects.pct(p), 'Project']), ...DB.decks.map(d => [d.title, Cards.pct(d), 'Flashcards'])].slice(0, 7).map(([l, p, k]) => `<div class="sub"><div class="row between"><span>${esc(l)} <span class="note">${k}</span></span><span class="dim">${p}%</span></div><div class="bar"><i style="width:${p}%"></i></div></div>`).join('') || '<p class="empty">Nothing in progress yet.</p>'}</section></div>
      <details class="gap"><summary>Show the numbers as a table</summary><table><thead><tr><th>Week of</th><th>Study minutes</th><th>Tasks done</th></tr></thead><tbody>${weeks.map(w => `<tr><td>${w[0]}</td><td>${w[3]}</td><td>${w[1]}</td></tr>`).join('')}</tbody></table></details>`;
  }
};

// A full-screen recap of the last 7 days, one thought per screen.
const Story = {
  i: 0, slides: [],
  open() {
    const t = ymd(), a = addDays(t, -6), l = Analytics.between(a, t), min = Analytics.sum(l), last = Analytics.sum(Analytics.between(addDays(t, -13), addDays(t, -7)));
    const days = [6, 5, 4, 3, 2, 1, 0].map(n => { const d = addDays(t, -n); return [d, Study.minutesOn(d)]; }), best = [...days].sort((x, y) => y[1] - x[1])[0], sub = Object.entries(Study.week()).sort((x, y) => y[1] - x[1])[0];
    const o = { day: 'numeric', month: 'short' }, done = Analytics.done(a, t), hab = DB.habits.reduce((n, h) => n + h.days.filter(d => d >= a && d <= t).length, 0), exam = DB.events.filter(e => e.kind === 'Exam' && e.event_date > t).sort((x, y) => x.event_date.localeCompare(y.event_date))[0];
    this.slides = [
      [`${esc(DB.profile.name)}’s week`, `${fmtDay(a, o)} to ${fmtDay(t, o)}`],
      min ? [fmtMins(min), `of study across ${l.length} session${l.length === 1 ? '' : 's'}.${last ? (min >= last ? ` That’s ${fmtMins(min - last)} more than the week before.` : ` The week before was ${fmtMins(last)}.`) : ''}`] : ['A quiet week', 'No study sessions this time. One short one is enough to begin again.'],
      ...(min ? [[fmtDay(best[0], { weekday: 'long' }), `was your best day, with ${fmtMins(best[1])}.`, `<div class="sbars">${days.map(([d, m]) => `<div><i style="height:${m / best[1] * 100}%;opacity:${d === best[0] ? 1 : .45}"></i>${fmtDay(d, { weekday: 'narrow' })}</div>`).join('')}</div>`], [esc(sub[0]), `got the most of your time: ${fmtMins(sub[1])}.`]] : []),
      [`${done} task${done === 1 ? '' : 's'}`, `finished, and ${hab} habit tick${hab === 1 ? '' : 's'} along the way.`],
      exam ? ['Up next', `${esc(exam.title)}, in ${daysFromToday(exam.event_date)} day${daysFromToday(exam.event_date) === 1 ? '' : 's'}. You’ve got this.`] : ['Up next', 'A fresh week. Pick one thing that matters and start there.']
    ];
    this.i = 0; $('story').showModal(); this.draw();
  },
  go(n) { this.i += n; if (this.i >= this.slides.length) return $('story').close(); this.i = Math.max(0, this.i); this.draw(); },
  draw() {
    const [big, text, extra = ''] = this.slides[this.i], s = Theme.shades(Theme.now), c = [s.accent, s.bg, s.sky][this.i % 3], ink = Color.contrast(c, '#FFFFFF') >= 4.4 ? '#FFFFFF' : '#000000';
    Sound.bell(this.i + 3, .6);
    $('story').style.background = c; $('story').style.color = ink;
    $('story').innerHTML = `<div class="sdots">${this.slides.map((_, i) => `<i style="opacity:${i <= this.i ? 1 : .3}"></i>`).join('')}</div><button class="icon" data-act="story-close" aria-label="Close">${icon('x')}</button>
      <div class="sbody" aria-live="polite"><p class="sbig">${big}</p>${extra}<p class="stext">${text}</p></div><div class="row between"><button data-act="story-go" data-n="-1" ${this.i ? '' : 'disabled'}>Back</button><button data-act="story-go" data-n="1" id="sNext">${this.i === this.slides.length - 1 ? 'Finish' : 'Next'}</button></div>`;
    $('sNext').focus();
  }
};
