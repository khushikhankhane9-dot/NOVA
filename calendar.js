// Calendar: month, week and day views. Shows events and dated tasks; drag either to another day.

const KINDS = { Class: '#38BDF8', Exam: '#F87171', Assignment: '#FBBF24', Study: '#A5B4FC', Personal: '#4ADE80' };
const kindColor = k => KINDS[k] || '#94A3B8';

const Calendar = {
  view: local.get('khushi-cal-view') || 'month',
  sel: ymd(),

  // Everything on one day, in time order. Items without a time come first.
  items(day) {
    return [
      ...DB.events.filter(e => e.event_date === day).map(e => ({ type: 'event', id: e.id, title: e.title, start: e.start_time, end: e.end_time, sub: e.kind, notes: e.notes, color: kindColor(e.kind) })),
      ...DB.tasks.filter(t => t.due_date === day).map(t => ({ type: 'task', id: t.id, title: t.title, start: t.due_time, sub: 'Task due', done: t.status === 'done' }))
    ].sort((a, b) => (a.start || '').localeCompare(b.start || ''));
  },

  chip: i => `<button data-fk="c${i.id}" class="chip ${i.type === 'task' ? 'tk' : ''} ${i.done ? 'dn' : ''}" style="--c:${i.color || ''}" draggable="true" data-drag="${i.type === 'task' ? 'tasks' : 'events'}" data-act="${i.type}-edit" data-id="${i.id}" title="${esc(i.title)}">${esc(i.title)}</button>`,

  agenda(items) {
    return items.map(i => `<button class="ag ${i.type === 'task' ? 'tk' : ''}" data-drag="${i.type === 'task' ? 'tasks' : 'events'}" style="--c:${i.color || ''}" data-act="${i.type}-edit" data-id="${i.id}"><span>${esc(i.title)}
      <small>${i.start ? fmtTime(i.start) + (i.end ? ` to ${fmtTime(i.end)}` : '') : 'Any time'} · ${esc(i.done ? 'Task completed' : i.sub)}</small>${i.notes ? `<small>${esc(i.notes)}</small>` : ''}</span></button>`).join('')
      || '<p class="empty">Nothing planned.</p>';
  },

  monday(s) { return addDays(s, -((toDate(s).getDay() + 6) % 7)); },

  cell(day, { chips, out = false }) {
    const items = this.items(day), shown = items.slice(0, chips);
    return `<div class="day ${out ? 'out' : ''} ${day === ymd() ? 'istoday' : ''} ${day === this.sel ? 'sel' : ''}" data-act="cal-pick" data-day="${day}" data-dropday="${day}">
      <button class="num" data-act="cal-pick" data-day="${day}" aria-label="${fmtDay(day)}, ${items.length} item${items.length === 1 ? '' : 's'}">${toDate(day).getDate()}</button>
      ${shown.map(this.chip).join('')}${items.length > chips ? `<span class="note">+${items.length - chips} more</span>` : ''}</div>`;
  },

  render() {
    const { view, sel } = this, d = toDate(sel);
    let title, main;
    if (view === 'month') {
      title = fmtDay(sel, { month: 'long', year: 'numeric' });
      const first = this.monday(ymd(new Date(d.getFullYear(), d.getMonth(), 1)));
      const last = ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0));
      let cells = '';
      for (let day = first, n = 0; day <= last || n % 7; day = addDays(day, 1), n++) cells += this.cell(day, { chips: 3, out: toDate(day).getMonth() !== d.getMonth() });
      main = `<div class="month">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(x => `<div class="dow">${x}</div>`).join('')}${cells}</div>`;
    } else if (view === 'week') {
      const m = this.monday(sel), o = { day: 'numeric', month: 'short' };
      title = `${fmtDay(m, o)} to ${fmtDay(addDays(m, 6), o)}`;
      main = `<div class="week">${[0, 1, 2, 3, 4, 5, 6].map(i => `<div><p class="note" style="padding:0 0 6px 4px">${fmtDay(addDays(m, i), { weekday: 'short' })}</p>${this.cell(addDays(m, i), { chips: 99 })}</div>`).join('')}</div>`;
    } else title = fmtDay(sel);

    const side = `<section class="panel"><div class="row between"><h2>${view === 'day' ? 'Schedule' : fmtDay(sel, { weekday: 'long', day: 'numeric', month: 'short' })}</h2>
      <button data-act="event-new" data-day="${sel}">${icon('plus')}Add event</button></div>${this.agenda(this.items(sel))}</section>`;
    $('view').innerHTML = `<div class="head"><h1>${title}</h1><div class="row">
      <button class="icon" data-act="cal-step" data-n="-1" aria-label="Previous ${view}">${icon('left')}</button>
      <button data-act="cal-today">Today</button>
      <button class="icon" data-act="cal-step" data-n="1" aria-label="Next ${view}">${icon('right')}</button>
      <div class="seg">${['month', 'week', 'day'].map(v => `<button data-act="cal-view" data-v="${v}" aria-pressed="${view === v}">${v[0].toUpperCase() + v.slice(1)}</button>`).join('')}</div>
      </div></div>${view === 'day' ? side : `<div class="cal">${main}${side}</div>`}`;
  },

  step(n) {
    if (this.view === 'month') {                     // keep the same date where the month has it, e.g. 31 Jan to 28 Feb
      const d = toDate(this.sel), end = new Date(d.getFullYear(), d.getMonth() + n + 1, 0);
      this.sel = ymd(new Date(end.getFullYear(), end.getMonth(), Math.min(d.getDate(), end.getDate())));
    } else this.sel = addDays(this.sel, n * (this.view === 'week' ? 7 : 1));
    this.render(); Fx.slide(n);
  },

  async moveTo(table, id, day) {
    const row = DB[table].find(r => r.id === id), key = table === 'tasks' ? 'due_date' : 'event_date';
    if (!row || row[key] === day) return;
    if (await attempt(() => Store.save(table, { ...row, [key]: day })))
      toast(`Moved to ${fmtDay(day, { day: 'numeric', month: 'short' })}`, 'Undo', async () => { await attempt(() => Store.save(table, row)); App.render(); });
    App.render();
  },

  edit(id, day) {
    const old = id && DB.events.find(e => e.id === id);
    if (id && !old) return;
    const e = old || { title: '', kind: 'Class', event_date: day || ymd(), start_time: '', end_time: '', notes: '' };
    openForm({
      title: old ? 'Edit event' : 'New event', save: old ? 'Save' : 'Add event',
      body: `<label>Event<input name="title" id="eTitle" maxlength="200" required value="${esc(e.title)}"></label>
        <div class="two"><label>Date<input type="date" name="event_date" id="eDate" required value="${esc(e.event_date)}"></label>
        <label>Type<select name="kind" id="eKind">${options(Object.keys(KINDS), e.kind)}</select></label>
        <label>Starts<input type="time" name="start_time" id="eStart" value="${esc((e.start_time || '').slice(0, 5))}"></label>
        <label>Ends<input type="time" name="end_time" id="eEnd" value="${esc((e.end_time || '').slice(0, 5))}"></label></div>
        <label>Notes<textarea name="notes" id="eNotes" maxlength="5000">${esc(e.notes)}</textarea></label>`,
      onDelete: old && (() => removeWithUndo('events', id, 'Event')),
      onSave: async v => {
        if (!v.title.trim()) return 'Give the event a name.';
        if (v.end_time && !v.start_time) return 'Add a start time as well.';
        if (v.end_time && v.end_time <= v.start_time) return 'The end time must be after the start time.';
        await Store.save('events', { ...e, ...v, title: v.title.trim(), start_time: v.start_time || null, end_time: v.end_time || null });
      }
    });
  }
};
