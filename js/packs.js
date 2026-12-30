/* Commercial Combat - the Store and the pack-opening screen (free Starter Packs and
 * store packs bought with earned Ad Bucks; nothing here uses real money). */
(function () {
  'use strict';
  const Pr = window.CCProfile; const { face, detailHTML, esc } = window.CCCards;
  const $ = id => document.getElementById(id);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let opening = false;
  let fromStore = false;

  // ---------------- store ----------------
  function showStore() { fromStore = false; window.CCNav.show('store'); renderStore(); }
  function renderStore() {
    $('storeBucks').textContent = Pr.data.adBucks;
    const g = $('storeGrid'); g.innerHTML = '';
    for (const d of Pr.PACKS) {
      const have = Pr.data.packs[d.id] || 0, short = d.price - Pr.data.adBucks;
      const what = d.cat ? `At least <b>${d.min} ${d.cat}</b> character${d.min > 1 ? 's' : ''}. The rest can be anything.` : 'Any category. Every card has the same chance.';
      const leg = d.cat === 'Legendary' ? 'Legendary guaranteed' : `Legendary chance: ${(Pr.legendaryChance(d.id) * 100).toFixed(1)}%`;
      const n = document.createElement('div'); n.className = 'storepack' + (d.cat ? ' f-' + d.cat : '');
      n.innerHTML = `<img src="${CCA(`assets/pack-${d.id}.webp`)}" alt=""><div class="spinfo"><h3>${esc(d.name)}</h3>` +
        `<p>3 characters + 2 modifiers</p><p>${what}</p><p class="odds">${leg}</p></div><div class="spbtns"></div>`;
      const box = n.querySelector('.spbtns');
      const buy = addBtn(box, '', 'small', () => { if (Pr.buyPack(d.id)) { renderStore(); window.CCNav.toast(`${d.name} bought. Press Open to tear it open.`); } });
      buy.innerHTML = short > 0 ? `Need ${short} more` : `Buy <img src="${CCA('assets/currency-ad-bucks-64.webp')}" alt="Ad Bucks">${d.price}`;
      buy.disabled = short > 0; buy.title = `${d.name}: ${d.price} Ad Bucks`;
      if (short > 0) box.insertAdjacentHTML('afterbegin', `<span class="spprice"><img src="${CCA('assets/currency-ad-bucks-64.webp')}" alt="Ad Bucks">${d.price}</span>`);
      if (have) addBtn(box, `Open (${have})`, 'small alt', () => sealed(d));
      g.appendChild(n);
    }
  }
  function sealed(d) { fromStore = true; window.CCNav.show('packs'); renderSealed(d); }
  function renderSealed(d) {
    clear(); $('packTitle').textContent = d.name;
    packOnStage(`assets/pack-${d.id}.webp`, d.name, pack => open(() => Pr.openPack(d.id), pack, d));
  }
  function back() { if (opening) return; if (fromStore) showStore(); else window.CCNav.home(); }

  // ---------------- opening ----------------
  function clear() {
    $('packStage').innerHTML = ''; $('packStage').style.display = '';
    $('packReveal').innerHTML = ''; $('packReveal').style.flex = ''; $('packFoot').innerHTML = '';
    $('packDetail').innerHTML = '<p class="muted">Flip a card to read it here.</p>';
  }
  function packOnStage(img, label, fn) {
    const pack = document.createElement('div'); pack.className = 'pack';
    pack.innerHTML = `<img class="pack-body" src="${CCA(img)}" alt="${esc(label)}"><img class="pack-strip" src="${CCA(`assets/pack-torn-top-strip.webp`)}" alt="">`;
    pack.title = 'Click to open'; pack.onclick = () => fn(pack);
    $('packStage').appendChild(pack);
    $('packStage').insertAdjacentHTML('beforeend', '<p class="pack-hint">Click the pack to tear it open</p>');
  }

  function show() {
    fromStore = false;
    window.CCNav.show('packs');
    renderIdle();
  }
  function nextIndex() { return Pr.data.starterOpened.findIndex(x => !x); }

  function renderIdle() {
    const i = nextIndex();
    const stage = $('packStage'); const foot = $('packFoot');
    clear();
    if (i < 0) {
      stage.innerHTML = `<div class="pack-done"><h2>Both Starter Packs Opened!</h2><p>Your first deck is ready: 12 characters and 12 modifiers.</p></div>`;
      addBtn(foot, 'Go to The Showroom', '', () => window.CCShowroom.show());
      addBtn(foot, 'Quick Combat', 'danger', () => window.CCNav.quick());
      return;
    }
    $('packTitle').textContent = `Starter Pack ${i + 1} of ${Pr.data.starterOpened.length}`;
    packOnStage('assets/pack-starter.webp', 'Starter Pack', pack => open(() => Pr.openStarter(i), pack, null, i));
  }
  function addBtn(box, label, cls, fn) { const b = document.createElement('button'); b.className = 'btn ' + cls; b.textContent = label; b.onclick = fn; box.appendChild(b); return b; }

  async function open(take, pack, def, i) {   // def = store pack, or null for Starter Pack i
    if (opening) return; opening = true;
    const got = take();
    if (!got) { opening = false; return def ? showStore() : renderIdle(); }
    pack.classList.add('tearing');
    await sleep(700);
    pack.classList.add('gone');
    const hint = document.querySelector('.pack-hint'); if (hint) hint.remove();
    await sleep(250);
    $('packStage').innerHTML = ''; $('packStage').style.display = 'none';
    const reveal = $('packReveal'); reveal.innerHTML = ''; reveal.style.flex = '1';
    const ids = got.characters.concat(got.modifiers);
    const slots = [];
    const rows = [document.createElement('div'), document.createElement('div')];
    rows.forEach(r => { r.className = 'reveal-row'; reveal.appendChild(r); });
    ids.forEach((id, k) => {
      const wrap = document.createElement('div'); wrap.className = 'flip'; wrap.style.animationDelay = (k * 60) + 'ms';
      const inner = document.createElement('div'); inner.className = 'flip-inner';
      const back = face(id, { back: true }); back.classList.add('flip-back');
      const front = face(id); front.classList.add('flip-front');
      if (def) {
        const c = Pr.data.owned[id];
        front.insertAdjacentHTML('beforeend', got.isNew.includes(id) ? '<div class="newtag">NEW</div>' : `<div class="newtag dup">You have ${c}</div>`);
      }
      inner.append(back, front); wrap.appendChild(inner);
      wrap.onclick = () => { wrap.classList.add('flipped'); $('packDetail').innerHTML = detailHTML(id); };
      rows[k < got.characters.length ? 0 : 1].appendChild(wrap); slots.push(wrap);
    });
    const foot = $('packFoot'); foot.innerHTML = '';
    addBtn(foot, 'Reveal All', 'alt', async () => { for (const s of slots) { if (!s.classList.contains('flipped')) { s.classList.add('flipped'); await sleep(90); } } });
    if (def) {
      const left = Pr.data.packs[def.id] || 0;
      if (left) addBtn(foot, `Open another (${left})`, '', () => renderSealed(def));
      addBtn(foot, 'Back to Store', left ? 'ghost' : '', showStore);
      addBtn(foot, 'The Showroom', 'ghost', () => window.CCShowroom.show());
      $('packTitle').textContent = `${def.name}: 3 characters + 2 modifiers`;
    } else {
      addBtn(foot, nextIndex() >= 0 ? 'Next Pack' : 'Done', '', () => { slots.forEach(s => s.classList.add('flipped')); renderIdle(); });
      $('packTitle').textContent = `Starter Pack ${i + 1}: 6 characters + 6 modifiers`;
    }
    opening = false;
  }

  window.CCPacks = { show, showStore, back };
})();
