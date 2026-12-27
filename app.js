// Starts the app: pages, clicks, drag and drop, login.
// To add a module: write js/notes.js with a render() method, add its script tag in index.html, and add one line to PAGES.

const PAGES = {
  dashboard: ['Dashboard', 'home', Dashboard, 'Workspace'],
  tasks: ['My tasks', 'tasks', Tasks],
  calendar: ['Calendar', 'cal', Calendar],
  reminders: ['Reminders', 'bell', Reminders],
  work: ['Work space', 'work', Projects],
  study: ['Study room', 'timer', Study, 'Growth'],
  sky: ['My sky', 'star', Sky],
  roadmap: ['My roadmap', 'map', Roadmap],
  cards: ['Flashcards', 'cards', Cards],
  notes: ['Notes', 'note', Notes],
  habits: ['Goals and habits', 'habit', Habits],
  analytics: ['Analytics', 'chart', Analytics],
  themes: ['Themes', 'paint', Theme, 'Personal']
};

const App = {
  ready: false,
  page: () => PAGES[location.hash.slice(1)] ? location.hash.slice(1) : 'dashboard',

  render() {
    if (!this.ready) return;
    const p = this.page();
    if (p !== 'study') document.body.classList.remove('focus');
    $('nav').innerHTML = Object.entries(PAGES).map(([k, [l, i, , group]]) => {
      const n = k === 'tasks' ? DB.tasks.filter(t => t.status !== 'done').length : k === 'cards' ? Cards.total() : 0;
      return `${group ? `<p class="group">${group}</p>` : ''}<a href="#${k}" ${k === p ? 'aria-current="page"' : ''}>${icon(i)}<span class="grow">${l}</span>${n ? `<span class="count">${n}</span>` : ''}</a>`;
    }).join('');
    Fx.pill();
    $('crumb').textContent = PAGES[p][0];
    $('topDate').textContent = fmtDay(ymd(), { weekday: 'short', day: 'numeric', month: 'short' });
    $('avatar').textContent = [...DB.profile.name][0].toUpperCase();
    Reminders.bell();
    $('who').textContent = `${DB.profile.name}, settings`;
    Fx.flip(() => PAGES[p][2].render(), this.last === p);
    this.last = p;
  },

  async open() {
    const from = !$('auth').hidden;
    try { await Promise.all([Store.load(), from && Warp.go()]); } catch (e) { Warp.back(); throw e; }
    if (from) Warp.land();
    this.ready = true;
    $('auth').hidden = true; $('app').hidden = false; $('demoNote').hidden = !Store.demo;
    Theme.load(); Chat.init(); Study.init();
    this.render(); Reminders.check();
    $('intro') ? setTimeout(() => Fx.enter(), 1450) : Fx.enter();   // wait for the opening animation
  },

  close() {
    this.ready = false; Store.user = null;
    emptyDB(); Chat.close();
    clearTimeout(Notes.timer); Notes.dirty = null; Notes.sel = Roadmap.sel = Projects.sel = Cards.sel = Cards.run = null; Sound.play('off'); $('bellBox').hidden = true; $('find').close(); $('story').close(); $('fab').hidden = true;
    $('view').innerHTML = ''; $('dlg').close(); $('app').hidden = true; $('auth').hidden = false;
    document.title = 'Nova';
    Auth.home();
  },

  settings() {
    openForm({
      title: 'Settings',
      body: `<label>Your name<input name="name" id="sName" maxlength="60" required value="${esc(DB.profile.name)}"></label>
        <label>Daily study goal, in minutes<input name="goal" id="sGoal" type="number" min="5" max="960" required value="${DB.profile.daily_goal_minutes}"></label>
        <label>Animations<select name="motion" id="sMotion">${options([['on', 'On'], ['off', 'Off']], document.body.classList.contains('calm') ? 'off' : 'on')}</select></label>
        <p class="row"><button type="button" class="link" data-act="privacy">Privacy</button><button type="button" class="link danger" data-act="delete-account">${Store.demo ? 'Erase everything in this browser' : 'Delete my account'}</button></p>`,
      onSave: async v => {
        if (!v.name.trim()) return 'Enter your name.';
        Fx.set(v.motion === 'on');
        await Store.saveProfile({ name: v.name.trim(), daily_goal_minutes: Math.round(+v.goal) });
      }
    });
  },

  privacy() {
    openForm({
      title: 'Privacy', save: 'OK', onSave: async () => {},
      body: `<div class="legal"><h3>What Nova saves</h3><p>Your name, your email, and what you add: tasks, events, notes, reminders, goals, habits, flashcards, projects, letters and study sessions.</p>
        <h3>Where it is</h3><p>In a Supabase database in Ireland. Supabase also handles logins and keeps your password in scrambled form, so nobody can read it. Quick start without an account keeps everything in your browser instead.</p>
        <h3>Who can see it</h3><p>Other users can’t. The person who runs Nova manages the database and could technically open it, so don’t store passwords or very private things here.</p>
        <h3>KIRA</h3><p>When you message KIRA, your message goes to Google Gemini, along with your name, titles and dates from your planner, and your study time. A note’s text is sent only when you press Summarise, Quiz me or Make flashcards. Google may use these messages to improve its products, and people may read them, so keep private things out of the chat.</p>
        <h3>On your device</h3><p>Your theme, timer and recent KIRA chats stay in this browser. Nova has no ads and no tracking. Fonts and one code library load from Google and jsDelivr, which can see your internet address, as can the website’s host.</p>
        <h3>Leaving</h3><p>Settings > Delete my account erases your account and everything in it straight away. Backups at Supabase, if any, expire later.</p>
        <h3>Questions</h3><p>Ask on <a href="https://github.com/khushikhankhane9-dot/NOVA/issues" target="_blank" rel="noopener noreferrer">Nova’s GitHub page</a>. It is public, so leave out personal details.</p></div>`
    });
  },

  // Asks for the word DELETE first, because this can't be undone.
  deleteAccount() {
    openForm({
      title: Store.demo ? 'Erase everything?' : 'Delete your account?', save: Store.demo ? 'Erase everything' : 'Delete forever',
      body: `<p>This erases ${Store.demo ? 'everything Nova saved in this browser' : 'your account and all your tasks, notes and study history'}. It can’t be undone.</p><label>Type DELETE to confirm<input name="word" id="delWord" autocomplete="off" autocapitalize="characters"></label>`,
      onSave: async v => {
        if (v.word.trim().toUpperCase() !== 'DELETE') return 'Type DELETE to confirm.';
        const id = Store.user?.id || 'demo';
        clearTimeout(Notes.timer); Notes.dirty = null;
        if (!Store.demo) { const { error } = await Store.sb.rpc('delete_my_account'); if (error) throw error; }
        ['khushi-chat-' + id, 'khushi-timer', 'khushi-fired', 'nova-in', ...(Store.demo ? ['khushi-demo'] : [])].forEach(k => local.set(k, null));
        if (Store.demo) App.close();
        else { await Store.sb.auth.signOut({ scope: 'local' }); if (App.ready) App.close(); }
        $('authName').value = ''; $('authMsg').textContent = Store.demo ? 'Everything was erased.' : 'Your account was deleted.';
      }
    });
  }
};

