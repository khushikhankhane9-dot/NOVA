// Data layer. Every page reads from DB and writes through Store.
// With keys in config.js it talks to Supabase; without them it runs a demo in this browser.

const TABLES = ['tasks', 'events', 'study_sessions', 'notes', 'roadmaps', 'habits', 'reminders', 'projects', 'goals', 'letters', 'decks'];
const DB = { profile: { name: 'Student', daily_goal_minutes: 120 } };
const emptyDB = () => TABLES.forEach(t => DB[t] = []);
emptyDB();

// localStorage can be blocked, so every use goes through these two.
const local = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } }
};

const Store = {
  demo: !(window.KHUSHI_CONFIG?.supabaseUrl && /^(sb_publishable_|eyJ)/.test(window.KHUSHI_CONFIG?.supabaseKey?.trim())),
  sb: null,
  user: null,

  // Loads the Supabase library only when it is needed.
  async connect() {
    if (this.demo) return;
    await new Promise((ok, fail) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';
      s.onload = ok;
      s.onerror = () => fail(new Error('Could not load Supabase. Check your internet connection.'));
      document.head.append(s);
    });
    this.sb = window.supabase.createClient(KHUSHI_CONFIG.supabaseUrl, KHUSHI_CONFIG.supabaseKey.trim(), { auth: { flowType: 'pkce' } });
  },

  async load() {
    if (this.demo) {
      const saved = local.get('khushi-demo'), sample = sampleData();
      const cleared = saved && !saved.tasks?.length && !saved.events?.length && !saved.study_sessions?.length;
      Object.assign(DB, sample, saved);
      if (cleared) TABLES.forEach(t => DB[t] = saved[t] || []);
      return;
    }
    const all = async table => {            // Supabase returns at most 1,000 rows per request
      const rows = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await this.sb.from(table).select('*').order('created_at').order('id').range(from, from + 999);
        if (error) throw error;
        rows.push(...data);
        if (data.length < 1000) return rows;
      }
    };
    const [p, ...rows] = await Promise.all([
      this.sb.from('profiles').select('*').eq('id', this.user.id).maybeSingle(),
      ...TABLES.map(all)
    ]);
    if (p.error) throw p.error;
    DB.profile = p.data || { name: 'Student', daily_goal_minutes: 120 };
    TABLES.forEach((t, i) => DB[t] = rows[i]);
  },

  // Adds the row, or replaces the one with the same id.
  async save(table, row) {
    row = { id: crypto.randomUUID(), created_at: new Date().toISOString(), ...row };
    if (!this.demo) {
      const { data, error } = await this.sb.from(table).upsert(row).select().single();
      if (error) throw error;
      row = data;
    }
    const i = DB[table].findIndex(r => r.id === row.id);
    i < 0 ? DB[table].push(row) : DB[table][i] = row;
    this.keep();
    return row;
  },

  async remove(table, id) {
    if (!this.demo) {
      const { error } = await this.sb.from(table).delete().eq('id', id);
      if (error) throw error;
    }
    DB[table] = DB[table].filter(r => r.id !== id);
    this.keep();
  },

  async saveProfile(p) {
    if (!this.demo) {
      const { error } = await this.sb.from('profiles').upsert({ id: this.user.id, ...p });
      if (error) throw error;
    }
    Object.assign(DB.profile, p);
    this.keep();
  },

  keep() { if (this.demo) local.set('khushi-demo', DB); },
  clearDemo() {
    emptyDB();
    this.keep();
  }
};

// ---------- Dates: always the person's local day, stored as YYYY-MM-DD ----------
const ymd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return ymd(d); };
const daysFromToday = s => Math.round((toDate(s) - toDate(ymd())) / 864e5);

