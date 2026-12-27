// Habits: tick each day, keep the streak going.

const Habits = {
  streak(h) { const s = new Set(h.days); let d = ymd(), n = 0; if (!s.has(d)) d = addDays(d, -1); while (s.has(d)) { n++; d = addDays(d, -1); } return n; },
  async tick(id, day) {
    const h = DB.habits.find(x => x.id === id);
    if (!h || day > ymd()) return;
    await attempt(() => Store.save('habits', { ...h, days: h.days.includes(day) ? h.days.filter(d => d !== day) : [...h.days, day].sort() }));
    App.render();
  },
  render() {
    const week = [6, 5, 4, 3, 2, 1, 0].map(n => addDays(ymd(), -n));
    $('view').innerHTML = `<div class="head"><h1>Goals and habits</h1><button class="primary" data-act="goal-new">${icon('plus')}New goal</button></div>${Goals.html()}
      <div class="row between gap"><h2>Habits</h2><form class="quick" id="habitForm"><input id="habitNew" maxlength="80" placeholder="Add a habit" aria-label="Add a habit"><button class="primary">Add</button></form></div>
      ${DB.habits.length ? `<section class="panel habits">${DB.habits.map(h => { const s = this.streak(h); return `<div class="hb"><div class="hb-t"><b>${esc(h.name)}</b><span class="note">${s ? `${s}-day streak` : 'Start today'}</span></div>
        <div class="hb-d">${week.map(d => `<button data-act="habit-tick" data-id="${h.id}" data-day="${d}" aria-pressed="${h.days.includes(d)}" aria-label="${esc(h.name)}, ${fmtDay(d)}">${fmtDay(d, { weekday: 'narrow' })}<b>${toDate(d).getDate()}</b></button>`).join('')}</div>
        <button class="icon" data-act="habit-del" data-id="${h.id}" aria-label="Delete ${esc(h.name)}">${icon('trash')}</button></div>`; }).join('')}</section>` : '<div class="panel empty">No habits yet. Start with one small thing you can do daily.</div>'}${Goals.letters()}`;
    $('habitForm').onsubmit = async e => { e.preventDefault(); const name = $('habitNew').value.trim(); if (name && await attempt(() => Store.save('habits', { name, days: [] }))) { App.render(); $('habitNew')?.focus(); } };
  }
};
