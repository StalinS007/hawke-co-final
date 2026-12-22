/* Visitor tracking.
   Put the clinic's Google Analytics ID (G-XXXXXXXXXX) in GA_ID to switch it on, and update the wording in privacy.html the same day (it says nothing is sent or saved).
   While GA_ID is empty, events stay in this page's memory only: nothing is sent or stored.
   Before switching on: Anthony's OK and a privacy notice, because pain_search includes what people type about their health. */
(() => {
  'use strict';
  const GA_ID = '';

  const local = /^(localhost|127\.|\[::1\])/.test(location.hostname);
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  if (GA_ID && !local) {
    const s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID; document.head.append(s);
    gtag('js', new Date());
    gtag('config', GA_ID, { allow_google_signals: false, allow_ad_personalization_signals: false });
  }
  // emails and phone numbers are taken out of anything typed; Google Analytics keeps 100 characters per detail
  const clean = v => typeof v !== 'string' ? v : v.replace(/\S+@\S+/g, '[email]').replace(/\+?\d[\d\s()-]{6,}\d/g, '[number]').replace(/\s+/g, ' ').trim().slice(0, 100);
  const track = window.track = (name, info = {}) => { try { gtag('event', name, Object.fromEntries(Object.entries(info).map(([k, v]) => [k, clean(v)]))); } catch (e) {} };

  const WHO = { 1: 'Anthony', 17: 'James', 15: 'Michelle' };
  const PLACE = { top: 'opening screen', where: 'where it hurts', team: 'clinicians', approach: 'approach', frustrations: 'frustrations', first: 'first appointment', faq: 'faq', visit: 'contact', find: 'clinician finder', nav: 'top menu', dock: 'phone bar' };
  const place = el => { const p = el.closest('dialog,.dock,header,footer,main > section'); return !p ? 'clinician finder' : p.matches('footer') ? 'footer' : p.matches('.say') ? 'what people say' : PLACE[p.id] || p.id || p.className.split(' ')[0]; };
  const words = el => (el.getAttribute('aria-label') || el.textContent).replace(/\s+/g, ' ').trim();

  document.addEventListener('click', e => {
    const at = q => e.target.closest(q), a = at('a[href]');
    if (a) {
      const h = a.getAttribute('href'), from = place(a);
      if (/book\.nookal\.com/.test(h)) { const m = h.match(/practitioner\/(\d+)/); return track('book_click', { physio: m ? WHO[m[1]] || m[1] : 'any', place: from }); }
      if (/^tel:/.test(h)) return track(/^tel:0425070322/.test(h) ? 'call_click' : 'emergency_call_click', { place: from });
      if (/^mailto:/.test(h)) return track('email_click', { place: from });
      if (a.matches('.rev')) return track('review_open', { reviewer: words(a.querySelector('.rev__by b')) });
      if (/google\.[^/]*\/maps|maps\.app/.test(h)) return track(a.closest('.revs,.say') ? 'google_reviews_open' : 'directions_click', { place: from });
      if (h[0] === '#') return track('menu_click', { to: h.slice(1), place: from });
      if (/\/blog\//.test(h)) return track('article_open', { article: words(a) });
      return track('link_click', { to: a.hostname, place: from });
    }
    if (at('[data-find]')) return track('finder_open', { place: place(at('[data-find]')) });
    if (at('[data-a1]')) return track('finder_problem', { answer: words(at('[data-a1]')) });
    if (at('[data-a2]')) return track('finder_goal', { answer: words(at('[data-a2]')) });
    if (at('[data-back]')) return track('finder_back');
    if (at('[data-layer]')) return track('body_layer', { layer: words(at('[data-layer]')) });
    if (at('[data-turn]')) return track('body_view', { view: words(at('[data-turn]')) });
    if (at('.phys__hit')) return track('physio_card', { physio: at('.phys').querySelector('h2').textContent });
    if (at('.burger')) return track('phone_menu');
    if (at('.hero__pause')) return track('pause_movement', { now: words(at('.hero__pause')) === 'Play movement' ? 'paused' : 'playing' });
  });
  document.querySelectorAll('details.qa').forEach(d => d.addEventListener('toggle', () => { if (d.open) track('faq_open', { question: words(d.querySelector('summary')) }); }));

  // turning the 3D body by hand, once per visit
  const stage = document.getElementById('stage'); let from = null;
  stage.addEventListener('pointerdown', e => { from = [e.clientX, e.clientY]; });
  addEventListener('pointerup', e => { if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 12 && !stage.dataset.turned) { stage.dataset.turned = 1; track('body_turned_by_hand'); } from = null; });

  // how far down people get
  const marks = [25, 50, 75, 100];
  addEventListener('scroll', () => { const max = document.documentElement.scrollHeight - innerHeight, k = max > 0 ? (scrollY + 2) / max * 100 : 0; while (marks.length && k >= marks[0]) track('scroll_depth', { percent: marks.shift() }); }, { passive: true });

  // which sections are seen, and for how many seconds; the clock stops while the tab is hidden
  const secs = {}, seen = new Set(); let now = '', since = 0;
  const tick = () => { const t = performance.now(); if (now && since) secs[now] = (secs[now] || 0) + (t - since) / 1000; since = document.hidden ? 0 : t; };
  const io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; tick(); now = place(e.target); if (!seen.has(now)) { seen.add(now); track('section_view', { section: now }); } }), { rootMargin: '-50% 0px -49% 0px' });
  document.querySelectorAll('main > section').forEach(s => io.observe(s));
  const flush = () => { tick(); Object.keys(secs).forEach(k => { if (secs[k] >= 1) track('section_time', { section: k, seconds: Math.round(secs[k]) }); delete secs[k]; }); };
  document.addEventListener('visibilitychange', () => { document.hidden ? flush() : tick(); });
  addEventListener('pagehide', flush);
})();
