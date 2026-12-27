// Dashboard: built entirely from tasks, events and study sessions, so it is always up to date.

const Dashboard = {
  // Timed items placed along the day. Overlapping ones drop to the next lane.
  timeline(items) {
    const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
    const timed = items.filter(i => i.start && i.type === 'event').map(i => ({ ...i, a: mins(i.start), b: i.end ? mins(i.end) : mins(i.start) + 45 }));
    const h0 = Math.min(8, ...timed.map(i => Math.floor(i.a / 60))), h1 = Math.min(24, Math.max(22, ...timed.map(i => Math.ceil(i.b / 60))));
    const span = (h1 - h0) * 60, x = m => (Math.min(m, h1 * 60) - h0 * 60) / span * 100, lanes = [];
    const blocks = timed.map(i => {
      const end = Math.max(i.b, i.a + span * .085);    // room for a readable label
      let l = lanes.findIndex(e => e <= i.a);
      if (l < 0) l = lanes.length;
      lanes[l] = end;
      return `<button class="block" style="--c:${i.color};left:${x(i.a)}%;width:calc(${x(end) - x(i.a)}% - 3px);top:${14 + l * 120}px" data-act="event-edit" data-id="${i.id}" title="${esc(i.title)}"><span>${esc(i.title)}</span><span class="t">${fmtTime(i.start)}</span></button>`;
    }).join('');
    const hours = [];
    for (let h = h0; h <= h1; h += 2) hours.push(`<span style="left:${(h - h0) / (h1 - h0) * 100}%">${fmtTime(`${h % 24}:00`)}</span>`);
    const n = new Date(), now = n.getHours() * 60 + n.getMinutes();
    return `<div class="line"><div class="hours">${hours.join('')}</div><div class="track" style="--n:${h1 - h0};height:${Math.max(150, lanes.length * 120 + 20)}px">${blocks || '<p class="empty" style="padding:50px 16px">No timed events today.</p>'}
      ${now >= h0 * 60 && now <= h1 * 60 ? `<i class="now" style="left:${x(now)}%" title="Now"></i>` : ''}</div></div>`;
  },

  render() {
    const today = ymd(), h = new Date().getHours(), items = Calendar.items(today);
    const open = DB.tasks.filter(t => t.status !== 'done').sort(Tasks.sort);
    const focus = open.filter(t => t.due_date && t.due_date <= today);
    const priorities = (focus.length ? focus : open).slice(0, 6);
    const soon = [
      ...open.filter(t => t.due_date > today && daysFromToday(t.due_date) <= 14).map(t => ({ act: 'task-edit', id: t.id, title: t.title, day: t.due_date, sub: 'Task', color: '#94A3B8' })),
      ...DB.events.filter(e => ['Exam', 'Assignment'].includes(e.kind) && e.event_date > today && daysFromToday(e.event_date) <= 14).map(e => ({ act: 'event-edit', id: e.id, title: e.title, day: e.event_date, sub: e.kind, color: kindColor(e.kind) }))
    ].sort((a, b) => a.day.localeCompare(b.day)).slice(0, 6);
    const done = Study.minutesOn(today), goal = DB.profile.daily_goal_minutes, pct = Math.min(100, done / goal * 100);
    const week = [6, 5, 4, 3, 2, 1, 0].map(n => { const d = addDays(today, -n); return [d, Study.minutesOn(d)]; });
    const max = Math.max(1, ...week.map(w => w[1])), total = week.reduce((n, w) => n + w[1], 0);
    const finished = DB.tasks.filter(t => t.completed_at && ymd(new Date(t.completed_at)) >= week[0][0]).length;

    const exam = DB.events.filter(e => e.kind === 'Exam' && e.event_date >= today).sort((a, b) => a.event_date.localeCompare(b.event_date))[0], left = exam && daysFromToday(exam.event_date);
    const road = DB.roadmaps.find(r => Roadmap.next(r)), topic = road && Roadmap.next(road);
    $('view').innerHTML = `
      <section class="scene"><div id="scene"></div><div class="scene-t"><h1>Good ${h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'}, ${esc(DB.profile.name)}</h1>
        <p>${pct >= 100 ? 'Your tree is in full bloom today.' : pct ? `Your tree is ${Math.round(pct)}% grown. Study to help it bloom.` : 'Your tree is waiting. Study to help it grow.'}</p>
        <form class="quick" id="quick"><input id="quickText" maxlength="200" placeholder="Try: DBMS viva tomorrow 5pm" aria-label="Add a task"><button class="primary">Add</button></form></div></section>
      ${exam && left <= 30 ? `<section class="exam"><b>${left === 0 ? 'Today' : left}</b><span class="grow">${left === 0 ? '' : `day${left === 1 ? '' : 's'} to `}<strong>${esc(exam.title)}</strong></span>${left ? `<button data-act="plan-exam" data-id="${exam.id}">Plan my revision</button>` : ''}</section>` : ''}
      <section class="panel today"><div class="row between"><h2>Today’s schedule</h2><div class="row"><button class="primary" data-act="plan-day">Plan my day</button><button data-act="event-new" data-day="${today}">${icon('plus')}Add event</button></div></div>
        ${this.timeline(items)}<div class="agenda">${Calendar.agenda(items.filter(i => i.type === 'event'))}</div></section>
      <div class="grid">
        <section class="panel"><div class="row between"><h2>${focus.length || !open.length ? 'Today’s priorities' : 'Next up'}</h2><a href="#tasks" style="color:var(--accent-ink)">All tasks</a></div>
          <div class="tasks">${priorities.map(t => Tasks.row(t)).join('') || '<p class="empty">All clear. Add a task above.</p>'}</div>
          ${focus.length > 6 ? `<p class="note">and ${focus.length - 6} more due</p>` : ''}</section>
        <section class="panel"><div class="row"><h2>Study goal</h2></div><div class="ring">
          <svg viewBox="0 0 120 120" role="img" aria-label="${Math.round(pct)}% of today’s goal"><circle cx="60" cy="60" r="50" fill="none" stroke="var(--lift)" stroke-width="13"/>
            ${pct ? `<circle cx="60" cy="60" r="50" fill="none" stroke="var(--accent)" stroke-width="13" stroke-linecap="round" pathLength="100" stroke-dasharray="${pct} 100" transform="rotate(-90 60 60)"/>` : ''}
            <text x="60" y="67" text-anchor="middle" fill="var(--ink)" font-size="22" font-weight="700">${Math.round(pct)}%</text></svg>
          <div><b>${fmtMins(done)}</b><p class="dim" style="margin-bottom:12px">of ${fmtMins(goal)} today</p><button class="primary" data-act="go-study">${Study.active() ? 'Open timer' : 'Start studying'}</button></div></div></section>
        <section class="panel"><div class="row between"><h2>Study time this week</h2><span class="dim">${fmtMins(total)}, ${finished} task${finished === 1 ? '' : 's'} done</span></div>
          <div class="bars">${week.map(([d, m]) => `<div class="${d === today ? 'on' : ''}"><span>${m || ''}</span><i style="height:${m / max * 72}%"></i>${fmtDay(d, { weekday: 'short' })}</div>`).join('')}</div><p class="note" style="margin-top:8px">Minutes per day</p></section>
        <section class="panel"><div class="row"><h2>Coming up</h2></div>${soon.map(s => `<button class="ag" style="--c:${s.color}" data-act="${s.act}" data-id="${s.id}"><span>${esc(s.title)}<small>${whenText(s.day)} · ${esc(s.sub)}</small></span></button>`).join('') || '<p class="empty">No deadlines in the next two weeks.</p>'}</section>
        ${Cards.total() ? `<section class="panel"><div class="row"><h2>Flashcards</h2></div><p class="fig">${Cards.total()} <span>due today</span></p><a class="btn" href="#cards">Review now</a></section>` : ''}
        ${DB.goals.length ? `<section class="panel"><div class="row between"><h2>Goals</h2><a href="#habits" style="color:var(--accent-ink)">All goals</a></div>${DB.goals.slice(0, 3).map(g => { const n = Goals.count(g); return `<div class="sub"><div class="row between"><span>${esc(g.title)}</span><span class="dim">${n} of ${g.target}</span></div><div class="bar"><i style="width:${Math.min(100, n / g.target * 100)}%"></i></div></div>`; }).join('')}</section>` : ''}
        <section class="panel"><div class="row between"><h2>Habits today</h2><a href="#habits" style="color:var(--accent-ink)">All habits</a></div>${DB.habits.map(h => `<label class="hday"><input type="checkbox" data-habit="${h.id}" ${h.days.includes(today) ? 'checked' : ''}><span class="grow">${esc(h.name)}</span><span class="dim">${Habits.streak(h) ? `${Habits.streak(h)}-day streak` : ''}</span></label>`).join('') || '<p class="empty">Add a habit to track it here.</p>'}</section>
        <section class="panel"><div class="row between"><h2>Next on your roadmap</h2><a href="#roadmap" style="color:var(--accent-ink)">Open</a></div>${topic ? `<p style="font-size:22px;font-weight:700">${esc(topic.title)}</p><p class="dim">${esc(road.title)}, ${Roadmap.pct(road)}% done</p><div class="bar" style="margin:10px 0 16px"><i style="width:${Roadmap.pct(road)}%"></i></div><button data-act="road-next" data-id="${road.id}">Study this</button>` : '<p class="empty">Start a roadmap to see your next topic.</p>'}</section>
      </div>`;
    Scene.draw();
    $('quick').onsubmit = async e => { e.preventDefault(); const v = $('quickText').value; await Tasks.quickAdd(v); $('quickText')?.focus(); };
  }
};
