/* Hawke & Co Physiotherapy. All wording comes from hawkeandcophysio.com. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const BOOK = 'https://book.nookal.com/bookings/book/9dE4287f-0Fb8-E4F8-E36F-e089E343b9D7';
  const NOOKAL = BOOK + '/location/YFBSS';
  const TEAM = {
    anthony: { first: 'Anthony', name: 'Anthony Hawke', url: BOOK + '/practitioner/1', c: '#f6bb00', t: '#000', base: 'A sports physiotherapist with a Master in Sports Physiotherapy. His special interests are lower back pain and hamstring and thigh injuries in sport.' },
    james: { first: 'James', name: 'James Murphy', url: BOOK + '/practitioner/17', c: '#0099dc', t: '#000', base: 'Has a special interest in endurance sports and overload injuries.' },
    michelle: { first: 'Michelle', name: 'Michelle Lieu', url: BOOK + '/practitioner/15', c: '#ec0005', t: '#fff', base: 'Focuses on headache, migraine and upper limb care.' }
  };
  const link = id => (TEAM[id] ? TEAM[id].url : NOOKAL);
  $$('[data-nookal]').forEach(a => { a.href = link(a.dataset.nookal); });

  const REGIONS = [
    { id: 'head', label: 'Headache & migraine', who: 'michelle', list: ['Headache', 'Migraine', 'Watson Headache Approach'], why: 'Certified in the Watson Headache Approach, one of few in Adelaide.' },
    { id: 'shoulder', label: 'Shoulder', who: 'michelle', list: ['Shoulder instability', 'Rotator cuff related pain'], why: 'Clear education, gentle hands on care, and graded strength and mobility.' },
    { id: 'arm', label: 'Wrist & upper limb', who: 'michelle', list: ['Carpal tunnel syndrome', 'Upper limb care'], why: 'Clear education, gentle hands on care, and graded strength and mobility.' },
    { id: 'back', label: 'Lower back', who: 'anthony', list: ['Lower back pain'], why: 'Thorough assessment, clear education, manual therapy when useful, and strength based rehab.' },
    { id: 'thigh', label: 'Hamstring & thigh', who: 'anthony', list: ['Hamstring injuries in sport', 'Thigh injuries in sport'], why: 'Thorough assessment, clear education, manual therapy when useful, and strength based rehab.' },
    { id: 'leg', label: 'Overload injuries', who: 'james', list: ['Overload injuries', 'Endurance sports'], why: 'Works backwards through strength, mechanics, and training load.' },
    { id: 'postop', label: 'Post-surgical rehab', list: ['Goal-centred planning', 'Targeted movement and strength restoration', 'Education for recovery at home'], text: 'We provide a clear, personalised plan tailored to your surgery, lifestyle, and goals.' },
    { id: 'persistent', label: 'Chronic pain', list: ['Comprehensive assessments', 'Clear education', 'Personalised care plans'], text: 'We take the time to understand the full picture: physical, emotional, and lifestyle factors that might be contributing to your pain.' }
  ];
  const GOALS = [
    { label: 'Getting back to sport' }, { label: 'Returning to work' }, { label: 'Moving comfortably again' },
    { label: 'Strength training', who: 'anthony' }, { label: 'Endurance sports', who: 'james' }, { label: 'Not sure yet' }
  ];

  const track = window.track || (() => {});

  /* menu */
  const burger = $('#burger'), drawer = $('#drawer');
  const menu = o => { drawer.hidden = !o; burger.setAttribute('aria-expanded', o); burger.setAttribute('aria-label', o ? 'Close menu' : 'Open menu'); };
  burger.onclick = () => menu(drawer.hidden); drawer.onclick = e => { if (e.target.closest('a')) menu(false); };
  const links = $$('.nav__links a');
  const spy = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && links.forEach(a => a.classList.toggle('is-on', a.hash === '#' + e.target.id))), { rootMargin: '-45% 0px -50% 0px' });
  ['top', ...links.map(a => a.hash.slice(1))].forEach(id => { const t = document.getElementById(id); if (t) spy.observe(t); });
  $('#year').textContent = new Date().getFullYear();

  /* the three physios take turns in the big spot, lean with the pointer, and come forward when tapped */
  const crew = $('#crew'), cards = $$('.phys', crew);
  let lead = 0, still = calm, over = false, seen = true, holdTo = 0;
  const seat = () => cards.forEach((c, i) => { c.dataset.slot = (i - lead + 3) % 3; });
  seat();
  cards.forEach((c, i) => { $('.phys__hit', c).onclick = () => { lead = i; holdTo = Date.now() + 12000; seat(); if (document.activeElement === $('.phys__hit', c) || document.activeElement === document.body) $('.phys__book', c).focus({ preventScroll: true }); }; });
  crew.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') over = true; }); crew.addEventListener('pointerleave', () => { over = false; });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe(crew);
  setInterval(() => { if (still || over || !seen || document.hidden || Date.now() < holdTo || crew.querySelector(':focus-visible') || document.activeElement === $('#askText')) return; lead = (lead + 1) % 3; seat(); }, 4000);
  const bring = who => { const i = cards.findIndex(c => c.dataset.who === who); if (i > -1) { lead = i; holdTo = Date.now() + 12000; seat(); } };
  if (!calm && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const depth = [0.022, -0.034, 0.05]; let raf = 0;
    $('.hero').addEventListener('pointermove', e => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => {
      const dx = e.clientX - innerWidth / 2, dy = e.clientY - innerHeight / 2;
      const lean = (el, k) => { el.style.setProperty('--px', (dx * k).toFixed(1) + 'px'); el.style.setProperty('--py', (dy * k).toFixed(1) + 'px'); };
      cards.forEach(c => lean(c, depth[c.dataset.slot])); lean($('.crew__count'), -0.03);
    }); });
  }

  /* Google reviews: swipe, drag or use the arrows; they also move on by themselves */
  const revs = $('#revs'), row = $('#revRow'); let revOver = false, revHold = 0, revSeen = true, drag = null;
  const step = () => row.children[1].offsetLeft - row.children[0].offsetLeft;
  const slide = d => {
    const max = row.scrollWidth - row.clientWidth, at = Math.round(row.scrollLeft / step());
    const to = d > 0 && row.scrollLeft > max - 8 ? 0 : d < 0 && row.scrollLeft < 8 ? max : (at + d) * step();
    row.scrollTo({ left: Math.max(0, Math.min(max, to)), behavior: calm ? 'instant' : 'smooth' });
  };
  revs.onclick = e => { const b = e.target.closest('[data-rev]'); if (b) { revHold = Date.now() + 10000; slide(+b.dataset.rev); swiped('arrow'); } };
  row.onkeydown = e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); revHold = Date.now() + 10000; slide(e.key === 'ArrowRight' ? 1 : -1); swiped('keyboard'); } };
  const swiped = how => setTimeout(() => track('review_swipe', { how, showing: row.children[Math.min(row.children.length - 1, Math.round(row.scrollLeft / step()))].querySelector('b').textContent }), 700);
  let touchAt = 0, wheelT = 0;
  row.addEventListener('touchstart', () => { revHold = Date.now() + 12000; touchAt = row.scrollLeft; }, { passive: true });
  row.addEventListener('touchend', () => { const was = touchAt; setTimeout(() => { if (Math.abs(row.scrollLeft - was) > 40) swiped('swipe'); }, 300); }, { passive: true });
  row.addEventListener('wheel', e => { if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; revHold = Date.now() + 10000; clearTimeout(wheelT); wheelT = setTimeout(() => swiped('swipe'), 250); }, { passive: true });
  row.addEventListener('dragstart', e => e.preventDefault());
  row.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0) drag = { x: e.clientX, left: row.scrollLeft, moved: false }; });
  addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x; if (Math.abs(dx) > 5) { drag.moved = true; row.classList.add('is-drag'); } if (drag.moved) row.scrollLeft = drag.left - dx; });
  addEventListener('pointerup', e => {
    if (!drag) return; const { moved, x, left } = drag, dx = e.clientX - x; drag = null; if (!moved) return;
    revHold = Date.now() + 10000; row.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); }, { capture: true, once: true }); setTimeout(() => row.classList.remove('is-drag'), 450);
    const n = left / step() - dx / step(); row.scrollTo({ left: (dx < 0 ? Math.ceil(n - 0.15) : Math.floor(n + 0.15)) * step(), behavior: calm ? 'instant' : 'smooth' }); swiped('drag');
  });
  revs.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') revOver = true; }); revs.addEventListener('pointerleave', () => { revOver = false; });
  new IntersectionObserver(([e]) => { revSeen = e.isIntersecting; }, { threshold: 0.4 }).observe(row);
  setInterval(() => { if (!still && !revOver && !drag && revSeen && !document.hidden && Date.now() > revHold && !revs.contains(document.activeElement) && document.activeElement !== $('#askText')) slide(1); }, 5000);

  /* anatomy */
  const anat = $('#where'), stage = $('#stage'), panel = $('#panel'), list = $('#regions'), pins = $('#pins'), nameEl = $('#muscleName');
  let viewer = null, region = null, shown = '';
  const colour = r => (r.who ? TEAM[r.who].c : '#000');
  REGIONS.forEach(r => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.region = r.id; b.textContent = r.label; b.setAttribute('aria-pressed', 'false'); b.style.setProperty('--rc', colour(r)); list.append(b);
  });
  let wrote = '', loose = '', close = '';
  const esc = t => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const drawPanel = r => {
    const you = wrote ? `<p class="card__you">${esc(wrote)}</p>` : '';
    const find = '<button class="btn btn--line" data-find>Find the right clinician for you</button>';
    if (!r) { panel.innerHTML = `<div class="card card--idle"><div class="card__in"><h3>Not sure where to start?</h3><p>Two quick questions, then we’ll suggest who to see.</p></div><div class="card__do">${find}</div></div>`; return; }
    const p = loose ? null : TEAM[r.who];
    panel.innerHTML = `<div class="card${p ? '' : ' card--bare'}" style="--cc:${p ? p.c : '#000'}">${p ? `<div class="card__pic"><img src="assets/img/${r.who}-cut.webp" alt="" width="780" height="1000"></div>` : ''}
      <div class="card__in">${you}<h3>${loose || r.label}</h3>${loose ? '<p>Each client undergoes a personalised assessment, leading to a custom treatment plan.</p>' : `<p class="card__list">${r.list.join(', ')}</p><p>${p ? `<b>${p.name}.</b> ${r.why}` : r.text}</p>`}</div>
      <div class="card__do"><a class="btn btn--red" href="${p ? p.url : NOOKAL}" target="_blank" rel="noopener">${p ? 'Book with ' + p.first : 'Book now'}</a>${p ? '' : find}</div></div>`;
  };
  const pick = (id, { how = 'list', text = '', as = '', view = '' } = {}) => {
    wrote = text; loose = as; close = view || id;
    region = REGIONS.find(r => r.id === id) || null;
    if (region) track('body_area', { area: loose || region.label, how });
    $$('button', list).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.region === id && !loose)));
    anat.classList.toggle('has-region', !!region); anat.classList.toggle('is-close', !!region && !['leg', 'postop', 'persistent'].includes(close)); drawPanel(region); $$('[data-turn]').forEach(b => b.setAttribute('aria-pressed', 'false'));
    if (viewer) { region ? viewer.select(close) : viewer.reset(); }
  };
  anat.addEventListener('click', e => {
    const r = e.target.closest('[data-region]');
    if (r) { if (r.getAttribute('aria-pressed') === 'true') return pick(null); pick(r.dataset.region); if (innerWidth <= 1040) toBody(); return; }
    const l = e.target.closest('[data-layer]'); if (l) { $$('[data-layer]').forEach(b => b.setAttribute('aria-pressed', String(b === l))); viewer && viewer.setLayer(l.dataset.layer); return; }
    const t = e.target.closest('[data-turn]'); if (t) { $$('[data-turn]').forEach(b => b.setAttribute('aria-pressed', String(b === t))); viewer && viewer.turn(t.dataset.turn); }
  });
  function toBody() {
    const spot = () => (innerWidth > 1040 ? anat : stage).getBoundingClientRect().top + scrollY - $('#nav').offsetHeight - (innerWidth > 1040 ? 0 : 8);
    let moved = false; const mine = () => { moved = true; };
    ['wheel', 'touchmove'].forEach(ev => addEventListener(ev, mine, { once: true, passive: true }));
    scrollTo({ top: spot(), behavior: calm ? 'instant' : 'smooth' });
    // a busy phone can drop the smooth scroll, so make sure we arrive
    setTimeout(() => { if (!moved && Math.abs(scrollY - spot()) > 30) scrollTo({ top: spot(), behavior: 'instant' }); }, 1600);
  }
  drawPanel(null);

  /* the phone bar steps aside while the same two buttons are on screen, and comes back once they are gone */
  const dock = $('#dock'), onScreen = new Set();
  const setDock = () => dock.classList.toggle('is-away', onScreen.size > 0);
  const pairs = new IntersectionObserver(es => { es.forEach(e => { if (e.isIntersecting) onScreen.add(e.target); else onScreen.delete(e.target); }); setDock(); }, { rootMargin: '-66px 0px 0px' });
  $$('.fork').forEach(f => pairs.observe(f));
  let cardPair = null;
  new MutationObserver(() => {
    if (cardPair) { pairs.unobserve(cardPair); onScreen.delete(cardPair); }
    const d = $('.card__do', panel); cardPair = d && $('a', d) ? d : null;
    if (cardPair) pairs.observe(cardPair); else setDock();
  }).observe(panel, { childList: true });
  // on phones the body gives up just enough height for the whole card, booking button included, to fit under it
  new ResizeObserver(() => anat.style.setProperty('--cardh', panel.offsetHeight + 'px')).observe(panel);

  if (matchMedia('(hover: hover)').matches) {
    let t = 0; const lean = id => { clearTimeout(t); t = setTimeout(() => viewer && viewer.hint(id), id ? 110 : 350); };
    list.addEventListener('pointerover', e => { const b = e.target.closest('[data-region]'); if (b) lean(b.dataset.region); });
    list.addEventListener('pointerleave', () => lean(null));
  }
  const load = async () => {
    try {
      const { mountAnatomy } = await import('./anatomy.js?v=12');
      viewer = mountAnatomy({
        stage, reduceMotion: calm,
        onReady() { anat.classList.add('is-live'); if (region) viewer.select(close); },
        onProgress(k) { $('#load').textContent = `Loading 3D anatomy ${Math.min(99, Math.round(k * 100))}%`; },
        onFail() { $('#load').remove(); $('.anat__tools').remove(); $('.anat__sub').textContent = 'Choose an area to see who can help.'; },
        onName(n) { if (n !== shown) { shown = n; nameEl.textContent = n || ''; } },
        onPick(id) {
          const was = close;
          if (id === 'lower') { if (close !== 'lower') pick('leg', { as: 'Lower leg', view: 'lower', how: '3d body' }); } else if (id && (!region || region.id !== id)) pick(id, { how: '3d body' });
          if (close !== was && innerWidth <= 1040 && panel.getBoundingClientRect().bottom > innerHeight) toBody();
        }
      });
    } catch (e) { $('#load')?.remove(); }
  };
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); load(); } }, { rootMargin: '900px' }).observe(anat);

  /* "What's wrong?" box: matches the words on this device; track.js decides if anything is reported */
  const ask = $('#ask'), box = $('#askText'), say = $('#askSay');
  const show3d = (id, as, text, view, how) => {
    const r = REGIONS.find(x => x.id === id); if (r && r.who && !as) bring(r.who);
    pick(id, { text, as, view, how }); say.hidden = true;
    toBody();
  };
  const reply = (html, stop) => { say.className = 'ask__say' + (stop ? ' ask__say--stop' : ''); say.innerHTML = html; say.hidden = false; };
  const choices = list => `<div class="ask__pick">${list.map(h => `<button type="button" data-go="${h.id}" data-as="${h.as || ''}" data-view="${h.view || ''}">${h.name}</button>`).join('')}</div>`;
  const grow = () => { box.style.height = 'auto'; box.style.height = box.scrollHeight + 4 + 'px'; };
  box.oninput = () => { grow(); say.hidden = true; };
  box.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask.requestSubmit(); } };
  let timer = 0;
  $('#askChips').onclick = e => { const b = e.target.closest('button'); if (!b) return; clearTimeout(timer); const h = window.readProblem(b.textContent).hits[0]; show3d(h.id, h.as, '', h.view, 'quick option'); };
  ask.onsubmit = e => {
    e.preventDefault(); clearTimeout(timer); const text = box.value.trim(); if (!text) { box.focus(); return; }
    const m = window.readProblem(text);
    // someone in crisis or needing 000: count it, but never keep their words
    track('pain_search', m.urgent ? { result: m.urgent === 'mind' ? 'lifeline shown' : '000 shown' } : { words: text, result: m.hits.length === 1 ? 'matched' : m.hits.length ? 'several' : 'no match', areas: m.hits.map(h => h.name).join(', ') });
    if (m.urgent) return reply(m.urgent === 'mind' ? 'Please talk to someone now. Call Lifeline on <a href="tel:131114">13 11 14</a>, or <a href="tel:000">000</a> if you’re in danger.' : 'That can need a doctor straight away. If it’s happening now, call <a href="tel:000">000</a>. For health advice any time, call healthdirect on <a href="tel:1800022222">1800 022 222</a>.', true);
    if (m.hits.length === 1) { const h = m.hits[0]; box.blur(); reply(`${h.name}. Taking you there now.`); timer = setTimeout(() => show3d(h.id, h.as, text, h.view, 'search'), calm ? 0 : 750); return; }
    reply((m.hits.length ? 'Which one is bothering you most?' : 'Where do you feel it most?') + choices(m.hits.length ? m.hits.slice(0, 4) : REGIONS.slice(0, 6).map(r => ({ id: r.id, name: r.label }))));
  };
  say.onclick = e => { const b = e.target.closest('[data-go]'); if (b) show3d(b.dataset.go, b.dataset.as, box.value.trim(), b.dataset.view, 'search choice'); };

  /* puzzle */
  const puzzle = $('#puzzle');
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { puzzle.classList.add('is-in'); o.disconnect(); } }, { threshold: 0.45 }).observe(puzzle);
  $$('#pieceList [data-piece]').forEach(d => { d.onpointerenter = () => { puzzle.dataset.on = d.dataset.piece; }; d.onpointerleave = () => { delete puzzle.dataset.on; }; });

  /* find the right clinician: two questions, then a suggestion */
  const dlg = $('#find'), body = $('#findBody'); let q = {}, back = null;
  const head = (step, t) => `<p class="find__step">${step}</p><h2 id="findTitle" tabindex="-1">${t}</h2>`;
  const show = html => { body.innerHTML = html; dlg.scrollTop = 0; $('h2', body).focus({ preventScroll: true }); };
  const ask1 = () => show(head('Question 1 of 2', 'What’s bothering you?') + `<div class="opts">${[...REGIONS, { id: 'none', label: 'Not sure, or something else' }].map(r => `<button data-a1="${r.id}">${r.label}</button>`).join('')}</div>`);
  const ask2 = () => show(head('Question 2 of 2', 'What do you want to get back to?') + `<div class="opts">${GOALS.map((g, i) => `<button data-a2="${i}">${g.label}</button>`).join('')}</div><button class="find__back" data-back="1">Back</button>`);
  const result = () => {
    const r = REGIONS.find(x => x.id === q.r), g = GOALS[q.g], id = (r && r.who) || g.who;
    const why = id && (r && r.who === id ? r.why : TEAM[id].base);
    track('finder_result', { problem: r ? r.label : 'not sure', goal: g.label, physio: id ? TEAM[id].first : 'any' });
    const rest = Object.keys(TEAM).filter(k => k !== id).map(k => `<a href="${TEAM[k].url}" target="_blank" rel="noopener"><b>${TEAM[k].name}</b>${TEAM[k].base}</a>`).join('');
    show(id ? head('Our suggestion', `Start with ${TEAM[id].first}.`) + `<div class="match"><div class="match__top" style="--c:${TEAM[id].c};--t:${TEAM[id].t}"><img src="assets/img/${id}-cut.webp" alt="" width="780" height="1000"><div><h3>${TEAM[id].name}</h3><p>${why}</p><a class="btn btn--black" href="${TEAM[id].url}" target="_blank" rel="noopener">Book with ${TEAM[id].first}</a></div></div><div class="match__rest">${rest}</div></div><button class="find__back" data-back="2">Back</button>`
      : head('Our suggestion', 'Any of our physios can start you off.') + `<p style="margin:14px 0 18px">Each client undergoes a personalised assessment, leading to a custom treatment plan.</p><a class="btn btn--red btn--lg" href="${NOOKAL}" target="_blank" rel="noopener">See all physios and times</a><div class="match__rest" style="margin-top:20px">${rest}</div><button class="find__back" data-back="2">Back</button>`);
  };
  document.addEventListener('click', e => {
    const f = e.target.closest('[data-find]'); if (!f) return;
    back = f; menu(false); q = {}; dlg.showModal(); document.documentElement.style.overflow = 'hidden';
    if (region && !loose && f.closest('#panel')) { q.r = region.id; ask2(); } else ask1();
  });
  dlg.addEventListener('click', e => {
    if (e.target === dlg || e.target.closest('#findClose')) return dlg.close();
    const a = e.target.closest('[data-a1]'), b = e.target.closest('[data-a2]'), k = e.target.closest('[data-back]');
    if (a) { q.r = a.dataset.a1; ask2(); } else if (b) { q.g = +b.dataset.a2; result(); } else if (k) { k.dataset.back === '1' ? ask1() : ask2(); }
  });
  dlg.addEventListener('close', () => { document.documentElement.style.overflow = ''; if (back && document.contains(back)) back.focus({ preventScroll: true }); });

  /* film: some phones block autoplay, so it also starts on the first tap or scroll. One button stops the film and the cards. */
  const film = $('#film'), fp = $('#filmPause');
  const sync = () => { fp.textContent = still ? 'Play movement' : 'Pause movement'; crew.classList.toggle('is-still', still); };
  const go = () => { if (!still && film.paused) film.play().catch(() => {}); };
  film.muted = true;
  fp.onclick = () => { still = !still; still ? film.pause() : go(); sync(); };
  if (calm) { film.removeAttribute('autoplay'); film.pause(); } else go();
  ['pointerup', 'keydown', 'scroll'].forEach(ev => addEventListener(ev, e => { if (!fp.contains(e.target)) go(); }, { passive: true }));
  new IntersectionObserver(([e]) => { e.isIntersecting ? go() : film.pause(); }).observe($('.hero'));
  sync();

  /* things appear one at a time as you scroll to them; quotes come a beat after what leads into them */
  if (!calm) {
    const small = matchMedia('(max-width:860px)'), queue = []; let timer = 0, last = -1e4, soon = null;
    const gap = el => el.matches('blockquote,.revs') ? (small.matches ? 700 : 380) : el.matches('.qa,.values li,.sci a') ? 130 : small.matches ? 360 : 170;
    const show = el => { if (el.dataset.up) return; el.dataset.up = 1; eye.unobserve(el); el.classList.add('is-up'); setTimeout(() => el.classList.remove('rise', 'is-up'), 900); };
    const step = () => {
      timer = 0; queue.sort((x, y) => x.nth - y.nth);
      // anything already near the top of the screen or past it is shown at once: nobody waits to read what they've reached
      for (let i = queue.length; i--;) if (queue[i].dataset.up || queue[i].getBoundingClientRect().top < innerHeight * 0.42) show(queue.splice(i, 1)[0]);
      if (!queue.length) return;
      const left = last + gap(queue[0]) - performance.now();
      if (left <= 0) { show(queue.shift()); last = performance.now(); }
      if (queue.length) timer = setTimeout(step, Math.max(30, left > 0 ? left : gap(queue[0])));
    };
    const add = els => { els.forEach(el => { if (!queue.includes(el)) queue.push(el); }); clearTimeout(timer); clearTimeout(soon); soon = setTimeout(step, 20); };
    const eye = new IntersectionObserver(es => { const now = es.filter(e => e.isIntersecting).map(e => e.target); if (now.length) add(now); }, { rootMargin: '99999px 0px -14% 0px' });
    const all = $$('.revs,.motion__say>h2,.motion__say>p,.values li,.motion__vid img,.team .head>*,.bio>img,.bio>div>*,.pieces__in h2,.pieces__list>div,.frus h2,.frus article>*,.first__pic img,.first h2,.first li,.first li p,.first .btn,.say__box>h2,.say__box>blockquote,.say__by,.say__box li,.faq h2,.sci>*,.qa,.visit h2,.visit dl>div');
    all.forEach((el, i) => { el.nth = i; el.classList.add('rise'); eye.observe(el); });
    new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); add(all.filter(el => !el.dataset.up)); } }).observe($('.foot'));
    document.addEventListener('focusin', e => all.forEach(el => { if (el.contains(e.target) || e.target.contains(el)) show(el); }));
    addEventListener('beforeprint', () => all.forEach(show));
  }

  const top = () => scrollTo({ top: 0, behavior: 'instant' });
  if (!location.hash) { top(); addEventListener('pageshow', top); }
})();