// ---------- Every button with data-act ----------
const ACTIONS = {
  'task-new': () => Tasks.edit(),
  'task-edit': d => Tasks.edit(d.id),
  'task-mode': d => { Tasks.mode = d.v; local.set('khushi-task-view', d.v); Tasks.render(); },
  'event-new': d => Calendar.edit(null, d.day),
  'event-edit': d => Calendar.edit(d.id),
  'cal-pick': d => { Calendar.sel = d.day; Calendar.render(); },
  'cal-step': d => Calendar.step(+d.n),
  'cal-today': () => { Calendar.sel = ymd(); Calendar.render(); },
  'cal-view': d => { Calendar.view = d.v; local.set('khushi-cal-view', d.v); Calendar.render(); },
  'timer-mode': d => { Study.reset(d.v, d.v === Study.t.mode ? Study.t.mins : local.get('khushi-lengths')?.[d.v] || MODES[d.v][1]); App.render(); },
  'timer-start': () => Study.start(),
  'timer-pause': () => Study.pause(),
  'timer-finish': () => Study.finishEarly(),
  'timer-reset': () => { Study.reset(); App.render(); },
  'focus-mode': () => { document.body.classList.toggle('focus'); Study.render(); },
  'session-del': d => removeWithUndo('study_sessions', d.id, 'Session'),
  'go-study': () => { location.hash = 'study'; },
  'search': () => Search.open(),
  'find-go': d => Search.go(+d.i),
  'bell': () => Reminders.box(),
  'rem-new': () => Reminders.create(),
  'rem-done': d => Reminders.done(d.id),
  'rem-snooze': d => Reminders.snooze(d.id),
  'rem-allow': () => Reminders.allow(),
  'rem-del': d => removeWithUndo('reminders', d.id, 'Reminder'),
  'proj-new': () => Projects.form(),
  'proj-edit': () => Projects.form(Projects.current()),
  'proj-pick': d => { Projects.sel = d.id; Projects.render(); },
  'proj-del': d => removeWithUndo('projects', d.id, 'Project'),
  'proj-ai': () => Chat.draft('Help me plan a project: '),
  'mile-cut': d => Projects.save({ milestones: Projects.current().milestones.filter((_, i) => i !== +d.i) }),
  'link-cut': d => Projects.save({ links: Projects.current().links.filter((_, i) => i !== +d.i) }),
  'goal-new': () => Goals.create(),
  'goal-bump': (d, b) => { if (+d.n > 0) Fx.at(b); Goals.bump(d.id, +d.n); },
  'goal-del': d => removeWithUndo('goals', d.id, 'Goal'),
  'letter-new': () => Goals.write(),
  'letter-open': d => Goals.read(d.id),
  'letter-del': d => removeWithUndo('letters', d.id, 'Letter'),
  'deck-new': () => Cards.create(),
  'deck-ai': () => Chat.draft('Make me flashcards about '),
  'deck-pick': d => { Cards.sel = Cards.sel === d.id ? null : d.id; Cards.render(); },
  'deck-start': d => Cards.start(d.id),
  'deck-stop': () => { Cards.run = null; Cards.render(); },
  'deck-del': d => { Cards.sel = null; removeWithUndo('decks', d.id, 'Deck'); },
  'card-flip': () => Cards.flip(),
  'card-grade': d => Cards.grade(+d.n),
  'card-cut': d => Cards.cut(d.id),
  'story': () => Story.open(),
  'story-go': d => Story.go(+d.n),
  'story-close': () => $('story').close(),
  'sky-play': () => Sky.play(),
  'sound': d => { Sound.play(d.v); Study.render(); },
  'plan-day': () => Chat.planDay(),
  'plan-exam': d => Chat.planExam(d.id),
  'chat-toggle': () => Chat.toggle(),
  'chat-new': () => { Chat.busy?.abort(); Chat.busy = null; Chat.wait = false; Chat.msgs = []; Chat.keep(); Chat.render(); },
  'chat-do': d => Chat.runAll(+d.i, +d.j),
  'chat-all': d => Chat.runAll(+d.i),
  'chat-q': (d, b) => b.textContent === 'Plan my day' ? Chat.planDay() : Chat.ask(b.textContent),
  'road-new': () => Roadmap.create(),
  'road-pick': d => { Roadmap.sel = d.id; Roadmap.render(); },
  'road-tick': (d, b) => { if (b.getAttribute('aria-pressed') === 'false') Fx.at(b); Roadmap.tick(+d.i); },
  'road-cut': d => Roadmap.cut(+d.i),
  'road-study': d => Roadmap.study(Roadmap.current().topics[d.i].title),
  'road-next': d => Roadmap.study(Roadmap.next(DB.roadmaps.find(r => r.id === d.id)).title),
  'road-del': d => removeWithUndo('roadmaps', d.id, 'Roadmap'),
  'note-new': () => Notes.add(),
  'note-pick': d => Notes.pick(d.id),
  'note-pin': () => Notes.pin(),
  'note-view': async () => { await Notes.flush(); Notes.preview = !Notes.preview; Notes.render(); },
  'note-ai': d => Notes.ai(d.v),
  'note-del': () => Notes.del(),
  'habit-tick': (d, b) => { if (b.getAttribute('aria-pressed') === 'false') Fx.at(b); Habits.tick(d.id, d.day); },
  'habit-del': d => removeWithUndo('habits', d.id, 'Habit'),
  'theme-use': (d, b) => Fx.spread(b, async () => { await Theme.use(d.mine ? Theme.saved()[d.i] : { font: Theme.now.font, round: Theme.now.round, ...PRESETS[d.i] }); Theme.render(); }),
  'theme-del': async d => { await Theme.use(Theme.now, Theme.saved().filter((_, i) => i !== +d.i)); Theme.render(); },
  'theme-random': (d, b = $('avatar')) => Fx.spread(b, async () => { await Theme.use(Theme.random()); App.render(); }),
  'settings': () => App.settings(),
  'privacy': () => { $('dlg').close(); App.privacy(); },
  'delete-account': () => { $('dlg').close(); App.deleteAccount(); },
  'clear-demo': () => {
    const before = Object.fromEntries(TABLES.map(t => [t, DB[t]]));
    Store.clearDemo(); App.render();
    toast('Sample data cleared', 'Undo', () => { Object.assign(DB, before); Store.keep(); App.render(); });
  },
  'signout': async () => {
    await Notes.flush();
    if (Store.demo) { local.set('nova-in', null); return App.close(); }
    const { error } = await Store.sb.auth.signOut({ scope: 'local' });
    if (error) toast(`Couldn’t log out: ${error.message}`);
  }
};
const menu = on => { document.body.classList.toggle('open-menu', on); $('menuBtn').setAttribute('aria-expanded', on); };
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (!$('bellBox').hidden && !e.target.closest('#bellBox,#bell')) Reminders.box(false);
  if (b) { menu(false); ACTIONS[b.dataset.act](b.dataset, b); }
});
document.addEventListener('change', e => {
  const { done, move, habit, mile } = e.target.dataset;
  if (mile) Projects.save({ milestones: Projects.current().milestones.map((m, i) => i === +mile ? { ...m, done: !m.done } : m) });
  if (habit) Habits.tick(habit, ymd());
  if (e.target.checked && (done || habit || mile)) Fx.at(e.target);
  if (done) Tasks.setStatus(done, e.target.checked ? 'done' : 'todo', e.target.checked && Fx.away(e.target.closest('.task')));
  if (move) Tasks.setStatus(move, e.target.value);
});
$('kira').innerHTML = Kira.svg();
$('fab').innerHTML = Kira.svg('onacc') + 'Ask KIRA';
$('chatClose').innerHTML = icon('x');
$('chatForm').onsubmit = e => {
  e.preventDefault();
  if (Chat.busy) return Chat.busy.abort();
  const v = $('chatText').value;
  $('chatText').value = '';
  Chat.ask(v);
};
$('chatText').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!Chat.busy) $('chatForm').requestSubmit(); } };
$('searchBtn').innerHTML = icon('search') + '<span>Search</span><kbd>Ctrl K</kbd>';
$('bellI').innerHTML = icon('bell');
$('findText').oninput = () => Search.fill();
$('findText').onkeydown = e => Search.key(e);
$('find').onclick = e => { if (e.target === $('find')) $('find').close(); };
$('menuBtn').innerHTML = icon('menu');
$('menuBtn').onclick = () => menu(true);
$('scrim').onclick = () => menu(false);
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && App.ready) { e.preventDefault(); Search.open(); } if ($('story').open && /^Arrow(Left|Right)$/.test(e.key)) Story.go(e.key === 'ArrowRight' ? 1 : -1); if (e.key === 'Escape') { menu(false); if (App.ready) Reminders.box(false); if (document.body.classList.contains('focus') && !$('dlg').open) ACTIONS['focus-mode'](); } });
addEventListener('hashchange', () => { menu(false); Sky.stop(); if (location.hash !== '#cards') Cards.run = null; Notes.flush(); App.render(); Fx.enter(); scrollTo(0, 0); $('view').focus({ preventScroll: true }); });

