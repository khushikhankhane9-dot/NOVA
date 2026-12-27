// Work space: projects with milestones, linked tasks, notes and links.

const Projects = {
  sel: null,
  current() { return DB.projects.find(p => p.id === this.sel) || DB.projects[0]; },
  tasks: p => DB.tasks.filter(t => t.project_id === p.id),
  pct(p) { const l = [...this.tasks(p).map(t => t.status === 'done'), ...p.milestones.map(m => m.done)]; return l.length ? Math.round(l.filter(Boolean).length / l.length * 100) : 0; },
  async save(c) { const p = this.current(); await attempt(() => Store.save('projects', { ...p, ...c })); App.render(); },

  render() {
    const p = this.current();
    $('view').innerHTML = `<div class="head"><h1>Work space</h1><div class="row"><button data-act="proj-ai">Plan one with KIRA</button><button class="primary" data-act="proj-new">${icon('plus')}New project</button></div></div>
      ${p ? `<div class="pcards">${DB.projects.map(x => { const n = this.pct(x); return `<button data-act="proj-pick" data-id="${x.id}" aria-pressed="${x === p}"><b>${esc(x.title)}</b><span class="dim">${x.due_date ? whenText(x.due_date) : 'No deadline'}</span><span class="bar"><i style="width:${n}%"></i></span><span class="dim">${n}% done</span></button>`; }).join('')}</div>
      <div class="grid"><section class="panel"><div class="row between"><h2>Tasks in ${esc(p.title)}</h2></div><div class="tasks">${this.tasks(p).sort((a, b) => (a.status === 'done') - (b.status === 'done') || Tasks.sort(a, b)).map(t => Tasks.row(t)).join('') || '<p class="empty">No tasks yet.</p>'}</div>
        <form class="row add" id="ptForm"><input id="ptText" maxlength="200" placeholder="Add a task: write report friday 6pm" aria-label="Add a task"><button aria-label="Add task">${icon('plus')}</button></form></section>
      <section class="panel"><div class="row"><h2>Milestones</h2></div>${p.milestones.map((m, i) => `<div class="st"><label class="check"><input type="checkbox" data-mile="${i}" ${m.done ? 'checked' : ''} aria-label="${esc(m.title)}"></label><span class="grow ${m.done ? 'dim' : ''}">${esc(m.title)}</span><button class="icon" data-act="mile-cut" data-i="${i}" aria-label="Remove ${esc(m.title)}">${icon('x')}</button></div>`).join('')}
        <form class="row add" id="miForm"><input id="miText" maxlength="200" placeholder="Add a milestone" aria-label="Add a milestone"><button aria-label="Add milestone">${icon('plus')}</button></form></section>
      <section class="panel"><div class="row"><h2>Project notes</h2></div><textarea id="pNotes" maxlength="20000" aria-label="Project notes" placeholder="Ideas, decisions, who does what">${esc(p.notes)}</textarea></section>
      <section class="panel"><div class="row"><h2>Links</h2></div>${p.links.map((l, i) => `<div class="log"><a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" style="color:var(--accent-ink)">${esc(l.title)}</a><button class="icon" data-act="link-cut" data-i="${i}" aria-label="Remove ${esc(l.title)}">${icon('x')}</button></div>`).join('')}
        <form class="row add" id="liForm"><input id="liText" maxlength="1000" placeholder="Paste a link" aria-label="Add a link"><button aria-label="Add link">${icon('plus')}</button></form></section></div>
      <p class="gap"><button class="link" data-act="proj-edit">Edit project</button> &nbsp; <button class="link" data-act="proj-del" data-id="${p.id}">Delete project</button></p>` : '<div class="panel empty">No projects yet. Start one, or ask KIRA to plan it with you.</div>'}`;
    if (!p) return;
    const form = (f, i, fn) => { $(f).onsubmit = async e => { e.preventDefault(); const v = $(i).value.trim(); if (v) { await fn(v); $(i)?.focus(); } }; };
    form('ptForm', 'ptText', async v => { const q = Planner.parse(v); await attempt(() => Store.save('tasks', Tasks.blank({ ...q, category: 'Projects', project_id: p.id }))); App.render(); });
    form('miForm', 'miText', v => this.save({ milestones: [...p.milestones, { title: v, done: false }] }));
    form('liForm', 'liText', v => {
      let u; try { u = new URL(/^[a-z]+:/i.test(v) ? v : 'https://' + v); } catch { /* handled below */ }
      if (!u || !/^https?:$/.test(u.protocol)) return toast('That doesn’t look like a web link');
      return this.save({ links: [...p.links, { title: (u.hostname.replace('www.', '') + (u.pathname === '/' ? '' : u.pathname)).slice(0, 80), url: u.href }] });
    });
    $('pNotes').onchange = e => attempt(() => Store.save('projects', { ...DB.projects.find(x => x.id === p.id), notes: e.target.value }));
  },
  form(p) {
    openForm({
      title: p ? 'Edit project' : 'New project', save: p ? 'Save' : 'Create', body: `<label>Project name<input name="title" id="pTitle" maxlength="200" required value="${esc(p?.title)}"></label><label>Deadline (optional)<input type="date" name="due_date" id="pDate" value="${esc(p?.due_date || '')}"></label>`,
      onSave: async v => { if (!v.title.trim()) return 'Give the project a name.'; this.sel = (await Store.save('projects', { milestones: [], notes: '', links: [], ...p, title: v.title.trim(), due_date: v.due_date || null })).id; }
    });
  }
};
