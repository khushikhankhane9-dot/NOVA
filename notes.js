// Notes: saves as you type. Markdown marks show in the preview.

const Notes = {
  sel: null, q: '', preview: false, timer: null,
  list() { const q = this.q.trim().toLowerCase(); return DB.notes.filter(n => !q || `${n.title} ${n.body}`.toLowerCase().includes(q)).sort((a, b) => (b.pinned - a.pinned) || new Date(b.updated_at) - new Date(a.updated_at)); },
  items() {
    return this.list().map(n => `<button class="ni" data-act="note-pick" data-id="${n.id}" aria-pressed="${n.id === this.sel}"><b>${n.pinned ? 'Pinned: ' : ''}${esc(n.title || 'Untitled')}</b><small>${esc(n.body.replace(/[#*`>-]/g, '').trim().slice(0, 70)) || 'Empty'}</small></button>`).join('') || `<p class="empty">${this.q ? 'No notes match.' : 'No notes yet.'}</p>`;
  },
  render() {
    const n = DB.notes.find(x => x.id === this.sel) || (this.sel = null, this.list()[0]);
    if (n) this.sel = n.id;
    $('view').innerHTML = `<div class="head"><h1>Notes</h1><button class="primary" data-act="note-new">${icon('plus')}New note</button></div>
      <div class="notes"><section><input id="noteQ" type="search" placeholder="Search notes" aria-label="Search notes" value="${esc(this.q)}"><div id="noteList">${this.items()}</div></section>
      ${n ? `<section class="panel"><input id="noteTitle" class="big" maxlength="200" placeholder="Title" aria-label="Note title" value="${esc(n.title)}">
        ${this.preview ? `<div class="mdv">${md(n.body) || '<p class="dim">Nothing to preview.</p>'}</div>` : `<textarea id="noteBody" maxlength="50000" aria-label="Note" placeholder="Write here. **bold**, # heading, - list">${esc(n.body)}</textarea>`}
        <div class="row"><button data-act="note-view">${this.preview ? 'Edit' : 'Preview'}</button><button data-act="note-pin">${n.pinned ? 'Unpin' : 'Pin'}</button>
        <button data-act="note-ai" data-v="sum">Summarise</button><button data-act="note-ai" data-v="quiz">Quiz me</button><button data-act="note-ai" data-v="cards">Make flashcards</button><span class="grow"></span><button class="icon" data-act="note-del" aria-label="Delete note">${icon('trash')}</button></div></section>` : '<section class="panel empty">Create a note to start writing.</section>'}</div>`;
    $('noteQ').oninput = e => { this.q = e.target.value; $('noteList').innerHTML = this.items(); };
    if (n) ['noteTitle', 'noteBody'].forEach(i => { if ($(i)) { $(i).oninput = () => { this.dirty = { ...DB.notes.find(x => x.id === n.id), title: $('noteTitle').value, ...($('noteBody') ? { body: $('noteBody').value } : {}), updated_at: new Date().toISOString() }; clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), 700); }; } });
  },
  // Saves pending typing. Called on a pause, and before leaving the note.
  async flush() {
    clearTimeout(this.timer);
    const d = this.dirty; this.dirty = null;
    if (!d) return;
    const i = DB.notes.findIndex(x => x.id === d.id);
    if (i >= 0) DB.notes[i] = d;
    if (!await attempt(() => Store.save('notes', d))) { this.dirty ||= d; return; }
    if ($('noteList')) $('noteList').innerHTML = this.items();
  },
  async add() { await this.flush(); this.q = ''; this.preview = false; if (await attempt(async () => { this.sel = (await Store.save('notes', { title: '', body: '', pinned: false, updated_at: new Date().toISOString() })).id; })) { this.render(); $('noteTitle').focus(); } },
  async pick(id) { await this.flush(); this.sel = id; this.render(); Fx.slide(1); },
  async pin() { await this.flush(); const n = DB.notes.find(x => x.id === this.sel); await attempt(() => Store.save('notes', { ...n, pinned: !n.pinned })); this.render(); },
  async del() { await this.flush(); removeWithUndo('notes', this.sel, 'Note'); },
  async ai(kind) {
    await this.flush();
    const n = DB.notes.find(x => x.id === this.sel);
    if (!n.body.trim()) return toast('Write something in the note first');
    const ask = { sum: 'Summarise my note', quiz: 'Quiz me on my note, one question at a time', cards: 'Make a flashcard deck from my note' }[kind];
    Chat.ask(`${ask}: ${n.title || 'Untitled'}`, `${ask}. Title: ${n.title}\nNote text:\n${n.body.slice(0, 7000)}`);
  }
};
