// My Tasks: list and Kanban board, search, filters, subtasks.

const CATEGORIES = ['College', 'Personal', 'Projects', 'Coding', 'Work', 'Other'];
const PRIORITIES = ['High', 'Medium', 'Low'];
const TASK_REPEATS = [['none', 'Does not repeat'], ['daily', 'Every day'], ['weekdays', 'Monday to Friday'], ['weekly', 'Every week'], ['monthly', 'Every month']];
const STATUSES = [['todo', 'To do'], ['doing', 'In progress'], ['done', 'Completed']];

const Tasks = {
  mode: local.get('khushi-task-view') || 'list',
  f: { q: '', category: '', priority: '', status: 'open' },

  // Soonest date first, then time, then priority. Undated tasks go last.
  sort: (a, b) => (a.due_date || '9999').localeCompare(b.due_date || '9999')
    || (a.due_time || '99').localeCompare(b.due_time || '99')
    || PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority),

  render() {
    const f = this.f;
    $('view').innerHTML = `
      <div class="head"><h1>My tasks</h1><div class="row">
        <div class="seg">${[['list', 'List'], ['board', 'Board']].map(([v, l]) => `<button data-act="task-mode" data-v="${v}" aria-pressed="${this.mode === v}">${l}</button>`).join('')}</div>
        <button class="primary" data-act="task-new">${icon('plus')}Add task</button></div></div>
      <div class="filters">
        <input id="taskSearch" type="search" placeholder="Search tasks" aria-label="Search tasks" value="${esc(f.q)}">
        <select id="taskCat" aria-label="Category">${options([['', 'All categories'], ...CATEGORIES], f.category)}</select>
        <select id="taskPri" aria-label="Priority">${options([['', 'All priorities'], ...PRIORITIES], f.priority)}</select>
        <select id="taskStat" aria-label="Status"${this.mode === 'board' ? ' disabled' : ''}>${options([['open', 'Open'], ['done', 'Completed'], ['', 'All']], this.mode === 'board' ? '' : f.status)}</select>
      </div><div id="taskBody"></div>`;
    $('taskSearch').oninput = e => { f.q = e.target.value; this.body(); };
    $('taskCat').onchange = e => { f.category = e.target.value; this.body(); };
    $('taskPri').onchange = e => { f.priority = e.target.value; this.body(); };
    $('taskStat').onchange = e => { f.status = e.target.value; this.body(); };
    this.body();
  },

  matches() {
    const { q, category, priority } = this.f, needle = q.trim().toLowerCase();
    return DB.tasks.filter(t => (!category || t.category === category) && (!priority || t.priority === priority)
      && (!needle || `${t.title} ${t.description}`.toLowerCase().includes(needle)));
  },

  body() {
    const rows = this.matches();
    if (this.mode === 'board') {
      $('taskBody').innerHTML = `<div class="board">${STATUSES.map(([s, l]) => {
        const list = this.order(rows.filter(t => t.status === s), s === 'done');
        return `<section class="col" data-drop="${s}"><h2>${l} <span class="dim">${list.length}</span></h2>${list.map(t => `
          <article data-fk="${t.id}" class="card" draggable="true" data-drag="tasks" data-id="${t.id}">
            <button class="open" data-act="task-edit" data-id="${t.id}"><b>${esc(t.title)}</b>${this.meta(t)}</button>
            <select data-move="${t.id}" aria-label="Move ${esc(t.title)}">${options(STATUSES, s)}</select></article>`).join('')}</section>`;
      }).join('')}</div>`;
      return;
    }
    const s = this.f.status;
    const list = this.order(rows.filter(t => !s || (s === 'done') === (t.status === 'done')), s === 'done');
    $('taskBody').innerHTML = list.length ? `<div class="panel tasks">${list.map(t => this.row(t)).join('')}</div>`
      : `<div class="panel empty">${DB.tasks.length ? 'No tasks match these filters.' : 'No tasks yet. Add your first one.'}</div>`;
  },

  order(list, newestDone) {
    return newestDone ? list.sort((a, b) => (b.completed_at || '').localeCompare(a.completed_at || '')) : list.sort(this.sort);
  },

  meta(t) {
    const done = t.status === 'done', late = !done && t.due_date && daysFromToday(t.due_date) < 0;
    const subs = t.subtasks || [];
    return `<span class="meta">${done && t.completed_at ? `<span>Completed ${fmtDay(ymd(new Date(t.completed_at)), { day: 'numeric', month: 'short' })}</span>`
      : t.due_date ? `<span class="${late ? 'late' : ''}">${whenText(t.due_date)}${t.due_time ? `, ${fmtTime(t.due_time)}` : ''}</span>` : ''}
      <span>${esc(DB.projects.find(p => p.id === t.project_id)?.title || t.category)}</span>${done ? '' : `<span class="${esc(t.priority)}">${esc(t.priority)} priority</span>`}
      ${!done && this.repeats(t) ? `<span>${TASK_REPEATS.find(r => r[0] === t.repeat)?.[1] || ''}</span>` : ''}${subs.length ? `<span>${subs.filter(x => x.done).length} of ${subs.length} steps</span>` : ''}</span>`;
  },

  row(t) {
    const done = t.status === 'done';
    return `<div data-fk="${t.id}" class="task ${done ? 'isdone' : ''}"><label class="check"><input type="checkbox" data-done="${t.id}" ${done ? 'checked' : ''} aria-label="Mark ${esc(t.title)} ${done ? 'not done' : 'done'}"></label>
      <button class="open" data-act="task-edit" data-id="${t.id}"><b>${esc(t.title)}</b>${this.meta(t)}</button></div>`;
  },

  async setStatus(id, status, away) {
    const t = DB.tasks.find(x => x.id === id);
    if (!t || t.status === status) return;
    if (status === 'done' && this.repeats(t)) { await Promise.all([this.finish(t), away]); return App.render(); }
    // Saving starts at once; only the redraw waits for the row to slide away.
    await Promise.all([attempt(() => Store.save('tasks', { ...t, status, completed_at: status === 'done' ? new Date().toISOString() : null })), away]);
    App.render();
  },

  repeats: t => !!t.due_date && !!t.repeat && t.repeat !== 'none',
  // A repeating task leaves a finished copy in the history and moves on to its next date.
  async finish(t) {
    const copy = { ...t, id: crypto.randomUUID(), repeat: 'none', status: 'done', completed_at: new Date().toISOString() };
    const next = { ...t, status: 'todo', completed_at: null, due_date: Planner.next(t.due_date, t.repeat), subtasks: (t.subtasks || []).map(s => ({ ...s, done: false })) };
    if (!await attempt(async () => { await Store.save('tasks', next); await Store.save('tasks', copy); })) return false;
    toast(`Done! Next: ${whenText(next.due_date)}`, 'Undo', async () => { await attempt(async () => { await Store.save('tasks', t); await Store.remove('tasks', copy.id); }); App.render(); });
    return true;
  },

  async quickAdd(title) {
    if (!title.trim()) return;
    const p = Planner.parse(title.trim().slice(0, 200));
    if (await attempt(() => Store.save('tasks', this.blank(p)))) toast(`Added for ${whenText(p.due_date).replace(/^To/, 'to')}${p.due_time ? `, ${fmtTime(p.due_time)}` : ''}${p.repeat ? `, ${TASK_REPEATS.find(r => r[0] === p.repeat)[1].toLowerCase()}` : ''}`);
    App.render();
  },

  blank: o => ({ title: '', description: '', category: 'College', priority: 'Medium', status: 'todo', due_date: null, due_time: null, subtasks: [], completed_at: null, project_id: null, ...o }),

  edit(id, preset = {}) {
    const old = id && DB.tasks.find(t => t.id === id);
    if (id && !old) return;
    const t = old || this.blank(preset);
    const subs = (t.subtasks || []).map(s => ({ ...s }));
    openForm({
      title: old ? 'Edit task' : 'New task', save: old ? 'Save' : 'Add task',
      body: `<label>Task<input name="title" id="fTitle" maxlength="200" required value="${esc(t.title)}"></label>
        <div class="two"><label>Due date<input type="date" name="due_date" id="fDate" value="${esc(t.due_date || '')}"></label>
        <label>Time (optional)<input type="time" name="due_time" id="fTime" value="${esc((t.due_time || '').slice(0, 5))}"></label>
        <label>Category<select name="category" id="fCat">${options(CATEGORIES, t.category)}</select></label>
        <label>Priority<select name="priority" id="fPri">${options(PRIORITIES, t.priority)}</select></label></div>
        <div class="two"><label>Status<select name="status" id="fStat">${options(STATUSES, t.status)}</select></label>
        <label>Repeat<select name="repeat" id="fRep">${options(TASK_REPEATS, t.repeat || 'none')}</select></label></div>
        ${DB.projects.length ? `<label>Project<select name="project_id" id="fProj">${options([['', 'None'], ...DB.projects.map(p => [p.id, p.title])], t.project_id || '')}</select></label>` : ''}
        <div><p class="note" style="margin-bottom:6px">Steps</p><div id="subList"></div>
        <div class="row" style="flex-wrap:nowrap"><input id="subNew" maxlength="200" placeholder="Add a step" aria-label="Add a step"><button type="button" id="subAdd">Add</button></div></div>
        <label>Details<textarea name="description" id="fDesc" maxlength="5000">${esc(t.description)}</textarea></label>`,
      onDelete: old && (() => removeWithUndo('tasks', id, 'Task')),
      onSave: async v => {
        if (!v.title.trim()) return 'Give the task a name.';
        if (v.due_time && !v.due_date) return 'Choose a date to go with that time.';
        if (v.repeat !== 'none' && !v.due_date) return 'Choose a due date, so Nova knows when to repeat it.';
        addSub();
        const finishing = v.status === 'done' && t.status !== 'done' && v.repeat !== 'none';
        const saved = await Store.save('tasks', {
          ...t, title: v.title.trim(), description: v.description, category: v.category, priority: v.priority, status: v.status, project_id: v.project_id === undefined ? t.project_id ?? null : v.project_id || null,
          due_date: v.due_date || null, due_time: v.due_time || null, subtasks: subs,
          ...(v.repeat !== 'none' || t.repeat ? { repeat: v.repeat } : {}), ...(finishing ? { status: 'todo' } : {}),
          completed_at: v.status === 'done' && !finishing ? t.completed_at || new Date().toISOString() : null
        });
        if (finishing) await this.finish(saved);
      }
    });
    const draw = () => {
      $('subList').innerHTML = subs.map((s, i) => `<div class="st"><input type="checkbox" data-i="${i}" ${s.done ? 'checked' : ''} aria-label="${esc(s.text)}"><span class="grow">${esc(s.text)}</span><button type="button" class="icon" data-x="${i}" aria-label="Remove ${esc(s.text)}">${icon('x')}</button></div>`).join('');
    };
    const addSub = () => { const v = $('subNew').value.trim(); if (v) { subs.push({ text: v, done: false }); $('subNew').value = ''; draw(); } };
    $('subAdd').onclick = addSub;
    $('subNew').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); addSub(); } };
    $('subList').onchange = e => { subs[e.target.dataset.i].done = e.target.checked; };
    $('subList').onclick = e => { const b = e.target.closest('[data-x]'); if (b) { subs.splice(+b.dataset.x, 1); draw(); } };
    draw();
  }
};
