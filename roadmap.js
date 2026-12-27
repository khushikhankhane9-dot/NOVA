// My Roadmap: each roadmap is drawn like a metro map, with topics as stations.

const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
const TEMPLATES = {
  'C programming': ['Setup and first program, Variables and types, Operators, Conditions, Loops, Functions', 'Arrays, Strings, Pointers, Structures, Recursion', 'Dynamic memory, Linked lists, File handling, Preprocessor, Project: student records'],
  'Python': ['Syntax and variables, Strings, Lists and tuples, Conditions and loops, Functions', 'Dictionaries and sets, Files, Exceptions, Modules and pip, Classes', 'Decorators and generators, APIs with requests, Testing, Project: expense tracker'],
  'Web development': ['HTML structure, Forms, CSS basics, Flexbox, Grid, Responsive design', 'JavaScript basics, DOM and events, Fetch and APIs, Git and GitHub, Project: portfolio', 'React basics, Databases, Login and security, Deployment, Project: full-stack app'],
  'Data structures and algorithms': ['Big-O, Arrays, Strings, Searching, Basic sorting', 'Linked lists, Stacks and queues, Hashing, Recursion, Trees', 'Heaps, Graphs, Greedy, Dynamic programming, Mock interviews'],
  'Java': ['Setup and syntax, Data types, Control flow, Methods, Arrays', 'Classes and objects, Inheritance, Interfaces, Exceptions, Collections', 'Generics, Streams, Threads, JDBC, Project: library system'],
  'AI and data science': ['Python refresh, NumPy, Pandas, Charts, Statistics basics', 'Data cleaning, SQL, Linear regression, Classification, Model evaluation', 'Decision trees, Neural networks, Text models, Project: end-to-end model']
};

const Roadmap = {
  sel: null,
  current() { return DB.roadmaps.find(r => r.id === this.sel) || DB.roadmaps[0]; },
  pct: r => r.topics.length ? Math.round(r.topics.filter(t => t.done).length / r.topics.length * 100) : 0,
  next: r => LEVELS.flatMap(l => r.topics.filter(t => t.level === l)).find(t => !t.done),

  render() {
    const r = this.current();
    $('view').innerHTML = `<div class="head"><h1>My roadmap</h1><button class="primary" data-act="road-new">${icon('plus')}New roadmap</button></div>
      ${r ? `<div class="tabs">${DB.roadmaps.map(x => `<button data-act="road-pick" data-id="${x.id}" aria-pressed="${x === r}">${esc(x.title)} <span class="dim">${this.pct(x)}%</span></button>`).join('')}</div>
      <div class="metro">${LEVELS.map((l, li) => {
        const list = r.topics.map((t, i) => [t, i]).filter(([t]) => t.level === l), n = this.next(r);
        return `<section class="panel l${li}"><h2>${l} <span class="dim">${list.filter(([t]) => t.done).length}/${list.length}</span></h2><ol>${list.map(([t, i]) => `<li class="${t.done ? 'done' : ''} ${t === n ? 'next' : ''}">
          <button class="stop" data-act="road-tick" data-i="${i}" aria-pressed="${!!t.done}" aria-label="${esc(t.title)}, ${t.done ? 'completed' : 'not completed'}"><i></i></button><span class="grow">${esc(t.title)}</span>
          ${t === n ? `<button data-act="road-study" data-i="${i}">Study</button>` : ''}<button class="icon" data-act="road-cut" data-i="${i}" aria-label="Remove ${esc(t.title)}">${icon('x')}</button></li>`).join('')}</ol>
          <form class="row add" data-level="${l}"><input id="rt${li}" maxlength="120" placeholder="Add a topic" aria-label="Add a ${l.toLowerCase()} topic"><button aria-label="Add topic">${icon('plus')}</button></form></section>`;
      }).join('')}</div><p style="margin-top:18px"><button class="link" data-act="road-del" data-id="${r.id}">Delete this roadmap</button></p>` : '<div class="panel empty">Pick a ready-made roadmap or start your own.</div>'}`;
    document.querySelectorAll('.metro form').forEach(f => f.onsubmit = async e => {
      e.preventDefault();
      const i = f.querySelector('input'), title = i.value.trim(), id = i.id;
      if (title) { await this.save(r, [...r.topics, { title, level: f.dataset.level, done: false }]); $(id)?.focus(); }
    });
  },
  async save(r, topics) { await attempt(() => Store.save('roadmaps', { ...r, topics })); App.render(); },
  tick(i) { const r = this.current(); this.save(r, r.topics.map((t, n) => n === i ? { ...t, done: !t.done } : t)); },
  cut(i) { const r = this.current(), old = r.topics; this.save(r, old.filter((_, n) => n !== i)); toast('Topic removed', 'Undo', () => this.save(r, old)); },
  study(topic) { if (!Study.active()) { Study.reset('focus'); Study.t.subject = topic.slice(0, 80); Study.keep(); } location.hash = 'study'; },
  create() {
    openForm({
      title: 'New roadmap', save: 'Create', body: `<label>Start from<select name="from" id="rFrom">${options([['', 'Blank'], ...Object.keys(TEMPLATES)], 'C programming')}</select></label>
        <label>Name (optional)<input name="title" id="rTitle" maxlength="200" placeholder="Uses the name above"></label><p class="note">For any other subject, ask KIRA to make one.</p>`,
      onSave: async v => {
        const title = v.title.trim() || v.from;
        if (!title) return 'Give your roadmap a name.';
        const topics = (TEMPLATES[v.from] || []).flatMap((s, i) => s.split(', ').map(t => ({ title: t, level: LEVELS[i], done: false })));
        this.sel = (await Store.save('roadmaps', { title, topics })).id;
      }
    });
  }
};
