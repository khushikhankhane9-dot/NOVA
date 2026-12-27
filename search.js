// Search everything: Ctrl+K (Cmd+K on a Mac). Finds pages and saved items, adds tasks and asks KIRA.

const Search = {
  at: 0, list: [],
  open() { if (document.querySelector('dialog[open]')) return; $('find').showModal(); $('findText').value = ''; this.fill(); },
  fill() {
    const raw = $('findText').value.trim(), q = raw.toLowerCase(), hit = s => String(s || '').toLowerCase().includes(q), go = h => () => { location.hash = h; };
    const all = [
      ...Object.entries(PAGES).map(([k, [l]]) => [l, 'Page', go(k)]),
      ['Plan my day', 'Action', () => Chat.planDay()], ['Play my week', 'Action', () => Story.open()], ['Surprise me with a theme', 'Action', () => ACTIONS['theme-random']()],
      ...(q ? [
        ...DB.tasks.map(t => [t.title, `Task${t.status === 'done' ? ', done' : ''}`, () => Tasks.edit(t.id)]), ...DB.events.map(e => [e.title, `${e.kind}, ${fmtDay(e.event_date, { day: 'numeric', month: 'short' })}`, () => Calendar.edit(e.id)]),
        ...DB.notes.map(n => [n.title || 'Untitled', 'Note', () => { Notes.sel = n.id; Notes.q = ''; location.hash = 'notes'; App.render(); }, n.body]), ...DB.projects.map(p => [p.title, 'Project', () => { Projects.sel = p.id; location.hash = 'work'; App.render(); }]),
        ...DB.roadmaps.map(r => [r.title, 'Roadmap', () => { Roadmap.sel = r.id; location.hash = 'roadmap'; App.render(); }]), ...DB.decks.map(d => [d.title, 'Flashcards', () => { Cards.run = null; Cards.sel = d.id; location.hash = 'cards'; App.render(); }]), ...DB.reminders.filter(r => !r.done).map(r => [r.title, 'Reminder', go('reminders')])
      ] : [])
    ].filter(([l, , , more]) => !q || hit(l) || hit(more)).slice(0, 9);
    if (q) all.push([`Add task: ${raw}`, 'New', () => Tasks.quickAdd(raw)], [`Ask KIRA: ${raw}`, 'Chat', () => Chat.ask(raw)]);
    this.list = all; this.at = 0; this.draw();
  },
  draw() { $('findList').innerHTML = this.list.map(([l, k], i) => `<button type="button" role="option" aria-selected="${i === this.at}" data-act="find-go" data-i="${i}"><span class="grow">${esc(l)}</span><span class="dim">${esc(k)}</span></button>`).join(''); $('findList').children[this.at]?.scrollIntoView({ block: 'nearest' }); },
  go(i) { const x = this.list[i]; $('find').close(); x?.[2](); },
  key(e) {
    const n = this.list.length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); this.at = (this.at + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; this.draw(); }
    if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); this.go(this.at); }
  }
};