function sampleData() {
  const t = ymd(), id = () => crypto.randomUUID(), proj = id(), later = (n, h) => { const d = toDate(addDays(t, n)); d.setHours(h); return d.toISOString(); };
  const task = (title, category, priority, status, due, time = null, subs = [], description = '') => ({
    id: id(), title, category, priority, status, description,
    due_date: due === null ? null : addDays(t, due), due_time: time,
    subtasks: subs.map(([text, done]) => ({ text, done })),
    project_id: category === 'Projects' ? proj : null,
    completed_at: status === 'done' ? new Date().toISOString() : null, created_at: new Date().toISOString()
  });
  const ev = (title, kind, day, start_time, end_time, notes = '') => ({ id: id(), title, kind, event_date: addDays(t, day), start_time, end_time, notes });
  const ses = (daysAgo, hour, subject, minutes) => {
    const d = toDate(addDays(t, -daysAgo)); d.setHours(hour);
    return { id: id(), subject, minutes, ended_at: (d > new Date() ? new Date() : d).toISOString() };
  };
  const older = [];
  for (let n = 20; n < 122; n++) if (Sky.rand('day' + n) < .46) older.push(ses(n, 7 + Math.floor(Sky.rand('hr' + n) ** .5 * 15), ['C programming', 'Physics', 'DBMS', 'Maths'][Math.floor(Sky.rand('sub' + n) * 4)], 25 + 5 * Math.floor(Sky.rand('min' + n) * 22)));
  return {
    profile: { name: 'Khushi', daily_goal_minutes: 120 },
    tasks: [
      task('Finish pointers worksheet', 'College', 'High', 'doing', 0, '18:00', [['Read chapter 8', true], ['Solve questions 1 to 10', true], ['Check with sir’s notes', false]]),
      task('Revise arrays and strings', 'Coding', 'Medium', 'todo', 0),
      task('Submit physics lab record', 'College', 'High', 'todo', -1),
      task('Design the login page', 'Projects', 'Medium', 'doing', 2),
      task('DBMS assignment 3', 'College', 'High', 'todo', 3, '23:00', [['Draw the ER diagram', false], ['Write the SQL queries', false]]),
      task('Buy a new notebook', 'Personal', 'Low', 'todo', null),
      task('Practise 5 loop problems', 'Coding', 'Medium', 'done', 0),
      task('Share slides with project group', 'Work', 'Low', 'done', -1)
    ],
    events: [
      ev('Data structures', 'Class', 0, '09:00', '10:30', 'Room 204'),
      ev('Physics lab', 'Class', 0, '11:00', '13:00'),
      ev('C revision', 'Study', 0, '16:00', '17:30'),
      ev('Call home', 'Personal', 0, '20:30', '21:00'),
      ev('Maths tutorial', 'Class', 1, '10:00', '11:00'),
      ev('DBMS assignment 3 due', 'Assignment', 3, '23:00', null),
      ev('C programming exam', 'Exam', 6, '10:00', '13:00', 'Units 1 to 5')
    ],
    study_sessions: [
      ses(0, 8, 'C programming', 50), ses(1, 18, 'C programming', 75), ses(1, 20, 'Physics', 50), ses(2, 19, 'DBMS', 60),
      ses(3, 17, 'Maths', 100), ses(4, 18, 'C programming', 45), ses(5, 19, 'DBMS', 90), ses(6, 16, 'Physics', 30),
      ses(8, 18, 'Physics', 60), ses(9, 19, 'Maths', 45), ses(10, 18, 'C programming', 90), ses(12, 17, 'DBMS', 40), ses(13, 18, 'Maths', 75), ses(15, 19, 'C programming', 30), ses(16, 18, 'Physics', 100), ses(18, 20, 'DBMS', 50), ...older
    ],
    notes: [
      { id: id(), title: 'Pointers in C', pinned: true, updated_at: new Date().toISOString(), body: '# Key ideas\n- A pointer stores the **address** of a variable\n- `&x` gives the address, `*p` gives the value\n- An array name acts like a pointer to its first element\n\n# Ask in class\n- When do we need a double pointer?' },
      { id: id(), title: 'DBMS keys', pinned: false, updated_at: new Date(Date.now() - 864e5).toISOString(), body: '- Primary key: unique, never null\n- Foreign key: points to a primary key in another table\n- Candidate key: could be the primary key' }
    ],
    roadmaps: [{ id: id(), title: 'C programming', topics: TEMPLATES['C programming'].flatMap((s, i) => s.split(', ').map((title, n) => ({ title, level: LEVELS[i], done: i === 0 || (i === 1 && n < 2) }))) }],
    habits: [['Revise for 20 minutes', [1, 2, 3, 4, 5]], ['Solve one coding problem', [0, 1, 2, 4, 5]], ['Walk outside', [1, 3, 4]]].map(([name, ago]) => ({ id: id(), name, days: ago.map(n => addDays(t, -n)).sort() })),
    reminders: [{ id: id(), title: 'Pay the exam fee', remind_at: later(1, 11), repeat: 'none', done: false }, { id: id(), title: 'Back up project files', remind_at: later(2, 19), repeat: 'weekly', done: false }],
    projects: [{ id: proj, title: 'College event website', due_date: addDays(t, 12), notes: 'Keep it simple: home, schedule, register.', milestones: [{ title: 'Agree on the pages', done: true }, { title: 'Design ready', done: false }, { title: 'Live online', done: false }], links: [{ title: 'developer.mozilla.org', url: 'https://developer.mozilla.org/' }] }],
    goals: [{ id: id(), title: 'Study 10 hours a week', period: 'Weekly', metric: 'minutes', target: 600, log: {} }, { id: id(), title: 'Finish 20 tasks', period: 'Monthly', metric: 'tasks', target: 20, log: {} }, { id: id(), title: 'Read 12 books', period: 'Yearly', metric: 'manual', target: 12, log: { [t.slice(0, 5) + '01-01']: 7 } }],
    letters: [{ id: id(), title: 'Me, after the C exam', body: 'You did it. Whatever the marks are, remember how much you learned.', open_on: addDays(t, 7), created_at: new Date().toISOString() }],
    decks: [{ id: id(), title: 'C pointers', cards: [['What does &x give you?', 'The address of x', 0], ['What does *p give you?', 'The value stored at the address in p', 0], ['What is a null pointer?', 'A pointer that points to nothing', 0], ['p is an int pointer. What does p + 1 point to?', 'The next int, not the next byte', 2]].map(([q, a, box]) => ({ id: id(), q, a, box, due: box ? addDays(t, 2) : t })) }]
  };
}
