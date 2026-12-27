// Smart planning without AI: understands "DBMS viva tomorrow 5pm", and finds free time in the day.

const Planner = {
  DAYS: ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'],

  // The next date of something that repeats, after both its own date and today.
  // A monthly 31st falls back to the last day of shorter months.
  next(date, repeat) {
    const s = toDate(date), last = date > ymd() ? date : ymd(); let d, i = 0;
    do {
      i++;
      if (repeat === 'monthly') { d = new Date(s.getFullYear(), s.getMonth() + i, 1); d.setDate(Math.min(s.getDate(), new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); }
      else { d = new Date(s); d.setDate(s.getDate() + i * (repeat === 'weekly' ? 7 : 1)); }
    } while (ymd(d) <= last || (repeat === 'weekdays' && d.getDay() % 6 === 0));
    return ymd(d);
  },

  // Pulls a date, time and "!" for high priority out of a quick note. The rest is the title.
  parse(text) {
    let s = ` ${text} `, due_date = null, due_time = null, priority = 'Medium', repeat;
    const take = (re, fn) => { const m = s.match(re); if (m && fn(m) !== false) s = s.replace(m[0], ' '); };
    take(/\s(?:at\s+|by\s+)?(\d{1,2})(?:[:.](\d\d))?\s*(am|pm)(?=\s)/i, m => {
      const h = +m[1], min = +(m[2] || 0);
      if (h < 1 || h > 12 || min > 59) return false;
      due_time = `${String(h % 12 + (m[3].toLowerCase() === 'pm' ? 12 : 0)).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
    });
    take(/\s(?:every|each)\s+(day|weekday|week|month)(?=\s)/i, m => { repeat = { day: 'daily', weekday: 'weekdays', week: 'weekly', month: 'monthly' }[m[1].toLowerCase()]; });
    if (!repeat) take(/\s(?:every|each)\s+(?=(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\s)/i, () => { repeat = 'weekly'; });
    if (!repeat) take(/\s(daily|weekly|monthly)\s*$/i, m => { repeat = m[1].toLowerCase(); });
    take(/\s(?:by\s+|on\s+)?(day after tomorrow|today|tonight|tomorrow|tmrw)(?=\s)/i, m => { due_date = addDays(ymd(), { today: 0, tonight: 0, 'day after tomorrow': 2 }[m[1].toLowerCase()] ?? 1); });
    if (!due_date) take(/\s(?:by\s+|on\s+|next\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)(?=\s)/i, m => {
      due_date = addDays(ymd(), (this.DAYS.indexOf(m[1].toLowerCase()) - new Date().getDay() + 7) % 7 || 7);
    });
    take(/\s!+(?=\s)/, () => { priority = 'High'; });
    if (repeat === 'weekdays' && !due_date && new Date().getDay() % 6 === 0) due_date = this.next(ymd(), 'weekdays');
    const title = s.replace(/\s+/g, ' ').trim();
    return title ? { title, due_date: due_date || ymd(), due_time, priority, ...(repeat ? { repeat } : {}) } : { title: text.trim(), due_date: ymd(), due_time: null, priority: 'Medium' };
  },

  mins: t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; },
  time: m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`,

  // Free stretches of a day between 8 am and 10 pm, as [start, end] in minutes.
  gaps(day, extra = []) {
    const n = new Date(), from = day === ymd() ? Math.max(480, Math.ceil((n.getHours() * 60 + n.getMinutes() + 5) / 15) * 15) : 480;
    const busy = [...DB.events.filter(e => e.event_date === day && e.start_time).map(e => [this.mins(e.start_time), e.end_time ? this.mins(e.end_time) : this.mins(e.start_time) + 45]), ...extra].sort((a, b) => a[0] - b[0]);
    const free = [];
    let at = from;
    for (const [a, b] of [...busy, [1320, 1320]]) { if (Math.min(a, 1320) - at >= 25) free.push([at, Math.min(a, 1320)]); at = Math.max(at, b); }
    return free;
  },
  slot(title, day, a, len) { return { type: 'add_event', title, kind: 'Study', date: day, start: this.time(a), end: this.time(a + len) }; },

  // Fits the most urgent tasks into today's gaps, with a 10-minute break between.
  day() {
    let day = ymd();
    if (!this.gaps(day).length) day = addDays(day, 1);
    const planned = new Set(DB.events.filter(e => e.event_date === day).map(e => e.title));
    const queue = DB.tasks.filter(t => t.status !== 'done' && !planned.has(t.title)).sort(Tasks.sort).slice(0, 6), out = [];
    for (let [a, b] of this.gaps(day)) while (queue.length) {
      const len = Math.min({ High: 60, Medium: 45, Low: 30 }[queue[0].priority], b - a);
      if (len < 25) break;
      out.push(this.slot(queue.shift().title, day, a, len));
      a += len + 10;
    }
    return { day, actions: out };
  },

  // One hour of revision a day until the exam, in the latest free hour of each day.
  exam(e) {
    const out = [], title = `Revise: ${e.title}`.slice(0, 200);
    for (let d = ymd(); d < e.event_date && out.length < 10; d = addDays(d, 1)) {
      if (DB.events.some(x => x.event_date === d && x.title === title)) continue;
      const g = this.gaps(d).filter(([a, b]) => b - a >= 60).pop();
      if (g) out.push(this.slot(title, d, Math.max(g[0], Math.min(g[1] - 60, 1080)), 60));
    }
    return out;
  }
};