// Drag a task between board columns, or any item to another calendar day.
let drag = null;
const zone = e => drag && e.target.closest?.(drag.table === 'tasks' ? '[data-drop],[data-dropday]' : '[data-dropday]');
const clearOver = () => document.querySelectorAll('.over').forEach(x => x.classList.remove('over'));
document.addEventListener('dragstart', e => { const d = e.target.closest?.('[data-drag]'); if (d) { drag = { table: d.dataset.drag, id: d.dataset.id }; e.dataTransfer.setData('text/plain', ''); } });
document.addEventListener('dragover', e => { const z = zone(e); clearOver(); if (z) { e.preventDefault(); z.classList.add('over'); } });
document.addEventListener('drop', e => {
  const z = zone(e);
  if (!z) return;
  e.preventDefault();
  z.dataset.drop ? Tasks.setStatus(drag.id, z.dataset.drop) : Calendar.moveTo(drag.table, drag.id, z.dataset.dropday);
});
document.addEventListener('dragend', () => { drag = null; clearOver(); });

// The same by touch: hold a task for a moment to pick it up, then move your finger.
const hold = { timer: 0, el: null, ghost: null, x: 0, y: 0 };
const zoneAt = (x, y) => zone({ target: document.elementFromPoint(x, y) || document.body });
const letGo = () => { clearTimeout(hold.timer); cancelAnimationFrame(hold.raf); hold.ghost?.remove(); if (hold.el?.hasAttribute('draggable')) hold.el.draggable = true; hold.el?.classList.remove('lifted'); hold.el = hold.ghost = drag = null; clearOver(); };
const follow = () => {   // near the top or bottom edge, the page scrolls along
  if (!hold.ghost) return;
  hold.ghost.style.transform = `translate(${hold.x - hold.dx}px,${hold.y - hold.dy}px) rotate(2deg)`;
  const edge = hold.y < 90 ? -9 : hold.y > innerHeight - 90 ? 9 : 0;
  if (edge) scrollBy(0, edge);
  clearOver(); zoneAt(hold.x, hold.y)?.classList.add('over');
  hold.raf = requestAnimationFrame(follow);
};
document.addEventListener('touchstart', e => {
  if (hold.el) return letGo();
  const d = e.touches.length === 1 && !e.target.closest('select,input') && e.target.closest('[data-drag]');
  if (!d || !document.querySelector('[data-drop],[data-dropday]')) return;
  if (d.draggable) d.draggable = false;                 // the browser's own drag would get in the way
  Object.assign(hold, { el: d, x: e.touches[0].clientX, y: e.touches[0].clientY });
  hold.timer = setTimeout(() => {
    const r = d.getBoundingClientRect(), g = d.cloneNode(true);
    g.removeAttribute('data-drag'); g.className += ' ghost'; g.style.width = Math.max(r.width, 90) + 'px'; g.setAttribute('aria-hidden', 'true');
    Object.assign(hold, { ghost: g, dx: hold.x - r.left, dy: hold.y - r.top });
    drag = { table: d.dataset.drag, id: d.dataset.id };
    d.classList.add('lifted'); document.body.append(g); navigator.vibrate?.(15); follow();
  }, 380);
}, { passive: true });
document.addEventListener('touchmove', e => {
  if (!hold.el) return;
  const { clientX: x, clientY: y } = e.touches[0];
  if (!hold.ghost) { if (Math.hypot(x - hold.x, y - hold.y) > 9) letGo(); return; }   // it's a scroll, not a drag
  e.preventDefault(); hold.x = x; hold.y = y;
}, { passive: false });
document.addEventListener('touchend', e => {
  const z = hold.ghost && zoneAt(hold.x, hold.y), d = drag;
  if (hold.ghost) e.preventDefault();                   // so letting go doesn't also open the task
  letGo();
  if (z) z.dataset.drop ? Tasks.setStatus(d.id, z.dataset.drop) : Calendar.moveTo(d.table, d.id, z.dataset.dropday);
}, { passive: false });
document.addEventListener('touchcancel', letGo);
document.addEventListener('contextmenu', e => { if (hold.el) e.preventDefault(); });

