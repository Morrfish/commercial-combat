/* Combat Codex - browse every card by category. Reads the game's own card data, so it never
 * goes out of date. On the same address as the game it can also show which cards you own. */
(function () {
  'use strict';
  const D = window.CC_DATA, $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const CATS = ['Animal', 'Human', 'Magic', 'Shadow', 'Legendary', 'Modifier'];
  const TIMING = {
    Action: 'Use in your Prepare step', Either: 'Use in Prepare, while attacking, or as your response',
    Response: 'Use only as your response', Attack: 'Use while you are attacking', 'After attack': 'Use after your attack resolves'
  };
  const T_ORDER = Object.keys(TIMING);
  const CARDS = D.characters.map(c => ({
    id: c.id, name: c.name, cat: c.category, cost: c.purchase_cost, atk: c.attack, def: c.printed_defense, timing: c.timing,
    special: c.special_name, plus: c.special_cost, text: c.effect, once: c.once_per_game
  })).concat(D.modifiers.map(m => ({
    id: m.id, name: m.name, cat: 'Modifier', cost: m.cost, timing: m.timing, text: m.card_effect,
    bonus: m.special_bonus && m.special_bonus !== 'None' ? m.special_bonus : '', partner: m.paired_character
  })));
  const BY = {}, CHAR_BY_NAME = {};
  CARDS.forEach(c => { BY[c.id] = c; c.find = `${c.id} ${c.name} ${c.special || ''} ${c.text} ${c.bonus || ''}`.toLowerCase(); if (c.cat !== 'Modifier') CHAR_BY_NAME[c.name] = c; });
  const MAX = k => Math.max(...CARDS.map(c => c[k] || 0));
  const MAX_ATK = MAX('atk'), MAX_DEF = MAX('def');
  const emblem = cat => cat === 'Modifier' ? '../assets/ui-modifier.webp' : `../assets/emblems/${cat.toLowerCase()}.webp`;
  const plural = cat => cat === 'Human' ? 'Humans' : cat === 'Animal' ? 'Animals' : cat === 'Modifier' ? 'Modifiers' : cat;

  let owned = null;
  try { const p = JSON.parse(localStorage.getItem('cc-profile-v1')); if (p && p.owned && Object.keys(p.owned).length) owned = p.owned; } catch (e) { /* no save here */ }
  if (owned) $('mineWrap').hidden = false;

  let cat = 'All', picked = null, order = [];

  function renderCats() {
    const nav = $('cats'); nav.innerHTML = '';
    for (const c of ['All'].concat(CATS)) {
      const n = c === 'All' ? CARDS.length : CARDS.filter(x => x.cat === c).length;
      const b = document.createElement('button'); b.className = 'cat c-' + c; b.setAttribute('aria-pressed', String(cat === c));
      b.innerHTML = (c === 'All' ? '' : `<img src="${emblem(c)}" alt="">`) + `<span>${c === 'All' ? 'All cards' : plural(c)}</span> <b>${n}</b>`;
      b.onclick = () => { cat = c; renderCats(); renderList(); scrollTo(0, 0); };
      nav.appendChild(b);
    }
  }

  function matches() {
    const words = $('q').value.trim().toLowerCase().split(/\s+/).filter(Boolean), s = $('sort').value;
    const a = CARDS.filter(c => (cat === 'All' || c.cat === cat) && words.every(w => c.find.includes(w)) && !($('mine').checked && !(owned[c.id] > 0)));
    if (s === 'name') a.sort((x, y) => x.name.localeCompare(y.name));
    if (s === 'cost') a.sort((x, y) => x.cost - y.cost);
    if (s === 'atk' || s === 'def') a.sort((x, y) => (y[s] || 0) - (x[s] || 0));
    return a;
  }

  function group(title, img, cls, cards, sub) {
    const sec = document.createElement('section'); sec.className = 'group ' + cls;
    sec.innerHTML = `<h2>${img ? `<img src="${img}" alt="">` : ''}${esc(title)} <span>${cards.length}</span>${sub ? `<small>${esc(sub)}</small>` : ''}</h2>`;
    const g = document.createElement('div'); g.className = 'grid';
    for (const c of cards) {
      const b = document.createElement('button'); b.className = 'card'; b.dataset.id = c.id;
      b.innerHTML = `<img src="../cards/${c.id}.webp" alt="" width="600" height="840" loading="lazy" decoding="async">` +
        `<span class="cap"><i>${c.id}</i>${esc(c.name)}</span>` + (owned && owned[c.id] > 0 ? '<span class="own">Owned</span>' : '');
      b.onclick = () => pick(c.id, true);
      g.appendChild(b); order.push(c.id);
    }
    sec.appendChild(g); $('list').appendChild(sec);
  }

  function renderList() {
    const a = matches(); order = []; $('list').innerHTML = '';
    for (const c of CATS) {
      const mine = a.filter(x => x.cat === c); if (!mine.length) continue;
      if (c === 'Modifier' && $('sort').value === 'num') {     // modifiers are sorted by when you play them
        for (const t of T_ORDER) { const m = mine.filter(x => x.timing === t); if (m.length) group(`${t} modifiers`, emblem(c), 'c-Modifier', m, TIMING[t]); }
      } else group(plural(c), emblem(c), 'c-' + c, mine);
    }
    if (!a.length) $('list').innerHTML = '<p class="none">No cards match. Try a different search or category.</p>';
    $('count').textContent = `${a.length} card${a.length === 1 ? '' : 's'}`;
    mark();
  }
  function mark() { document.querySelectorAll('.card').forEach(b => { if (b.dataset.id === picked) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }); }

  const bar = (label, v, max, cls) => `<div class="stat"><span>${label}</span><b>${v}</b><div class="bar"><div class="${cls}" style="width:${v / max * 100}%"></div></div></div>`;
  const mini = c => `<button class="mini" data-go="${c.id}"><img src="../cards/${c.id}.webp" alt=""><span>${esc(c.name)}</span></button>`;

  function pick(id, open) {
    const c = BY[id]; if (!c) return;
    picked = id;
    const isMod = c.cat === 'Modifier';
    const rel = isMod ? (CHAR_BY_NAME[c.partner] ? [CHAR_BY_NAME[c.partner]] : []) : CARDS.filter(m => m.partner === c.name);
    const v = $('viewer'); v.className = 'c-' + c.cat + (open || v.classList.contains('open') ? ' open' : '');
    v.innerHTML = `<div class="vbar"><button data-step="-1" aria-label="Previous card">‹</button><span>${c.id}</span><button data-step="1" aria-label="Next card">›</button><button class="close" aria-label="Close">✕</button></div>
      <div class="vbody"><img class="big" src="../cards/${c.id}.webp" alt="${esc(c.name)} card" width="600" height="840">
      <div class="info"><h2>${esc(c.name)}</h2>
      <p class="tags"><span class="tag main"><img src="${emblem(c.cat)}" alt="">${c.cat}</span><span class="tag">Costs ${c.cost} coins</span>${owned ? `<span class="tag">${owned[id] > 0 ? 'You own ' + owned[id] : 'Not collected yet'}</span>` : ''}</p>` +
      (isMod ? `<h3>Card Effect</h3><p>${esc(c.text)}</p>${c.bonus ? `<h3>Special Bonus</h3><p>${esc(c.bonus)}</p>` : ''}`
        : bar('Attack', c.atk, MAX_ATK, 'a') + bar('Defense', c.def, MAX_DEF, 'd') +
          `<h3>${esc(c.special)}</h3><p>${esc(c.text)}</p><p class="muted">Special costs ${c.plus} coin${c.plus === 1 ? '' : 's'}${c.once ? ', once per game' : ''}</p>`) +
      `<p class="muted"><b>${esc(c.timing)}:</b> ${esc(TIMING[c.timing] || '')}</p>` +
      (rel.length ? `<h3>${isMod ? 'Partner character' : 'Partner modifiers'}</h3><div class="minis">${rel.map(mini).join('')}</div>` : '') +
      '<p class="muted note">These are the current playtest rules. A few printed cards may show older wording.</p></div></div>';
    v.scrollTop = 0;
    v.querySelectorAll('[data-step]').forEach(b => { b.onclick = () => step(+b.dataset.step); });
    v.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => pick(b.dataset.go, true); });
    v.querySelector('.close').onclick = close;
    if (open) history.replaceState(null, '', '#' + id);
    document.body.classList.toggle('viewing', v.classList.contains('open'));
    mark();
  }
  function step(d) {
    if (!order.length) return;
    const i = order.indexOf(picked), id = order[i < 0 ? 0 : (i + d + order.length) % order.length];
    pick(id, true);
    const n = document.querySelector(`.card[data-id="${id}"]`); if (n) n.scrollIntoView({ block: 'nearest' });
  }
  function close() {
    $('viewer').classList.remove('open'); document.body.classList.remove('viewing');
    history.replaceState(null, '', location.pathname + location.search);
    const n = document.querySelector(`.card[data-id="${picked}"]`); if (n) n.focus();
  }

  $('q').oninput = renderList; $('sort').onchange = renderList; $('mine').onchange = renderList;
  addEventListener('keydown', e => {
    if (/INPUT|SELECT/.test(document.activeElement.tagName)) return;
    if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1); else if (e.key === 'Escape') close();
  });
  addEventListener('hashchange', () => pick(location.hash.slice(1), true));

  renderCats(); renderList();
  const start = location.hash.slice(1);
  if (BY[start]) pick(start, true); else pick('C001', false);
})();
