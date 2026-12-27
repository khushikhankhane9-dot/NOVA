// Flashcards with spaced repetition: cards you know come back later, cards you miss come back soon.

const GAPS = [0, 1, 3, 7, 14, 30];   // days until a card returns, by how well it is known
const Cards = {
  sel: null, run: null,
  due: d => d.cards.filter(c => c.due <= ymd()),
  total: () => DB.decks.reduce((n, d) => n + Cards.due(d).length, 0),
  make: (q, a) => ({ id: crypto.randomUUID(), q, a, box: 0, due: ymd() }),
  pct: d => d.cards.length ? Math.round(d.cards.reduce((n, c) => n + c.box, 0) / d.cards.length / 5 * 100) : 0,

  start(id) { const d = DB.decks.find(x => x.id === id); this.run = { id, ids: this.due(d).map(c => c.id), n: 0, right: 0, flip: false }; this.render(); $('flip')?.focus(); },
  flip() { if (this.run && !this.run.busy) { this.run.flip = !this.run.flip; $('flip').classList.toggle('on', this.run.flip); $('flip').setAttribute('aria-pressed', this.run.flip); $('grades').hidden = !this.run.flip; } },
  async grade(g) {
    const r = this.run, d = r && DB.decks.find(x => x.id === r.id);
    if (!r || !d || !r.flip || r.busy) return;
    r.busy = true;
    const id = r.ids[0], cards = d.cards.map(c => { if (c.id !== id) return c; const box = g ? Math.min(5, c.box + g) : 0; return { ...c, box, due: addDays(ymd(), GAPS[box]) }; });
    const ok = await attempt(() => Store.save('decks', { ...d, cards }));
    r.busy = false;
    if (!ok || this.run !== r) return;
    r.ids.shift(); if (g) r.right++; else r.ids.push(id);
    r.n++; r.flip = false;
    if (g) Fx.at($('flip'), 10, 1.500); if (!r.ids.length) Fx.celebrate();
    if (App.page() === 'cards') { this.render(); $('flip')?.focus(); }
  },

  render() {
    const r = this.run, d = DB.decks.find(x => x.id === (r?.id || this.sel));
    if (r && d) {
      const c = d.cards.find(x => x.id === r.ids[0]);
      $('view').innerHTML = `<div class="head"><h1>${esc(d.title)}</h1><button data-act="deck-stop">${c ? 'Stop' : 'Back to decks'}</button></div>${c ? `<p class="note" style="text-align:center">${r.ids.length} left</p>
        <button id="flip" class="flip deal" data-act="card-flip" aria-pressed="false"><span class="face">${esc(c.q)}<small>Tap to see the answer</small></span><span class="face back">${esc(c.a)}</span></button>
        <div class="row" id="grades" hidden style="justify-content:center"><button data-act="card-grade" data-n="0">Again</button><button class="primary" data-act="card-grade" data-n="1">Got it</button><button data-act="card-grade" data-n="2">Easy</button></div>`
        : `<section class="panel" style="text-align:center;padding:60px 20px"><p class="fig">All done</p><p class="dim">${r.n} answer${r.n === 1 ? '' : 's'}, ${r.right} right. These cards return just before you’d forget them.</p></section>`}`;
      return;
    }
    $('view').innerHTML = `<div class="head"><h1>Flashcards</h1><div class="row"><button data-act="deck-ai">Make with KIRA</button><button class="primary" data-act="deck-new">${icon('plus')}New deck</button></div></div>
      <div class="gcards">${DB.decks.map(x => { const n = this.due(x).length; return `<section class="panel deck"><h2>${esc(x.title)}</h2><p class="fig">${n} <span>due of ${x.cards.length}</span></p><div class="bar"><i style="width:${this.pct(x)}%"></i></div><p class="note">${this.pct(x)}% learned</p>
        <div class="row"><button class="primary" data-act="deck-start" data-id="${x.id}" ${n ? '' : 'disabled'}>${n ? 'Review' : 'Nothing due'}</button><button data-act="deck-pick" data-id="${x.id}" aria-expanded="${x === d}">Cards</button></div></section>`; }).join('') || '<div class="panel empty">No decks yet. Make one from a note, or ask KIRA.</div>'}</div>
      ${d ? `<section class="panel gap"><div class="row between"><h2>Cards in ${esc(d.title)}</h2><button class="link" data-act="deck-del" data-id="${d.id}">Delete deck</button></div>
        <form id="cardForm"><label>Add cards, one per line, as question :: answer<textarea id="cardText" maxlength="20000" placeholder="What does &amp;x give? :: The address of x"></textarea></label><button class="primary" style="margin:10px 0">Add cards</button></form>
        ${d.cards.map(c => `<div class="log"><span><b>${esc(c.q)}</b><br><span class="dim">${esc(c.a)}</span></span><button class="icon" data-act="card-cut" data-id="${c.id}" aria-label="Delete card ${esc(c.q)}">${icon('trash')}</button></div>`).join('')}</section>` : ''}`;
    if (d) $('cardForm').onsubmit = async e => {
      e.preventDefault();
      const add = $('cardText').value.split('\n').map(l => l.split('::').map(s => s.trim())).filter(p => p[0] && p[1]).map(([q, ...a]) => this.make(q.slice(0, 500), a.join(' :: ').slice(0, 1000)));
      if (!add.length) return toast('Write each card as question :: answer');
      if (await attempt(() => Store.save('decks', { ...d, cards: [...d.cards, ...add].slice(0, 500) }))) { toast(`${add.length} card${add.length === 1 ? '' : 's'} added`); this.render(); }
    };
  },
  async cut(id) { const d = DB.decks.find(x => x.id === this.sel); if (await attempt(() => Store.save('decks', { ...d, cards: d.cards.filter(c => c.id !== id) }))) toast('Card deleted', 'Undo', async () => { await attempt(() => Store.save('decks', d)); App.render(); }); this.render(); },
  create() { openForm({ title: 'New deck', save: 'Create', body: '<label>Deck name<input name="title" id="dTitle" maxlength="200" required></label>', onSave: async v => { if (!v.title.trim()) return 'Give the deck a name.'; this.sel = (await Store.save('decks', { title: v.title.trim(), cards: [] })).id; } }); }
};
document.addEventListener('keydown', e => { if (App.page() !== 'cards' || !Cards.run || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || document.querySelector('dialog[open]')) return; const g = { 1: 0, 2: 1, 3: 2 }[e.key]; if (g !== undefined) Cards.grade(g); });