// Keep the greeting and the "now" line current, without interrupting typing.
setInterval(() => { if (App.ready && App.page() === 'dashboard' && !$('dlg').open && !$('quickText')?.value && document.activeElement?.id !== 'quickText') App.render(); }, 60000);

// ---------- Login ----------
// Without Supabase there are no accounts, so Quick start only asks for a name, kept in this browser.
const Auth = {
  mode: 'login',
  TEXT: { quick: ['Welcome to Nova', 'Enter Nova'], login: ['Welcome back', 'Log in'], signup: ['Create your account', 'Create account'], reset: ['Reset your password', 'Send reset link'], update: ['Choose a new password', 'Save password'] },

  home() { $('auth').hidden = false; Warp.start(); this.show(Store.demo ? 'quick' : 'login'); },
  show(mode, msg = '') {
    const same = mode === this.mode, off = Store.demo && mode !== 'quick';
    this.mode = mode;
    [$('authTitle').textContent, $('authGo').textContent] = this.TEXT[mode];
    $('rowName').hidden = !['quick', 'signup'].includes(mode);
    $('rowEmail').hidden = ['quick', 'update'].includes(mode);
    $('rowPass').hidden = ['quick', 'reset'].includes(mode);
    $('authName').required = !$('rowName').hidden; $('authEmail').required = !$('rowEmail').hidden; $('authPass').required = !$('rowPass').hidden;
    $('authPass').value = ''; $('authPass').autocomplete = mode === 'login' ? 'current-password' : 'new-password'; this.eye(false);
    if (mode === 'quick' && !$('authName').value) $('authName').value = local.get('khushi-demo')?.profile?.name || '';
    ['authName', 'authEmail', 'authPass', 'authEye', 'authGo'].forEach(i => $(i).disabled = off);
    $('authNote').textContent = off ? 'Email accounts switch on once Supabase is connected. Use Quick start for now.' : { quick: 'What should we call you? No password needed. Your work stays in this browser.', reset: 'We’ll email you a link to choose a new one.', signup: 'Use at least 8 characters for your password.' }[mode] || '';
    $('authMsg').textContent = msg;
    document.querySelectorAll('#authTabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.auth === mode));
    $('tabQuick').hidden = !Store.demo; $('authTabs').hidden = mode === 'update'; $('authForgot').hidden = mode !== 'login' || Store.demo;
    $('consHint').textContent = mode === 'signup' ? 'A longer, mixed password lights more stars.' : 'Each letter you type lights a star.';
    if (!same && Fx.on()) $('authForm').animate([{ opacity: 0, transform: 'translateX(24px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.9,.3,1)' });
    this.stars();
  },
  eye(on) { $('authPass').type = on ? 'text' : 'password'; $('authEye').textContent = on ? 'Hide' : 'Show'; $('authEye').setAttribute('aria-pressed', on); $('authEye').setAttribute('aria-label', on ? 'Hide password' : 'Show password'); },

  // The N constellation lights up as the form fills. On sign-up its last four stars show password strength.
  strength: p => (p.length >= 8) + (p.length >= 12) + (/[a-z]/i.test(p) && /\d/.test(p)) + (/[^a-z\d]/i.test(p) && p.length >= 8),
  stars() {
    const n = $('authName').value.trim().length, e = $('authEmail').value.trim().length, p = $('authPass').value, cap = (v, m) => Math.min(m, Math.ceil(v));
    const lit = { quick: () => cap(n * 2, 8), login: () => cap(e / 3, 4) + cap(p.length / 2, 4), reset: () => cap(e / 2, 8), update: () => this.strength(p) * 2, signup: () => cap(n, 2) + cap(e / 5, 2) + this.strength(p) }[this.mode]();
    document.querySelectorAll('#cons g').forEach((g, i) => g.classList.toggle('lit', i < lit));
    $('consLine').style.strokeDashoffset = 7 - Math.max(0, lit - 1);
    $('cons').classList.toggle('full', lit >= 8);
  },
  fail(msg) { $('authMsg').textContent = msg; if (Fx.on()) document.querySelector('.auth-card').animate([0, -9, 8, -6, 4, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 380 }); },

  async submit() {
    if (this.mode === 'quick') {
      const name = $('authName').value.trim();
      if (!name) throw new Error('Enter your name first.');
      await App.open();
      await Store.saveProfile({ name });
      local.set('nova-in', true); App.render();
      return;
    }
    const a = Store.sb.auth, email = $('authEmail').value.trim(), password = $('authPass').value, back = location.origin + location.pathname;
    if (this.mode === 'login') { const { error } = await a.signInWithPassword({ email, password }); if (error) throw error; }
    if (this.mode === 'signup') {
      const { data, error } = await a.signUp({ email, password, options: { data: { name: $('authName').value.trim() }, emailRedirectTo: back } });
      if (error) throw error;
      if (!data.session) this.show('login', 'Check your email and open the link to finish signing up.');
    }
    if (this.mode === 'reset') { const { error } = await a.resetPasswordForEmail(email, { redirectTo: back }); if (error) throw error; this.show('login', 'If that email has an account, a reset link is on its way.'); }
    if (this.mode === 'update') { const { error } = await a.updateUser({ password }); if (error) throw error; await enter((await a.getSession()).data.session); }
  }
};
document.querySelectorAll('[data-auth]').forEach(b => b.onclick = () => Auth.show(b.dataset.auth));
$('authEye').onclick = () => Auth.eye($('authPass').type === 'password');
$('authForm').oninput = () => Auth.stars();
$('authPass').onkeyup = e => { $('authCaps').hidden = !e.getModifierState?.('CapsLock'); };
$('authForm').onsubmit = async e => {
  e.preventDefault();
  if (Store.demo && Auth.mode !== 'quick') return;
  $('authGo').disabled = true; $('authGo').classList.add('wait'); $('authMsg').textContent = '';
  try { await Auth.submit(); } catch (err) { Auth.fail(err.message); }
  $('authGo').disabled = false; $('authGo').classList.remove('wait');
};

async function enter(session) {
  if (!session || Store.user?.id === session.user.id) return;
  Store.user = session.user;
  try { await App.open(); }
  catch (e) { console.error(e); App.close(); if (!navigator.onLine) addEventListener('online', () => location.reload(), { once: true });
    $('authMsg').textContent = navigator.onLine ? `Couldn’t load your data: ${e.message}. If this is a new project, run supabase/schema.sql first.` : 'You’re offline. Nova will open as soon as the internet is back.'; }
}

(async () => {
  if (Store.demo) return local.get('nova-in') ? App.open() : Auth.home();
  try { await Store.connect(); } catch (e) { Auth.home(); $('authMsg').textContent = e.message; $('authGo').disabled = true; return; }
  // Supabase calls must not run inside this callback, so they wait for the next tick.
  Store.sb.auth.onAuthStateChange((event, session) => setTimeout(() => {
    if (event === 'PASSWORD_RECOVERY') { App.close(); Auth.show('update'); }
    else if (event === 'SIGNED_OUT') App.close();
    else if (session) { if (Auth.mode !== 'update') enter(session); }
    else if ($('auth').hidden && !App.ready) Auth.home();
  }));
})();
