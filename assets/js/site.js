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

  /* anatomy */
  const anat = $('#where'), stage = $('#stage'), panel = $('#panel'), list = $('#regions'), pins = $('#pins'), nameEl = $('#muscleName');
  let viewer = null, region = null, shown = '';
  const colour = r => (r.who ? TEAM[r.who].c : '#000');
  REGIONS.forEach(r => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.region = r.id; b.textContent = r.label; b.setAttribute('aria-pressed', 'false'); b.style.setProperty('--rc', colour(r)); list.append(b);
    if (r.who) { const d = document.createElement('div'); d.className = 'pin'; d.dataset.pin = r.id; d.style.setProperty('--rc', colour(r)); d.hidden = true; d.innerHTML = `<button type="button" data-region="${r.id}" aria-label="${r.label}" title="${r.label}"></button>`; pins.append(d); }
  });
  let wrote = '', loose = '';
  const esc = t => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const drawPanel = r => {
    const you = wrote ? `<p class="card__you">${esc(wrote)}</p>` : '';
    if (r && loose) { panel.innerHTML = `<div class="card"><div class="card__in">${you}<h3>${loose}</h3><p style="margin-top:8px">Each client undergoes a personalised assessment, leading to a custom treatment plan.</p><a class="btn btn--red" href="${NOOKAL}" target="_blank" rel="noopener">Book now</a><button class="card__alt" data-find>Find the right clinician for you</button></div></div>`; return; }
    if (!r) { panel.innerHTML = `<div class="card"><div class="card__in"><h3>Not sure where to start?</h3><p style="margin-top:8px">Two quick questions, then we’ll suggest who to see.</p><button class="btn btn--red" data-find>Find the right clinician for you</button></div></div>`; return; }
    const p = TEAM[r.who];
    panel.innerHTML = `<div class="card" style="--cc:${p ? p.c : '#000'};--ct:${p ? p.t : '#fff'}">
      ${p ? `<div class="card__who"><img src="assets/img/${r.who}-cut.webp" alt="" width="780" height="1000"><div><b>${p.name}</b><span>${r.why}</span></div></div>` : ''}
      <div class="card__in">${you}<h3>${r.label}</h3><ul>${r.list.map(x => `<li>${x}</li>`).join('')}</ul>${r.text ? `<p>${r.text}</p>` : ''}
      <a class="btn btn--red" href="${link(r.who)}" target="_blank" rel="noopener">${p ? 'Book with ' + p.first : 'Book now'}</a>
      ${p ? '' : '<button class="card__alt" data-find>Find the right clinician for you</button>'}</div></div>`;
  };
  const pick = (id, { from3d = false, text = '', as = '' } = {}) => {
    wrote = text; loose = as;
    region = REGIONS.find(r => r.id === id) || null;
    $$('button', list).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.region === id)));
    anat.classList.toggle('has-region', !!region); drawPanel(region);
    if (viewer) { region ? viewer.select(id) : viewer.reset(); }
    if (region && !from3d) { const b = $(`[data-region="${id}"]`, list); if (b && list.scrollWidth > list.clientWidth) list.scrollTo({ left: b.offsetLeft - 24, behavior: calm ? 'auto' : 'smooth' }); }
  };
  anat.addEventListener('click', e => {
    const r = e.target.closest('[data-region]'); if (r) return pick(r.dataset.region);
    const l = e.target.closest('[data-layer]'); if (l) { $$('[data-layer]').forEach(b => b.setAttribute('aria-pressed', String(b === l))); viewer && viewer.setLayer(l.dataset.layer); return; }
    const t = e.target.closest('[data-turn]'); if (t) { t.dataset.turn === 'reset' ? pick(null) : viewer && viewer.turn(t.dataset.turn); }
  });
  drawPanel(null);
  const load = async () => {
    try {
      const { mountAnatomy } = await import('./anatomy.js?v=4');
      viewer = mountAnatomy({
        stage, reduceMotion: calm, getInset: () => (innerWidth > 1040 ? Math.max(0, stage.getBoundingClientRect().right - panel.getBoundingClientRect().left) : 0),
        onReady() { anat.classList.add('is-live'); $$('.pin').forEach(p => { p.hidden = false; }); viewer.setPins($$('.pin')); if (region) viewer.select(region.id); },
        onProgress(k) { $('#load').textContent = `Loading 3D anatomy ${Math.min(99, Math.round(k * 100))}%`; },
        onFail() { $('#load').remove(); $('.anat__tools').remove(); $('.anat__sub').textContent = 'Choose an area to see who can help.'; },
        onName(n) { if (n !== shown) { shown = n; nameEl.textContent = n || ''; } },
        onPick(id) { if (id && (!region || region.id !== id)) pick(id, { from3d: true }); }
      });
    } catch (e) { $('#load')?.remove(); }
  };
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); load(); } }, { rootMargin: '900px' }).observe(anat);

  /* "What's wrong?" box: reads the words on this device only and sends nothing anywhere */
  const ask = $('#ask'), box = $('#askText'), say = $('#askSay');
  const show3d = (id, as, text) => {
    const r = REGIONS.find(x => x.id === id); if (r && r.who && !as) bring(r.who);
    pick(id, { text, as }); say.hidden = true;
    const spot = () => (innerWidth > 1040 ? anat : stage).getBoundingClientRect().top + scrollY - $('#nav').offsetHeight - (innerWidth > 1040 ? 0 : 8);
    let moved = false; const mine = () => { moved = true; };
    ['wheel', 'touchmove'].forEach(ev => addEventListener(ev, mine, { once: true, passive: true }));
    scrollTo({ top: spot(), behavior: calm ? 'instant' : 'smooth' });
    // a busy phone can drop the smooth scroll, so make sure we arrive
    setTimeout(() => { if (!moved && Math.abs(scrollY - spot()) > 30) scrollTo({ top: spot(), behavior: 'instant' }); }, 1600);
  };
  const reply = (html, stop) => { say.className = 'ask__say' + (stop ? ' ask__say--stop' : ''); say.innerHTML = html; say.hidden = false; };
  const choices = list => `<div class="ask__pick">${list.map(h => `<button type="button" data-go="${h.id}" data-as="${h.as || ''}">${h.name}</button>`).join('')}</div>`;
  const grow = () => { box.style.height = 'auto'; box.style.height = box.scrollHeight + 4 + 'px'; };
  box.oninput = grow;
  box.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask.requestSubmit(); } };
  let timer = 0;
  ask.onsubmit = e => {
    e.preventDefault(); clearTimeout(timer); const text = box.value.trim(); if (!text) { box.focus(); return; }
    const m = window.readProblem(text);
    if (m.urgent) return reply(m.urgent === 'mind' ? 'Please talk to someone now. Call Lifeline on <a href="tel:131114">13 11 14</a>, or <a href="tel:000">000</a> if you’re in danger.' : 'That can need a doctor straight away. If it’s happening now, call <a href="tel:000">000</a>. For health advice any time, call healthdirect on <a href="tel:1800022222">1800 022 222</a>.', true);
    if (m.hits.length === 1) { const h = m.hits[0]; box.blur(); reply(`${h.name}. Taking you there now.`); timer = setTimeout(() => show3d(h.id, h.as, text), calm ? 0 : 750); return; }
    reply((m.hits.length ? 'Which one is bothering you most?' : 'Where do you feel it most?') + choices(m.hits.length ? m.hits.slice(0, 4) : REGIONS.slice(0, 6).map(r => ({ id: r.id, name: r.label }))));
  };
  say.onclick = e => { const b = e.target.closest('[data-go]'); if (b) show3d(b.dataset.go, b.dataset.as, box.value.trim()); };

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

  const top = () => scrollTo({ top: 0, behavior: 'instant' });
  if (!location.hash) { top(); addEventListener('pageshow', top); }
})();
