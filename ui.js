// Shared helpers: safe text, icons, formatting, the pop-up form and the toast.

const $ = id => document.getElementById(id);
// Everything a person typed goes through esc() before it joins HTML.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const PATHS = {
  home: '<path d="M3 11 12 3l9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  tasks: '<path d="m3 6 2 2 3-4M3 16l2 2 3-4M12 6h9M12 17h9"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 2v5M16 2v5"/>',
  timer: '<circle cx="12" cy="14" r="8"/><path d="M12 10v4l2 2M9 2h6"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  left: '<path d="m15 5-7 7 7 7"/>', right: '<path d="m9 5 7 7-7 7"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/>',
  star: '<path d="m12 3 2.6 6.4L21 12l-6.4 2.6L12 21l-2.6-6.4L3 12l6.4-2.6z"/>',
  map: '<circle cx="6" cy="5" r="2"/><circle cx="18" cy="19" r="2"/><path d="M6 7v4a3 3 0 0 0 3 3h6a3 3 0 0 1 3 3"/>',
  note: '<path d="M5 3h10l4 4v14H5zM9 11h6M9 15h6"/>',
  habit: '<path d="M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5"/>',
  paint: '<path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.6-2.200C13 17 14 16 15.500 16H18a3 3 0 0 0 3-3c0-5.500-4-10-9-10z"/><path d="M7.500 12h.01M10 7.500h.01M15 8h.01"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>', search: '<circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/>',
  work: '<path d="M4 8h16v11H4zM9 8V5h6v3M4 13h16"/>', chart: '<path d="M5 20v-7M12 20V5M19 20v-10"/>', cards: '<rect x="4" y="8" width="13" height="12" rx="2"/><path d="M8 8V5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-2"/>',
  chat: '<path d="M4 5h16v11H11l-5 4v-4H4z"/>', send: '<path d="M12 20V5M6 11l6-6 6 6"/>', stop: '<rect x="7" y="7" width="10" height="10" rx="1"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>'
};
const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${PATHS[n]}</svg>`;

const fmtTime = t => { if (!t) return ''; let [h, m] = t.split(':').map(Number); return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'am' : 'pm'}`; };
const fmtDay = (s, o = { weekday: 'long', day: 'numeric', month: 'long' }) => toDate(s).toLocaleDateString('en-IN', o);
const fmtMins = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
const whenText = s => {
  const n = daysFromToday(s);
  if (n < 0) return n === -1 ? 'Due yesterday' : `${-n} days overdue`;
  return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n < 7 ? fmtDay(s, { weekday: 'long' }) : fmtDay(s, { day: 'numeric', month: 'short' });
};
const options = (list, chosen) => list.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}"${v === chosen ? ' selected' : ''}>${esc(l)}</option>`; }).join('');

// Toast, with an optional action such as Undo.
let toastTimer;
function toast(msg, label, fn) {
  const t = $('toast');
  t.textContent = msg;
  if (label) {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = () => { t.hidden = true; fn(); };
    t.append(b);
  }
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.hidden = true, label ? 7000 : 3500);
}

// Runs a save and reports a failure instead of losing it silently.
async function attempt(fn) {
  try { await fn(); return true; }
  catch (e) { console.error(e); toast(`That didn’t save: ${e.message || 'unknown error'}`); return false; }
}

// Opens the pop-up form. onSave gets the values and returns an error message, or nothing when it is fine.
function openForm({ title, body, save = 'Save', onSave, onDelete }) {
  const f = $('dlgForm'), d = $('dlg');
  f.innerHTML = `<div class="row between"><h2>${esc(title)}</h2><button type="button" class="icon" id="dlgClose" aria-label="Close">${icon('x')}</button></div>
    ${body}<p class="err" id="dlgErr" role="alert"></p>
    <div class="row between">${onDelete ? `<button type="button" id="dlgDelete">${icon('trash')}Delete</button>` : '<span></span>'}<button class="primary" id="dlgSave">${esc(save)}</button></div>`;
  $('dlgClose').onclick = () => d.close();
  if (onDelete) $('dlgDelete').onclick = () => { d.close(); onDelete(); };
  f.onsubmit = async e => {
    e.preventDefault();
    const btn = $('dlgSave');
    btn.disabled = true;
    let problem;
    try { problem = await onSave(Object.fromEntries(new FormData(f))); }
    catch (err) { console.error(err); problem = `That didn’t save: ${err.message}`; }
    btn.disabled = false;
    if (problem) $('dlgErr').textContent = problem;
    else { d.close(); App.render(); }
  };
  d.showModal();
}

// Deletes straight away, and offers Undo.
async function removeWithUndo(table, id, what) {
  const row = DB[table].find(r => r.id === id);
  if (!row || !await attempt(() => Store.remove(table, id))) return;
  App.render();
  toast(`${what} deleted`, 'Undo', async () => { await attempt(() => Store.save(table, row)); App.render(); });
}
